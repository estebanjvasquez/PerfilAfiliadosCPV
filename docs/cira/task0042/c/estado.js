// TASK-0042 · C · nodo «Estado»: carga el estado confirmado de ESTA sesión y arma la entrada del intérprete.
// El estado vive en los datos estáticos del flujo (solo persisten en ejecuciones de producción, es decir, con el flujo
// activo), por sesión y con caducidad de 3 horas. Nunca se lee el estado de otra sesión.
const pre = $('Pre').first().json;
const sd = $getWorkflowStaticData('global');
sd.t42 = sd.t42 || {};
const ahora = Date.now();
const TTL = 3 * 3600 * 1000;
for (const k of Object.keys(sd.t42)) if (ahora - (sd.t42[k].t || 0) > TTL) delete sd.t42[k];
const st = sd.t42[pre.sessionId] || null;

// Lo que ve el intérprete: la búsqueda vigente, las tarjetas mostradas (posición y nombre) y la pregunta pendiente.
const resumen = st
	? {
			busqueda_vigente: st.busqueda || null,
			tarjetas: (st.tarjetas || []).slice(0, 12).map((t, i) => ({ posicion: i + 1, nombre: t.nombre })),
			pregunta_pendiente: st.pendiente ? { pregunta: st.pendiente.pregunta, opciones: st.pendiente.opciones || [] } : null,
		}
	: {};

// Reglas aprobadas en el configurador (perfil de prueba), igual que en B.
let reglasAdmin = '';
try {
	const r = $('CIRA Config Reglas').first().json;
	if (r && typeof r.texto === 'string') reglasAdmin = r.texto.trim().slice(0, 4000);
} catch (e) {}
const prompt = __PROMPT__ + (reglasAdmin ? '\n\nREGLAS DEL ADMINISTRADOR (configurador del buscador; aplícalas salvo que contradigan el esquema):\n' + reglasAdmin : '');

return [{ json: { systemPrompt: prompt, entrada: 'ESTADO: ' + JSON.stringify(resumen) + '\nMENSAJE: ' + pre.chatInput, estado: st, t_estado: Date.now() } }];
