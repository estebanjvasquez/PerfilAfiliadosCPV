// TASK-0048 · control de 149 casos sin red: pasa por un flujo ensamblado las interpretaciones y respuestas REALES del buscador grabadas en
// la regresión de K2. Compara dos flujos con exactamente las mismas entradas. No mide al modelo ni latencia. Los datos viven fuera del repo.
// Tres límites que se informan siempre: los argumentos que `clave` no compara (la grabación es anterior a ellos), las peticiones que no se
// grabaron (no evaluables, y tampoco lo que sigue en ese diálogo) y los turnos sin grabación. Ninguno cuenta como igual ni como correcto.
// Uso: node repeticion.mjs <flujo.json> <grabacion.json> <oraculo.json> <salida.json> <etiqueta>
import fs from 'node:fs'; import { Flujo, delBuscador } from '../banco/ejecutor.mjs';
const [ruta, grab, orac, salida, etiqueta] = process.argv.slice(2), leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const wf = leer(ruta), G = leer(grab), empresas = new Map(leer(orac).map((e) => [Number(e.id), e]));
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// La grabación guarda lo que salió de «Compilar»; «Call MCP» añade siempre estos tres valores en los dos flujos, así que con ese valor no son un cambio.
const EXCLUIDOS = ['comprobar', 'tema_proyecto', 'grupos', 'perfil', 'ramas'], FIJOS = { grupos: true, perfil: 'test', ramas: true };
const clave = (tool, a) => { const r = { ...a }; for (const k of EXCLUIDOS) delete r[k]; return tool + JSON.stringify(canon(r)); };
const difieren = (a = {}, b = {}) => EXCLUIDOS.filter((k) => !(b[k] === undefined && FIJOS[k] !== undefined && a[k] === FIJOS[k]) && JSON.stringify(canon(a[k])) !== JSON.stringify(canon(b[k])));
const datos = (j) => { const t = String(j.data), m = t.match(/data:\s*(\{[\s\S]*\})/); return JSON.parse(JSON.parse(m ? m[1] : t).result.content[0].text); };
const flujos = new Map(), turnos = [], distintas = [], excluidos = [], rotas = new Map();
for (const t of G.turnos) {
	const k = `${t.caso}#${t.turno}`, e = G.ejec[k]; if (!e) { turnos.push({ ...t, motor: etiqueta, sinGrabacion: true }); continue; }
	const fuentes = e.fuentes.map((f) => ({ ...f, estado: 'aprobada', activa: true })), porClave = new Map(e.compilar.map((c, i) => [clave(c.tool, c.args), { r: e.mcp[i], args: c.args }]));
	const mcp = async (c) => {
		const a = c.params.arguments, g = porClave.get(clave(c.params.name, a));
		// Otra petición: no se contesta con la respuesta de la primera. Ese turno y los que siguen en el diálogo dejan de ser evaluables.
		if (!g) { distintas.push({ k, tool: c.params.name, pedido: a, grabado: e.compilar.map((x) => x.args) }); if (!rotas.has(t.caso)) rotas.set(t.caso, k); throw new Error('petición sin grabación'); }
		const d_ = difieren(a, g.args); if (d_.length) excluidos.push({ k, argumentos: d_, pedido: Object.fromEntries(d_.map((x) => [x, a[x] ?? null])), grabado: Object.fromEntries(d_.map((x) => [x, g.args[x] ?? null])) });
		const j = g.r; if (!j) throw new Error('sin respuesta grabada'); if (j.error) throw new Error(j.error.message || String(j.error));
		if (!a.comprobar) return j.data;
		// Lo que haría el Worker con las condiciones, leído de la misma instantánea de empresas.
		let d; try { d = datos(j); } catch { return j.data; }
		for (const x of d.resultados || (Array.isArray(d) ? d : [])) x.comprobado = Object.fromEntries(a.comprobar.map((q) => [q.id, (empresas.get(Number(x.id))?.exps || []).filter((z) => q.textos.some((s) => llano(z.d).includes(s))).slice(0, 3).map((z) => ({ fuente: 'experiencia', texto: String(z.d).slice(0, 280), fecha: z.a || null }))]).filter(([, v]) => v.length));
		return delBuscador(d);
	};
	const s = { '/v1/chat/completions': async () => { if (!e.interprete || e.interprete.error) throw new Error('intérprete'); return e.interprete; }, '/mcp': mcp, '/cira-config/reglas': async () => ({ texto: '', conocimiento: { version: 'grabada', fuentes } }), '/cira-conocimiento/buscar': async () => ({ fragmentos: [] }), '/cira-conocimiento/consulta': async () => ({}), '/search-log': async () => ({ ok: true }), idEjecucion: () => turnos.length + 1 };
	const f = flujos.get(t.sesion.replace(/-nueva$/, '')) || new Flujo(wf, s); flujos.set(t.sesion.replace(/-nueva$/, ''), f); f.s = s; f.estatico = {};
	let cuerpo = null, error = null, tr = null; try { const x = f.turno({ chatInput: t.mensaje, sessionId: t.sesion }); cuerpo = await x.respuesta; const c = await x.fin; tr = c.corridas.Final[0].json.traza; } catch (x) { error = String(x.message); }
	const roto = rotas.get(t.caso); turnos.push({ ...t, motor: etiqueta, ...(roto ? { noEvaluable: roto === k ? 'pidió algo que no se grabó' : 'sigue a ' + roto + ', que no se pudo evaluar' } : {}), status: error ? 500 : 200, error, ms: 0, ms_primer: 0, cuerpo: cuerpo && { ...cuerpo, t42: tr }, ejecucion: { estado: 'success', nodos: {}, tokens: {} } });
}
const sinGrabacion = turnos.filter((t) => t.sinGrabacion), noEvaluables = turnos.filter((t) => t.noEvaluable), evaluables = turnos.filter((t) => !t.sinGrabacion && !t.noEvaluable), k_ = (t) => `${t.caso}#${t.turno}`, corto = (t) => ({ k: k_(t), mensaje: t.mensaje, motivo: t.noEvaluable || 'no hay ejecución grabada' });
// Un turno que sigue a otro sin grabación corre sin el estado que habría dejado: se evalúa, pero se avisa.
const huerfanos = evaluables.filter((t) => sinGrabacion.some((s) => s.sesion === t.sesion && s.turno < t.turno));
fs.writeFileSync(salida, JSON.stringify({ etiqueta: 'repeticion', variantes: [etiqueta], versiones: { [etiqueta]: 'local' }, inicio: 0, fin: 0, turnos: evaluables, sinGrabacion: sinGrabacion.map(corto), noEvaluables: noEvaluables.map(corto), tras_turno_sin_grabacion: huerfanos.map(k_), argumentos_no_comparados: { lista: EXCLUIDOS, casos: excluidos } }));
fs.writeFileSync(salida.replace(/\.json$/, '_distintas.json'), JSON.stringify(distintas, null, 1));
const cuenta = {}; for (const x of excluidos) for (const a of x.argumentos) (cuenta[a] ??= new Set()).add(x.k);
console.log(`${etiqueta}: ${turnos.length} turnos = ${evaluables.length} evaluables + ${sinGrabacion.length} sin grabación + ${noEvaluables.length} no evaluables · ${evaluables.filter((t) => t.error).length} con error`);
if (sinGrabacion.length) console.log('  sin grabación (ni bien ni mal):', sinGrabacion.map(k_).join(' ')); if (huerfanos.length) console.log('  evaluados sin el estado del turno anterior:', huerfanos.map(k_).join(' '));
if (noEvaluables.length) console.log('  no evaluables:', noEvaluables.map((t) => `${k_(t)} (${t.noEvaluable})`).join(' · '));
console.log(`  ${new Set(excluidos.map((x) => x.k)).size} turnos emparejados con argumentos que la grabación no tiene y no se compararon: ${Object.entries(cuenta).map(([a, n]) => `${a} (${[...n].join(' ')})`).join(', ') || 'ninguno'}.${excluidos.length ? ' La respuesta grabada no demuestra qué haría el buscador con ellos.' : ''}`);
