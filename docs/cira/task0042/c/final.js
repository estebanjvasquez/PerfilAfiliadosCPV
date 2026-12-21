// TASK-0042 · C · nodo «Final»: arma la respuesta del webhook ({output, type} como B) con los avisos de los filtros
// aplicados y una traza mínima para la evaluación (acción, llamada, empresas mostradas, tiempos por etapa).
const pre = $('Pre').first().json;
const c = $('Compilar').first().json;
let v = null;
try { v = $('Verificar').first().json; } catch (e) { v = null; }
const j = $input.first().json;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const parrafo = (s) => '<p style="margin:0 0 8px 0">' + s + '</p>';

let output;
let type = 'conversation';
let accion = c.accion;
if (v && v.mensajeDirecto) {
	output = parrafo(esc(v.mensajeDirecto));
	if (v.fallo) accion = 'fallo_tecnico';
} else if (j.output !== undefined && (c.accion === 'buscar' || c.accion === 'detalle')) {
	const av = (c.avisos || []).length ? '<p style="margin:0 0 8px 0;font-size:12px;color:var(--color-text-secondary)">' + c.avisos.map(esc).join(' ') + '</p>' : '';
	output = av + j.output;
	type = (v && v.rows && v.rows.length) ? 'results' : 'conversation';
} else {
	output = parrafo(esc(c.mensaje || ''));
	if (c.opciones && c.opciones.length) output += parrafo(c.opciones.map((o) => '• ' + esc(o)).join('<br>'));
}
const ahora = Date.now();
const traza = {
	accion,
	cambio: c.cambio || null,
	tool: c.tool || null,
	args: c.args || null,
	ids: v && v.rows ? v.rows.map((r) => Number(r.id)) : [],
	fallo: (v && v.fallo) || c.fallo || null,
	violaciones: (v && v.violaciones) || [],
	validacion: c.validacion,
	matriz: c.matriz,
	intent: c.intent,
	tiempos: { interpretar: c.t_compilar - $('Estado').first().json.t_estado, mcp: v ? v.t_mcp - c.t_compilar : 0, total: ahora - pre.t0 },
};
return [{ json: { output, type, t42: traza } }];
