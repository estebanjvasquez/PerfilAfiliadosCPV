// TASK-0048 · corre casos contra las copias temporales (modelo real, buscador y documentos inventados) y guarda lo que recibió el cliente, los
// tiempos y lo que hizo cada nodo. No califica: eso lo hace `calificar.mjs`, para poder revisar el criterio sin repetir la corrida.
// Uso: node en_vivo.mjs <nube.json> <salida.json> [--casos=reservado.json] [--solo=G-01,G-02] [--variantes=REF,A,B] [--rep=1] [--conc=4] [--completar=1: solo vuelve a leer el detalle interno]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const o = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), [fn, salida] = process.argv.slice(2).filter((a) => !a.startsWith('--')), aqui = path.dirname(fileURLToPath(import.meta.url));
const E = JSON.parse(fs.readFileSync(fn)), base = process.env.N8N_BASE_URL.replace(/\/$/, ''), H = { 'X-N8N-API-KEY': process.env.N8N_API_KEY }, tic = (ms) => new Promise((r) => setTimeout(r, ms));
let casos = JSON.parse(fs.readFileSync(o.casos || path.join(aqui, '../casos/reservado.json'))).casos; if (o.solo) casos = casos.filter((c) => o.solo.split(',').includes(c.id));
const vs = (o.variantes || 'REF,A,B').split(','), marca = Date.now().toString(36), cola = [], res = [];
// Orden intercalado: cada caso corre en las tres variantes, empezando cada vez por una distinta.
for (let r = 0; r < (Number(o.rep) || 1); r++) casos.forEach((c, i) => vs.forEach((_, j) => cola.push({ c, r, v: vs[(i + j + r) % vs.length] })));
const turno = async (v, m, sid) => {
	const f = E.flujos[v], viva = v !== 'REF', t = Date.now(), x = { evs: [] };
	try {
		const r = await fetch(`${base}/webhook/${viva ? f.rutaViva : f.ruta}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chatInput: m, sessionId: sid }), signal: AbortSignal.timeout(60000) }); x.estado = r.status;
		if (!viva) { const j = await r.json(); x.final = j; x.ms = Date.now() - t; return x; }
		let b = ''; const d = new TextDecoder(); for await (const p of r.body) { x.primer_byte ??= Date.now() - t; b += d.decode(p, { stream: true }); const ls = b.split('\n'); b = ls.pop(); for (const l of ls.filter(Boolean)) { const j = JSON.parse(l); if (j.type !== 'item') continue; const c = typeof j.content === 'string' ? JSON.parse(j.content) : j.content; if (c.evento === 'avance') { x.avance_ms = Date.now() - t; x.avance = c; } else if (c.evento === 'final') { x.ms = Date.now() - t; x.final = { output: c.output, type: c.type }; } } if (x.final) break; }
	} catch (e) { x.error = String(e.message).slice(0, 200); x.ms ??= Date.now() - t; }
	return x;
};
const t0 = o.completar ? 0 : Date.now(); if (o.completar) res.push(...JSON.parse(fs.readFileSync(salida))); else await Promise.all(Array.from({ length: Number(o.conc) || 4 }, async () => { for (let q; (q = cola.shift());) { const sid = `t48-${marca}-${q.v}-${q.c.id}-${q.r}`; for (const [i, t] of q.c.turnos.entries()) res.push({ caso: q.c.id, turno: i, rep: q.r, v: q.v, sid, m: t.m, ...(await turno(q.v, t.m, sid)) }); } }));
console.log(res.length, 'turnos en', Math.round((Date.now() - t0) / 1000), 's ·', res.filter((x) => x.error || !x.final).length, 'sin respuesta');
// Lo que pasó por dentro, por sesión y orden de turno. Solo las ejecuciones de las copias.
await tic(2500); const porSesion = {}; for (const v of vs) { const ids = []; let cur = ''; const desde = o.completar ? parseInt(res[0].sid.split('-')[1], 36) : t0; for (;;) { const j = await (await fetch(`${base}/api/v1/executions?workflowId=${E.flujos[v].id}&limit=100${cur ? '&cursor=' + encodeURIComponent(cur) : ''}`, { headers: H })).json(); ids.push(...(j.data || []).filter((e) => new Date(e.startedAt).getTime() >= desde - 60000).map((e) => e.id)); cur = j.nextCursor; if (!cur || !j.data?.length || new Date(j.data.at(-1).startedAt).getTime() < desde - 60000) break; }
	await Promise.all(Array.from({ length: 6 }, async () => { for (let id; (id = ids.shift());) { const r = await fetch(`${base}/api/v1/executions/${id}?includeData=true`, { headers: H }); if (!r.ok) continue; const e = await r.json(), rd = e.data?.resultData?.runData || {}, s = (n) => rd[n]?.[0]?.data?.main?.flat()?.[0]?.json, sid = s('Pre')?.sessionId; if (!sid) continue; const c = s('Compilar'), w = (n) => s(n)?.choices?.[0]?.message?.content;
		(porSesion[sid] ??= []).push({ id: Number(id), interprete: w('Intérprete'), segunda: w('Intérprete 2'), uso: s('Intérprete')?.usage, uso2: s('Intérprete 2')?.usage, modelo: s('Intérprete')?.model, accion: c?.accion, args: c?.args, documental: c?.documental, conocimiento: (s('Componer')?.conocimiento?.fragmentos || []).map((f) => f.id), ms: Object.fromEntries(Object.entries(rd).map(([n, a]) => [n, a.reduce((x, y) => x + y.executionTime, 0)]).filter(([, y]) => y > 20)), errores: Object.entries(rd).filter(([, a]) => a.some((y) => y.error)).map(([n]) => n) }); } })); }
for (const x of res) x.dentro = (porSesion[x.sid] || []).sort((a, b) => a.id - b.id)[x.turno] || null;
fs.writeFileSync(salida, JSON.stringify(res)); console.log(res.filter((x) => x.dentro).length, 'con detalle interno');
