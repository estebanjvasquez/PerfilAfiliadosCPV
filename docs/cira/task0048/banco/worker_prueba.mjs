// TASK-0048 · Worker TEMPORAL para medir con el modelo real. Sin base de datos ni datos reales: directorio y documentos inventados del banco.
// Contesta las mismas rutas que el Worker de CIRA y espera lo que tarda el buscador real (mediana leída de CIRA Test el 29/12/2026: 1,26 s
// con red incluida). No mide la calidad del buscador. Lo publica y lo borra `nube.mjs`.
import { servicios } from './servicios.mjs'; import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from './directorio.mjs'; import { Base, SINTETICOS } from './conocimiento.mjs';
const base = new Base(SINTETICOS), limpio = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), raices = (s) => [...new Set(limpio(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4).map((w) => w.slice(0, 5)))];
const s = servicios({ empresas: [...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL], modelo: () => { throw new Error('sin modelo'); } }), tic = (ms) => new Promise((r) => setTimeout(r, ms));
// Igual que el Worker: hasta tres fragmentos por documento y, si cubren menos de la mitad de la pregunta, los títulos disponibles.
const conocimiento = (c) => { const n = {}, fragmentos = base.buscar({ ...c, limite: 99 }).filter((f) => { const d = f.id.split('.')[0]; return (n[d] = (n[d] || 0) + 1) <= 3; }).slice(0, c.limite || 8), q = raices(c.consulta), mejor = Math.max(0, ...fragmentos.map((f) => { const t = raices([f.titulo, f.seccion, f.texto].join(' ')); return q.filter((w) => t.includes(w)).length; }));
	return { estado: 'ok', fragmentos, indice: mejor < Math.ceil(q.length / 2) || !q.length ? [...new Set([...base.docs.values()].filter((d) => d.estado === 'publicado' && !(d.vence && d.vence < base.hoy)).map((d) => d.titulo))] : [] }; };
const ESPERA = { '/mcp': 1100, '/cira-conocimiento/buscar': 100, '/search-log': 300 };
export default { async fetch(q, env) {
	const p = new URL(q.url).pathname; if (!env.TOKEN || q.headers.get('authorization') !== 'Bearer ' + env.TOKEN) return new Response('no', { status: 401 });
	if (typeof s[p] !== 'function') return new Response('no', { status: 404 });
	try { const c = q.method === 'POST' ? await q.json() : {}; await tic(ESPERA[p] || 0); const o = p === '/cira-conocimiento/buscar' ? conocimiento(c) : await s[p](c); return typeof o === 'string' ? new Response(o, { headers: { 'content-type': 'text/event-stream' } }) : Response.json(o); }
	catch (e) { return Response.json({ ok: false, error: String(e.message).slice(0, 200) }, { status: e.status || 500 }); }
} };
