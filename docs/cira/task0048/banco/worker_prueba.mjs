// TASK-0048 · Worker TEMPORAL para medir con el modelo real. Sin base de datos ni datos reales: directorio y documentos inventados del banco.
// Contesta las mismas rutas que el Worker de CIRA y espera lo que tarda el buscador real (mediana leída de CIRA Test el 29/12/2026: 1,26 s
// con red incluida). No mide la calidad del buscador. Lo publica y lo borra `nube.mjs`.
import { servicios } from './servicios.mjs'; import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from './directorio.mjs'; import { Base, SINTETICOS } from './conocimiento.mjs'; import { gruposDe } from 'conocimiento-web';
const base = new Base(SINTETICOS), limpio = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), hoy = () => [...base.docs.values()].filter((d) => d.estado === 'publicado' && !(d.vence && d.vence < base.hoy));
// Con `--fuentes` (nube.mjs) sirve esas fichas del menú como aprobadas; sin la opción, ninguna.
const s = servicios({ fuentes: typeof FUENTES_PANEL === 'undefined' ? [] : FUENTES_PANEL, empresas: [...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL], modelo: () => { throw new Error('sin modelo'); } }), tic = (ms) => new Promise((r) => setTimeout(r, ms));
// Entiende la pregunta con la función del Worker real (`gruposDe`: sinónimos, inglés) y selecciona como él: con sus pesos, hasta tres
// fragmentos por documento y, si cubren menos de la mitad, los títulos. El índice de texto de PostgreSQL se imita por principio de palabra.
const conocimiento = ({ consulta, previa, limite = 8 }) => { const r = conocimiento1({ consulta, previa, limite }); return r.fragmentos.length || !previa || gruposDe(consulta).length < 4 ? r : conocimiento1({ consulta: previa, previa: null, limite }); };
const conocimiento1 = ({ consulta, previa, limite = 8 }) => { let gs = gruposDe(consulta); if (gs.length < 4 && previa) gs = [...gs, ...gruposDe(previa)].slice(0, 16);
	// Mismos pesos que la consulta real: lo escrito vale 1 y un equivalente 0,6; en el título, 1,6; lo que está en todas partes pesa poco; derivadas y
	// erratas solo si lo escrito no aparece; y suma la mitad de lo que cubre la página entera.
	const raiz = (x) => (x.length >= 5 ? x.slice(0, Math.max(5, x.length - 3)) : x), casa = (t, x) => t.some((y) => y === x || x.length >= 5 && y.startsWith(raiz(x))), trozos = (x) => limpio(x).split(/[^a-z0-9]+/), propios = gruposDe(consulta).length, n = {}, filas0 = hoy().flatMap((d) => d.secciones.map(([seccion, texto], i) => ({ d, seccion, texto, i, t: trozos([d.titulo, seccion, texto].join(' ')), tt: trozos([d.titulo, seccion].join(' ')), v: new Map() })));
	gs.forEach((g, i) => { const anota = (xs, k, casan) => { let hubo = false; for (const x of xs) { const con = filas0.filter((f) => casan(f.t, x)); if (con.length) hubo = true; for (const f of con) f.v.set(i, Math.max(f.v.get(i) || 0, (i < propios ? 1 : 0.5) * k * (casan(f.tt, x) ? 1.6 : 1) * Math.log(1 + filas0.length / con.length))); } return hubo; };
		const a = anota([g.palabra], 1, casa), b = anota(g.equivalentes, 0.6, casa); if (!a && !b) anota(g.principios, 0.6, (t, x) => t.some((y) => y.startsWith(x))); });
	const suma = (m) => [...m.values()].reduce((a, b) => a + b, 0), delDoc = (d) => { const m = new Map(); for (const f of filas0) if (f.d === d) for (const [i, x] of f.v) m.set(i, Math.max(m.get(i) || 0, x)); return suma(m); };
	const filas = filas0.filter((f) => f.v.size).map((f) => ({ ...f, cubre: f.v.size, valor: suma(f.v) + 0.5 * delDoc(f.d) })).sort((a, b) => b.valor - a.valor).filter((f) => (n[f.d.id] = (n[f.d.id] || 0) + 1) <= 3).slice(0, limite);
	// Las otras secciones de las tres páginas mejor situadas, como en la consulta real.
	for (const d of [...new Set(filas.map((f) => f.d))].slice(0, 3)) for (const f of filas0) if (f.d === d && !filas.some((x) => x.d === f.d && x.i === f.i) && filas.filter((x) => x.hermana).length < 4) filas.push({ ...f, cubre: 0, hermana: true });
	const ids = new Map(base.buscar({ consulta: filas.map((f) => f.d.titulo + ' ' + f.texto).join(' '), limite: 99 }).map((f) => [f.titulo + f.texto, f]));
	return { estado: 'ok', fragmentos: filas.map((f) => ids.get(f.d.titulo + f.texto)).filter(Boolean), indice: !filas.length || Math.max(...filas.map((f) => f.cubre)) < Math.ceil(gs.length / 2) ? hoy().map((d) => d.titulo).sort() : [] }; };
const ESPERA = { '/mcp': 1100, '/cira-conocimiento/buscar': 100, '/search-log': 300 };
export default { async fetch(q, env) {
	const p = new URL(q.url).pathname; if (!env.TOKEN || q.headers.get('authorization') !== 'Bearer ' + env.TOKEN) return new Response('no', { status: 401 });
	if (typeof s[p] !== 'function') return new Response('no', { status: 404 });
	try { const c = q.method === 'POST' ? await q.json() : {}; await tic(ESPERA[p] || 0); const o = p === '/cira-conocimiento/buscar' ? conocimiento(c) : await s[p](c); return typeof o === 'string' ? new Response(o, { headers: { 'content-type': 'text/event-stream' } }) : Response.json(o); }
	catch (e) { return Response.json({ ok: false, error: String(e.message).slice(0, 200) }, { status: e.status || 500 }); }
} };
