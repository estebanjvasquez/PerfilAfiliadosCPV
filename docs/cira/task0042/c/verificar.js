// TASK-0042 · C · nodo «Verificar»: lee la respuesta del Worker, distingue fallo técnico (timeout, error HTTP, error MCP,
// respuesta malformada) de cero resultados y de empresa no encontrada, comprueba que cada empresa cumple los filtros
// obligatorios con los datos que trae la fila, y guarda el estado de la sesión (búsqueda, tarjetas en orden, mostradas).
const pre = $('Pre').first().json;
const c = $('Compilar').first().json;
const r = $input.first().json;
const t_mcp = Date.now();
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();

const fallar = (tipo, detalle) => [{ json: { rows: [], lugar: null, search_log_id: null, fallo: tipo, detalle: String(detalle || '').slice(0, 300), mensajeDirecto: 'Tuve un problema técnico al consultar el directorio y no puedo decirte si hay o no empresas para esta búsqueda. Inténtalo de nuevo en un momento.', t_mcp } }];

if (r.error) {
	const msg = typeof r.error === 'string' ? r.error : r.error.message || JSON.stringify(r.error);
	return fallar(/timeout|ETIMEDOUT|ECONNABORTED|aborted/i.test(msg) ? 'timeout' : 'http', msg);
}
const text = typeof r.data === 'string' ? r.data : JSON.stringify(r.data ?? r);
const m = text.match(/data:\s*(\{[\s\S]*\})/);
let rpc;
try { rpc = m ? JSON.parse(m[1]) : JSON.parse(text); } catch (e) { return fallar('malformada', 'no es JSON'); }
if (rpc.error) return fallar('mcp_error', rpc.error.message || 'error MCP');
const content = rpc.result && rpc.result.content && rpc.result.content[0] && rpc.result.content[0].text;
if (rpc.result && rpc.result.isError) return fallar('mcp_error', content || 'isError');
if (typeof content !== 'string') return fallar('malformada', 'sin result.content');
let body;
try { body = JSON.parse(content); } catch (e) { return fallar('malformada', 'content no es JSON'); }

let rows = [];
let lugar = null;
let meta = null;
if (Array.isArray(body)) rows = body;
else if (body && Array.isArray(body.resultados)) { rows = body.resultados; lugar = body.lugar || null; meta = body.filtros || null; }
else if (body && (body.found === false || body.error)) {
	if (c.accion === 'detalle' && body.found === false) {
		const que = c.pide && c.pide.rif ? `con el RIF ${c.pide.rif}` : c.pide && c.pide.nombre ? `con el nombre «${c.pide.nombre}»` : 'con esos datos';
		return [{ json: { rows: [], lugar: null, search_log_id: null, fallo: null, noEncontrada: true, mensajeDirecto: `No encontré en el directorio de afiliados ninguna empresa ${que}. Revisa el dato o dime el nombre de la empresa y la busco.`, t_mcp } }];
	}
	if (body.error) return fallar('mcp_error', body.error);
}
else if (body && body.id) rows = [body];
else return fallar('malformada', 'forma desconocida');

// Comprobación defensiva de los filtros obligatorios con los datos de la fila (el Worker ya los aplicó antes del corte).
const f = (c.args && c.args.filtros) || {};
const viol = [];
const cumple = (row) => {
	const est = plano(row.state_name), ciu = plano(row.city_name), sec = plano(row.sectores);
	if (f.sede_estados && !f.sede_estados.some((s) => plano(s) === est)) return 'sede_estado';
	if (f.sede_ciudades && !f.sede_ciudades.some((s) => plano(s) === ciu)) return 'sede_ciudad';
	if (f.excluir_sede_estados && f.excluir_sede_estados.some((s) => plano(s) === est)) return 'excluir_sede';
	if (f.excluir_sectores && f.excluir_sectores.some((s) => sec.includes(plano(s)))) return 'excluir_sector';
	if (f.sectores && !f.sectores.some((s) => sec.includes(plano(s)))) return 'sector';
	if (f.experiencia && !row.filtro_evidencia) return 'experiencia_sin_evidencia';
	if (f.excluir_ids && f.excluir_ids.includes(Number(row.id))) return 'excluida';
	return null;
};
if (c.accion === 'buscar') {
	rows = rows.filter((row) => { const v = cumple(row); if (v) viol.push({ id: row.id, v }); return !v; });
	if (lugar && lugar.respaldo) { viol.push({ respaldo: true }); rows = []; }
}

// Estado de la sesión.
const sd = $getWorkflowStaticData('global');
sd.t42 = sd.t42 || {};
const prev = sd.t42[pre.sessionId] || {};
const tarjetas = rows.map((x) => ({ id: Number(x.id), nombre: x.name }));
if (c.accion === 'buscar') {
	const mostrados = c.cambio === 'mas' ? [...(prev.mostrados || []), ...tarjetas.map((t) => t.id)] : tarjetas.map((t) => t.id);
	sd.t42[pre.sessionId] = { ...prev, busqueda: c.busqueda, tarjetas, mostrados, pendiente: null, t: Date.now() };
} else {
	// Detalle: las tarjetas siguen siendo las de la última búsqueda, salvo que el nombre traiga varias coincidencias.
	sd.t42[pre.sessionId] = { ...prev, ...(rows.length > 1 ? { tarjetas } : {}), pendiente: null, t: Date.now() };
}
return [{ json: { rows, lugar, search_log_id: null, fallo: null, violaciones: viol, filtros_meta: meta, t_mcp } }];
