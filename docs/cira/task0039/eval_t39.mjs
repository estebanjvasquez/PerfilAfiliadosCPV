// TASK-0039: compara V0 (base) y T39 (A+B) del mismo benchmark.
//  - latencia (cliente y n8n, frío y caché) y tokens de salida del modelo;
//  - mismos resultados: mismas empresas en el mismo orden, y mismos parámetros de búsqueda;
//  - calidad golden (misma regla que TASK-0034);
//  - tono: intro presente o descartada (y por qué), enfoque, sugerencias, voseo en textos y nombres de empresas en la intro.
// Uso: node eval_t39.mjs <carpeta con run.json, col_<base>.json y col_<variante>.json> [variante=T39] [base=V0]
// (en la salida, «V0» es la base y «T39» la variante, cualesquiera que sean)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const S = process.argv[2];
const VAR = process.argv[3] ?? 'T39';
const BASE = process.argv[4] ?? 'V0';
const real = (v) => (v === 'T39' ? VAR : v === 'V0' ? BASE : v);
const load = (f) => JSON.parse(fs.readFileSync(path.join(S, f), 'utf8'));
const run = load('run.json');
const col = { V0: load(`col_${BASE}.json`), T39: load(`col_${VAR}.json`) };
const execOf = new Map();
for (const v of ['V0', 'T39']) for (const r of col[v]) if (r.exec && r.variant === real(v)) execOf.set(r.sessionId, r.exec);
const entradas = JSON.parse(fs.readFileSync(path.join(here, '..', 'task0031', 'resultados', 'entradas.json'), 'utf8'));
const golden = new Map(entradas.corpus.filter((c) => c.golden?.test_id).map((c) => [c.id, c.golden]));

const pct = (v, p) => { const s = v.filter((x) => x != null).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] : null; };
const rows = run.map((r) => {
	const e = execOf.get(r.sessionId) ?? null;
	const n = e?.nodos_ms ?? {};
	return { ...r, cond: r.id.endsWith('-cache') ? 'cache' : r.id.endsWith('-frio') ? 'frio' : 'extra', base: r.id.replace(/-(frio|cache)$/, ''), exec: e,
		n8n_ms: e?.total_ms ?? null, modelo_ms: n['OpenAI Chat Model'] ?? null, tout: e?.tokens?.completion ?? null,
		ids: (e?.rows ?? []).map((x) => x.id), grupos: (e?.rows ?? []).map((x) => x.grupo) };
});
const by = (v) => rows.filter((r) => r.variant === real(v));
function lat(v, cond) {
	const x = by(v).filter((r) => !cond || r.cond === cond);
	const k = (f) => ({ p50: pct(x.map(f), 50), p95: pct(x.map(f), 95) });
	return { n: x.length, ok: x.filter((r) => r.status === 200 && !r.error).length, cliente_ms: k((r) => r.client_ms), n8n_ms: k((r) => r.n8n_ms), modelo_ms: k((r) => r.modelo_ms),
		tokens_salida_media: +(x.reduce((s, r) => s + (r.tout ?? 0), 0) / Math.max(1, x.filter((r) => r.tout != null).length)).toFixed(1) };
}

// Mismos resultados (por consulta)
const t39ById = new Map(by('T39').map((r) => [r.id, r]));
const comparacion = by('V0').map((a) => {
	const b = t39ById.get(a.id);
	const sameIds = JSON.stringify(a.ids) === JSON.stringify(b?.ids);
	const sameParams = JSON.stringify(a.exec?.params ?? null) === JSON.stringify(b?.exec?.params ?? null);
	const sameTool = (a.exec?.tool ?? null) === (b?.exec?.tool ?? null);
	return { id: a.id, input: a.input, tool: [a.exec?.tool ?? null, b?.exec?.tool ?? null], mismos_params: sameParams, mismos_resultados: sameIds,
		n: [a.ids.length, b?.ids.length ?? null], params: sameParams ? undefined : [a.exec?.params ?? null, b?.exec?.params ?? null],
		top5: sameIds ? undefined : [a.ids.slice(0, 5), (b?.ids ?? []).slice(0, 5)] };
});

