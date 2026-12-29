// TASK-0048 · control de 149 casos sin red: pasa por un flujo ensamblado las interpretaciones y respuestas REALES del buscador grabadas en
// la regresión de K2. Compara dos flujos con exactamente las mismas entradas. No mide al modelo ni latencia. Los datos viven fuera del repo.
// Uso: node repeticion.mjs <flujo.json> <grabacion.json> <oraculo.json> <salida.json> <etiqueta>
import fs from 'node:fs'; import { Flujo, delBuscador } from '../banco/ejecutor.mjs';
const [ruta, grab, orac, salida, etiqueta] = process.argv.slice(2), leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const wf = leer(ruta), G = leer(grab), empresas = new Map(leer(orac).map((e) => [Number(e.id), e]));
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clave = (tool, a) => { const { comprobar, tema_proyecto, grupos, perfil, ramas, ...r } = a || {}; return tool + JSON.stringify(canon(r)); };
const datos = (j) => { const t = String(j.data), m = t.match(/data:\s*(\{[\s\S]*\})/); return JSON.parse(JSON.parse(m ? m[1] : t).result.content[0].text); };
const flujos = new Map(), turnos = [], distintas = [];
for (const t of G.turnos) {
	const k = `${t.caso}#${t.turno}`, e = G.ejec[k]; if (!e) { turnos.push({ ...t, motor: etiqueta, sinGrabacion: true }); continue; }
	const fuentes = e.fuentes.map((f) => ({ ...f, estado: 'aprobada', activa: true })), porClave = new Map(e.compilar.map((c, i) => [clave(c.tool, c.args), e.mcp[i]]));
	const mcp = async (c) => {
		const a = c.params.arguments, r = porClave.get(clave(c.params.name, a)); let j = r;
		if (!j) { distintas.push({ k, tool: c.params.name, pedido: a, grabado: e.compilar.map((x) => x.args) }); j = e.mcp[0]; }
		if (!j) throw new Error('sin respuesta grabada'); if (j.error) throw new Error(j.error.message || String(j.error));
		if (!a.comprobar) return j.data;
		// Lo que haría el Worker con las condiciones, leído de la misma instantánea de empresas.
		let d; try { d = datos(j); } catch { return j.data; }
		for (const x of d.resultados || (Array.isArray(d) ? d : [])) x.comprobado = Object.fromEntries(a.comprobar.map((q) => [q.id, (empresas.get(Number(x.id))?.exps || []).filter((z) => q.textos.some((s) => llano(z.d).includes(s))).slice(0, 3).map((z) => ({ fuente: 'experiencia', texto: String(z.d).slice(0, 280), fecha: z.a || null }))]).filter(([, v]) => v.length));
		return delBuscador(d);
	};
	const s = { '/v1/chat/completions': async () => { if (!e.interprete || e.interprete.error) throw new Error('intérprete'); return e.interprete; }, '/mcp': mcp, '/cira-config/reglas': async () => ({ texto: '', conocimiento: { version: 'grabada', fuentes } }), '/cira-conocimiento/buscar': async () => ({ fragmentos: [] }), '/cira-conocimiento/consulta': async () => ({}), '/search-log': async () => ({ ok: true }), idEjecucion: () => turnos.length + 1 };
	const f = flujos.get(t.sesion.replace(/-nueva$/, '')) || new Flujo(wf, s); flujos.set(t.sesion.replace(/-nueva$/, ''), f); f.s = s; f.estatico = {};
	let cuerpo = null, error = null, tr = null; try { const x = f.turno({ chatInput: t.mensaje, sessionId: t.sesion }); cuerpo = await x.respuesta; const c = await x.fin; tr = c.corridas.Final[0].json.traza; } catch (x) { error = String(x.message); }
	turnos.push({ ...t, motor: etiqueta, status: error ? 500 : 200, error, ms: 0, ms_primer: 0, cuerpo: cuerpo && { ...cuerpo, t42: tr }, ejecucion: { estado: 'success', nodos: {}, tokens: {} } });
}
fs.writeFileSync(salida, JSON.stringify({ etiqueta: 'repeticion', variantes: [etiqueta], versiones: { [etiqueta]: 'local' }, inicio: 0, fin: 0, turnos: turnos.filter((t) => !t.sinGrabacion) }));
fs.writeFileSync(salida.replace(/\.json$/, '_distintas.json'), JSON.stringify(distintas, null, 1));
console.log(`${etiqueta}: ${turnos.length} turnos, ${turnos.filter((t) => t.sinGrabacion).length} sin grabación, ${turnos.filter((t) => t.error).length} con error, ${distintas.length} búsquedas con otros argumentos: ${distintas.map((d) => d.k).join(' ')}`);
