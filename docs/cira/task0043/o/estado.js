// TASK-0043 · O · nodo «Estado»: igual que el de TASK-0042 (estado de ESTA sesión en los datos estáticos del flujo, por
// sesión, con caducidad de 3 horas; nunca se lee otra sesión), pero con un contexto compacto para el intérprete:
// - búsqueda vigente sin claves vacías;
// - tarjetas como lista de nombres en orden (la posición es el índice + 1), hasta 12, nombres recortados;
// - pregunta pendiente solo si existe.
const pre = $('Pre').first().json;
const sd = $getWorkflowStaticData('global');
sd.t42 = sd.t42 || {};
const ahora = Date.now();
const TTL = 3 * 3600 * 1000;
for (const k of Object.keys(sd.t42)) if (ahora - (sd.t42[k].t || 0) > TTL) delete sd.t42[k];
const st = sd.t42[pre.sessionId] || null;

const compacto = (o) => {
	if (Array.isArray(o)) { const a = o.map(compacto).filter((x) => x !== undefined); return a.length ? a : undefined; }
	if (o && typeof o === 'object') {
		const r = {};
		for (const [k, v] of Object.entries(o)) { const c = compacto(v); if (c !== undefined) r[k] = c; }
		return Object.keys(r).length ? r : undefined;
	}
	return o === null || o === false || o === '' ? undefined : o;
};
const resumen = {};
if (st) {
	const b = compacto(st.busqueda || null);
	if (b) {
		// Lugares y exclusiones en la misma forma de tuplas que usa la salida del intérprete.
		if (b.lugares) b.lugares = b.lugares.map((l) => [l.texto, l.relacion]);
		if (b.excluir) b.excluir = b.excluir.map((x) => [x.campo, x.valor]);
		resumen.vigente = b;
	}
	const t = (st.tarjetas || []).slice(0, 12).map((x) => String(x.nombre || '').replace(/\s+/g, ' ').trim().slice(0, 48));
	if (t.length) resumen.tarjetas = t;
	if (st.pendiente) resumen.pendiente = compacto({ pregunta: st.pendiente.pregunta, opciones: st.pendiente.opciones || [] });
}

// Reglas aprobadas en el configurador (perfil de prueba), igual que en B y en C.
let reglasAdmin = '';
try {
	const r = $('CIRA Config Reglas').first().json;
	if (r && typeof r.texto === 'string') reglasAdmin = r.texto.trim().slice(0, 4000);
} catch (e) {}
const prompt = __PROMPT__ + (reglasAdmin ? '\n\nREGLAS DEL ADMINISTRADOR (configurador del buscador; aplícalas salvo que contradigan el esquema):\n' + reglasAdmin : '');

return [{ json: { systemPrompt: prompt, entrada: (Object.keys(resumen).length ? 'ESTADO: ' + JSON.stringify(resumen) + '\n' : '') + 'MENSAJE: ' + pre.chatInput, estado: st, t_estado: Date.now() } }];