// Golden (misma regla que eval_t34.mjs)
function goldenOf(v) {
	const out = [];
	for (const r of by(v).filter((x) => x.cond === 'frio' && golden.has(x.base))) {
		const g = golden.get(r.base);
		const rel = g.rel.filter((id) => r.ids.slice(0, 10).includes(id)).length;
		const ruido = r.ids.slice(0, 5).filter((id) => g.norel.includes(id)).length;
		out.push({ test: g.test_id, input: r.input, veredicto: r.error || r.status !== 200 ? 'BLOQUEADO' : g.rel.length === 0 ? (ruido === 0 ? 'PASS' : 'FAIL') : rel > 0 && ruido <= 1 ? 'PASS' : 'FAIL' });
	}
	return { n: out.length, pass: out.filter((q) => q.veredicto === 'PASS').length, fail: out.filter((q) => q.veredicto !== 'PASS').map((q) => q.test + ' ' + q.input) };
}

// Tono
const VOSEO = /\b(vos|pod[eé]s|quer[eé]s|ten[eé]s|eleg[ií]s|segu[ií]s|dec[ií]s|contame|decime|fijate|fij[aá]te|escrib[ií]me|busc[aá]lo)\b/i;
const strip = (h) => String(h).replace(/<summary[\s\S]*?<\/summary>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;|&#\d+;/g, ' ').replace(/\s+/g, ' ').trim();
const names = (h) => [...String(h).matchAll(/font-weight:(?:500|600)">(?:&#127970; )?([^<]{3,})<\/span>/g)].map((m) => m[1]);
function tono(v) {
	const x = by(v).filter((r) => r.exec?.tool === 'search_empresas' && r.ids.length);
	const voz = x.map((r) => r.exec?.voz).filter(Boolean);
	const descartes = {};
	for (const z of voz) if (z.introDescartada) descartes[z.introDescartada] = (descartes[z.introDescartada] ?? 0) + 1;
	const introConNombre = x.filter((r) => {
		const intro = (r.exec?.voz?.intro ?? '').toLowerCase();
		if (!intro) return false;
		return names(r.output).some((n) => n.toLowerCase().replace(/&amp;/g, '&').split(/[\s,.]+/).filter((w) => w.length >= 6).some((w) => intro.includes(w)));
	}).map((r) => ({ id: r.id, intro: r.exec.voz.intro }));
	const textos = by(v).filter((r) => r.type === 'conversation' || r.cond === 'extra').map((r) => ({ id: r.id, input: r.input, type: r.type, texto: strip(r.output).slice(0, 400), voseo: VOSEO.test(strip(r.output)) }));
	return { busquedas_con_resultados: x.length, con_voz: voz.length, intro_mostrada: voz.filter((z) => z.intro).length, intro_descartada: descartes,
		enfoque_experiencia: x.filter((r) => r.exec?.voz?.enfoque === 'experiencia').map((r) => r.input),
		con_sugerencias: voz.filter((z) => (z.sugerencias ?? []).length).length, intro_con_nombre_de_resultado: introConNombre,
		voseo_en_textos: textos.filter((t) => t.voseo).map((t) => t.id), textos };
}

const out = {
	latencia: { V0: { frio: lat('V0', 'frio'), cache: lat('V0', 'cache'), todo: lat('V0') }, T39: { frio: lat('T39', 'frio'), cache: lat('T39', 'cache'), todo: lat('T39') } },
	resultados: { consultas: comparacion.length, mismos_resultados: comparacion.filter((c) => c.mismos_resultados).length, mismos_params: comparacion.filter((c) => c.mismos_params).length,
		diferencias: comparacion.filter((c) => !c.mismos_resultados || !c.mismos_params) },
	golden: { V0: goldenOf('V0'), T39: goldenOf('T39') },
	tono: { V0: tono('V0'), T39: tono('T39') },
	intros_T39: by('T39').filter((r) => r.exec?.voz?.intro).map((r) => ({ id: r.id, input: r.input, enfoque: r.exec.voz.enfoque, tema: r.exec.voz.tema, intro: r.exec.voz.intro, sugerencias: r.exec.voz.sugerencias })),
};
fs.writeFileSync(path.join(S, 'eval_t39.json'), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ latencia: out.latencia, resultados: { ...out.resultados, diferencias: out.resultados.diferencias.length }, golden: out.golden }, null, 1));
for (const v of ['V0', 'T39']) { const t = out.tono[v]; console.log(v, 'tono', JSON.stringify({ ...t, textos: undefined, enfoque_experiencia: t.enfoque_experiencia.length })); }
