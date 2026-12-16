// TASK-0034: resumen del benchmark (latencia frío/caché, tokens, coste, calidad golden y casos E3).
import fs from 'node:fs';
const S = process.argv[2];
const col = JSON.parse(fs.readFileSync(`${S}/col_T34.json`, 'utf8'));
const entradas = JSON.parse(fs.readFileSync('C:/Proyectos/GitHub/PerfilAfiliadosCPV/docs/cira/task0031/resultados/entradas.json', 'utf8'));
const golden = new Map(entradas.corpus.filter((c) => c.golden?.test_id).map((c) => [c.id, c.golden]));
const pct = (v, p) => { const s = v.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : null; };
const PRICE = { in: 0.10, out: 0.50 }; // USD por Mtok de gpt-6-luna (agregador, ver TASK-0031)
const rows = col.map((r) => {
	const [base, cond] = [r.id.replace(/-(frio|cache)$/, ''), r.id.endsWith('-cache') ? 'cache' : 'frio'];
	const n = r.exec?.nodos_ms ?? {};
	return { base, cond, input: r.input, client_ms: r.client_ms, n8n_ms: r.exec?.total_ms ?? null, agente_ms: n['Interactive Intent Agent3'] ?? null, modelo_ms: n['OpenAI Chat Model'] ?? null,
		worker_ms: (n['Call MCP Empresas'] ?? 0) + (n['MCP Perfil Afiliados CPV'] ?? 0) || null, memoria_ms: n['Postgres Memory Intent3'] ?? null,
		llamadas: r.exec?.llamadas_modelo ?? null, tin: r.exec?.tokens?.prompt ?? 0, tout: r.exec?.tokens?.completion ?? 0, status: r.status, type: r.type,
		ids: (r.exec?.rows ?? []).map((x) => x.id), cap: (r.exec?.rows ?? []).filter((x) => x.grupo !== 'experiencia').map((x) => x.id), error: r.exec?.error ?? r.error };
});
const summary = (cond) => {
	const v = rows.filter((r) => r.cond === cond);
	const k = (f) => ({ p50: pct(v.map(f), 50), p95: pct(v.map(f), 95) });
	const tin = v.reduce((s, r) => s + r.tin, 0), tout = v.reduce((s, r) => s + r.tout, 0);
	return { n: v.length, ok: v.filter((r) => r.status === 200 && !r.error).length, cliente_ms: k((r) => r.client_ms), n8n_ms: k((r) => r.n8n_ms), agente_ms: k((r) => r.agente_ms), modelo_ms: k((r) => r.modelo_ms), worker_ms: k((r) => r.worker_ms), memoria_ms: k((r) => r.memoria_ms),
		llamadas_modelo: v.reduce((s, r) => s + (r.llamadas ?? 0), 0), tokens_in: tin, tokens_out: tout, usd_total: +((tin * PRICE.in + tout * PRICE.out) / 1e6).toFixed(5), usd_por_busqueda: +(((tin * PRICE.in + tout * PRICE.out) / 1e6) / v.length).toFixed(6) };
};
const quality = [];
for (const r of rows.filter((x) => x.cond === 'frio' && golden.has(x.base))) {
	const g = golden.get(r.base); const top5 = r.ids.slice(0, 5);
	const relHits = g.rel.filter((id) => r.ids.slice(0, 10).includes(id)).length;
	const noise5 = top5.filter((id) => g.norel.includes(id)).length;
	quality.push({ test: g.test_id, input: r.input, rel_en_top10: `${relHits}/${g.rel.length}`, ruido_conocido_top5: noise5, total: r.ids.length,
		veredicto: r.error ? 'BLOQUEADO' : (g.rel.length === 0 ? (noise5 === 0 ? 'PASS' : 'FAIL') : (relHits > 0 && noise5 <= 1 ? 'PASS' : 'FAIL')) });
}
const ref = new Map(JSON.parse(fs.readFileSync("C:/Proyectos/GitHub/PerfilAfiliadosCPV/docs/cira/task0031/resultados/ejecuciones_V1b.json","utf8")).filter((x)=>x.exec?.rows).map((x)=>[x.id,x.exec.rows.map((y)=>Number(y.id))]));
for (const q of quality) { const r = rows.find((x)=>x.cond==="frio"&&x.input===q.input); const id=[...golden.entries()].find(([,g])=>g.test_id===q.test)[0]; const g=golden.get(id); const old=ref.get(id); if(old){ q.ref_rel=g.rel.filter((i)=>old.slice(0,10).includes(i)).length; q.ref_ruido5=old.slice(0,5).filter((i)=>g.norel.includes(i)).length; q.cambio = (q.ruido_conocido_top5>q.ref_ruido5||Number(q.rel_en_top10.split("/")[0])<q.ref_rel)?"PEOR":((q.ruido_conocido_top5<q.ref_ruido5||Number(q.rel_en_top10.split("/")[0])>q.ref_rel)?"MEJOR":"IGUAL"); } }
const e3exp = { 'E3-A04': (r) => r.cap.length === 0, 'E3-A09': (r) => r.ids.length === 0, 'E3-A02': (r) => r.ids.length > 0, 'E3-A03a': (r) => r.ids.length > 0, 'E3-A03b': (r) => r.ids.length > 0 };
const e3 = rows.filter((x) => x.cond === 'frio' && x.base.startsWith('E3-')).map((r) => ({ caso: r.base, input: r.input, tipo: r.type, total: r.ids.length, capacidades: r.cap.length, top5: r.ids.slice(0, 5),
	veredicto: r.error || r.status !== 200 ? 'BLOQUEADO' : (e3exp[r.base] ? (e3exp[r.base](r) ? 'PASS' : 'FAIL') : (r.ids.length > 0 ? 'PASS (revisión humana)' : 'FAIL')) }));
const a02 = rows.find((x) => x.cond === 'frio' && x.base === 'E3-A02'), a03 = rows.filter((x) => x.cond === 'frio' && x.base.startsWith('E3-A03'));
const out = { frio: summary('frio'), cache: summary('cache'), golden: { n: quality.length, pass: quality.filter((q) => q.veredicto === 'PASS').length, fail: quality.filter((q) => q.veredicto === 'FAIL').length, revisar: quality.filter((q) => q.veredicto === 'REVISAR').length, bloqueado: quality.filter((q) => q.veredicto === 'BLOQUEADO').length, detalle: quality },
	e3, a03_igual_a_a02: a03.map((x) => `${x.input}: top5 igual=${JSON.stringify(x.ids.slice(0, 5)) === JSON.stringify(a02?.ids.slice(0, 5))}`) };
fs.writeFileSync(`${S}/eval_T34.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ frio: out.frio, cache: out.cache }, null, 1));
console.log('golden', JSON.stringify({ ...out.golden, detalle: undefined }));
for (const q of quality.filter((q) => q.veredicto !== 'PASS' || q.cambio !== 'IGUAL')) console.log('  ', q.test, q.veredicto, q.input, q.rel_en_top10, 'ruido5=' + q.ruido_conocido_top5, 'ref(V1b)=' + q.ref_rel + '/' + q.ref_ruido5, q.cambio);
console.log('vs V1b', JSON.stringify(quality.reduce((o,q)=>(o[q.cambio??'sin_ref']=(o[q.cambio??'sin_ref']||0)+1,o),{})));
for (const x of e3) console.log('E3', x.caso, x.veredicto, x.input, `total=${x.total} cap=${x.capacidades}`);
console.log(out.a03_igual_a_a02.join(' | '));
