// TASK-0048 · Worker TEMPORAL para medir con el modelo real. Sin base de datos ni datos reales: directorio y documentos inventados del banco.
// Contesta las mismas rutas que el Worker de CIRA y espera lo que tarda el buscador real (mediana leída de CIRA Test el 29/12/2026: 1,26 s
// con red incluida). No mide la calidad del buscador. Lo publica y lo borra `nube.mjs`.
import { servicios } from './servicios.mjs'; import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from './directorio.mjs'; import { Base, SINTETICOS } from './conocimiento.mjs'; import { gruposDe } from 'conocimiento-web';
const base = new Base(SINTETICOS), limpio = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), hoy = () => [...base.docs.values()].filter((d) => d.estado === 'publicado' && !(d.vence && d.vence < base.hoy));
const s = servicios({ empresas: [...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL], modelo: () => { throw new Error('sin modelo'); } }), tic = (ms) => new Promise((r) => setTimeout(r, ms));
// Entiende la pregunta con la función del Worker real (`gruposDe`: sinónimos, inglés) y selecciona como él: por grupos cubiertos, hasta tres
// fragmentos por documento y, si cubren menos de la mitad, los títulos. El índice de texto de PostgreSQL se imita por principio de palabra.
const conocimiento = ({ consulta, previa, limite = 8 }) => { let gs = gruposDe(consulta); if (gs.length < 3 && previa) gs = [...gs, ...gruposDe(previa)].slice(0, 16);
	const casa = (t, w) => t.some((x) => x === w || (w.length >= 5 && x.startsWith(w.slice(0, Math.max(5, w.length - 3))))), n = {};
	const filas = hoy().flatMap((d) => d.secciones.map(([seccion, texto], i) => { const t = limpio([d.titulo, seccion, texto].join(' ')).split(/[^a-z0-9]+/); return { d, seccion, texto, i, cubre: gs.filter((g) => g.principios.some((p) => t.some((x) => x.startsWith(p)))).length }; })).filter((f) => f.cubre).sort((a, b) => b.cubre - a.cubre).filter((f) => (n[f.d.id] = (n[f.d.id] || 0) + 1) <= 3).slice(0, limite);
	const ids = new Map(base.buscar({ consulta: filas.map((f) => f.d.titulo + ' ' + f.texto).join(' '), limite: 99 }).map((f) => [f.titulo + f.texto, f]));
	return { estado: 'ok', fragmentos: filas.map((f) => ids.get(f.d.titulo + f.texto)).filter(Boolean), indice: !filas.length || filas[0].cubre < Math.ceil(gs.length / 2) ? hoy().map((d) => d.titulo).sort() : [] }; };
const ESPERA = { '/mcp': 1100, '/cira-conocimiento/buscar': 100, '/search-log': 300 };
export default { async fetch(q, env) {
	const p = new URL(q.url).pathname; if (!env.TOKEN || q.headers.get('authorization') !== 'Bearer ' + env.TOKEN) return new Response('no', { status: 401 });
	if (typeof s[p] !== 'function') return new Response('no', { status: 404 });
	try { const c = q.method === 'POST' ? await q.json() : {}; await tic(ESPERA[p] || 0); const o = p === '/cira-conocimiento/buscar' ? conocimiento(c) : await s[p](c); return typeof o === 'string' ? new Response(o, { headers: { 'content-type': 'text/event-stream' } }) : Response.json(o); }
	catch (e) { return Response.json({ ok: false, error: String(e.message).slice(0, 200) }, { status: e.status || 500 }); }
} };
