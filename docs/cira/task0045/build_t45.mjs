// TASK-0045: arma la versión K a partir de O3 (TASK-0043, fuera del repo), sin tocar O3.
// Cambios: intérprete con catálogo y términos de búsqueda; varias frases en la misma llamada al buscador (resolvedPhrases);
// ciudades resueltas contra catálogo; preferencias que ordenan; exigencias sin soporte que se avisan; estado por sesión en
// una tabla de datos de n8n (una fila por sesión) en lugar de los datos estáticos del flujo.
// TASK-0046: orientar y preguntar antes de mostrar empresas, respuesta inmediata sin modelo, fuentes de conocimiento
// administrables, memoria protegida contra escrituras tardías y configuración que se refresca después de responder.
// La versión K anterior (referencia de la comparación) se arma con este archivo en el commit 1ef2b31.
// Uso: node build_t45.mjs <t43_O3.json> <dir salida fuera del repo> <id tabla de datos> [clave=K] [modelo=gpt-6-luna] [razonamiento=low]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const [rutaO3, salida, tabla, CLAVE = 'K', MODELO = 'gpt-6-luna', RAZONA = 'low'] = process.argv.slice(2);
if (!tabla) throw new Error('falta el id de la tabla');
const wf = JSON.parse(fs.readFileSync(rutaO3, 'utf8'));
const leer = (f) => fs.readFileSync(path.join(aqui, 'k', f), 'utf8').replace(/\r\n/g, '\n');
const cat = JSON.parse(leer('catalogo_perfil.json'));
const nodo = (n) => { const x = wf.nodes.find((y) => y.name === n); if (!x) throw new Error('no existe ' + n); return x; };
const cambia = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${n} apariciones de: ${a.slice(0, 70)}`); return s.split(a).join(b); };
const editar = (n, pares) => { let c = nodo(n).parameters.jsCode.replace(/\r\n/g, '\n'); for (const [a, b] of pares) c = cambia(c, a, b); nodo(n).parameters.jsCode = c; };

const hook = crypto.randomUUID();
for (const n of wf.nodes) n.id = crypto.randomUUID();
const iniciales = JSON.parse(leer('fuentes_iniciales.json'));
Object.assign(nodo('Webhook'), { webhookId: hook });
nodo('Webhook').parameters.path = hook;

// 1. Estado por sesión.
const conoc = leer('conocimiento.txt').replace('__SERVICIOS__', cat.servicios.join('; ')).replace('__CPV__', cat.cpv.join('; '));
const orienta = leer('orientacion.txt');
const estadoExtra = leer('estado_extra.js').replace('__REVISION__', 'true').replace('__FUENTES_INICIALES__', () => JSON.stringify(iniciales));
editar('Pre', [["return { json: { chatInput,", "const _r = $getWorkflowStaticData('global').reglas;\n// Hasta 10 minutos se responde con lo guardado; si tiene más de un minuto se actualiza después de contestar.\nconst reglas = _r && Date.now() - _r.t < 10 * 60 * 1000 ? _r : null;\nreturn { json: { reglas, refrescar: !!reglas && Date.now() - reglas.t > 60 * 1000, modo: body._modo || null, hoy: body._hoy || null, sinAtajo: body._sin_atajo === true, chatInput,"]]);
editar('Estado', [
	["const sd = $getWorkflowStaticData('global');\nsd.t42 = sd.t42 || {};\n", ''],
	['for (const k of Object.keys(sd.t42)) if (ahora - (sd.t42[k].t || 0) > TTL) delete sd.t42[k];\nconst st = sd.t42[pre.sessionId] || null;',
		"let st = null;\ntry { const f = $('Leer estado').all().map((x) => x.json).filter((x) => x.sesion === pre.sessionId && x.estado).sort((a, b) => b.t - a.t)[0]; if (f) { const e = JSON.parse(f.estado); if (ahora - (e.t || 0) <= TTL) st = e; } } catch (e) { st = null; }"],
	["	if (b) {\n", "	if (b) {\n\t\tdelete b.terminos; delete b.cercanos; delete b.exactos;\n"],
	["	if (st.pendiente) resumen.pendiente", "	if (st.fallida) resumen.fallida = compacto({ actividad: st.fallida.actividad, lugares: (st.fallida.lugares || []).map((l) => [l.texto, l.relacion]) }) || true;\n	if (st.pendiente) resumen.pendiente"],
	["+ (reglasAdmin ?", `+ ${JSON.stringify(conoc + orienta)} + textoFuentes + (reglasAdmin ?`],
	["const prompt = ", estadoExtra + "\nconst prompt = "],
	["estado: st, t_estado", "estado: st, fuentes: usadas, atajo, t_estado"],
	["let reglasAdmin = '';", "let reglasAdmin = '';\nlet conocimientoAdmin = null;"],
	["	if (st.pendiente) resumen.pendiente", "	if (st.orientacion) resumen.orientacion = compacto({ rol: st.orientacion.rol, oferta: st.orientacion.oferta, aliados: st.orientacion.aliados, pregunta: st.orientacion.pregunta, lugares: (st.orientacion.lugares || []).map((l) => [l.texto, l.relacion]) });\n	if (st.pendiente) resumen.pendiente"],
	["	const r = $('CIRA Config Reglas').first().json;\n	if (r && typeof r.texto === 'string') reglasAdmin = r.texto.trim().slice(0, 4000);",
		"	let conf = pre.reglas;\n	if (!conf) {\n		// Solo la configuración (igual para todas las sesiones) se guarda en los datos del flujo; nunca el estado de una sesión.\n		const r = $('CIRA Config Reglas').first().json;\n		if (typeof r.texto === 'string') conf = $getWorkflowStaticData('global').reglas = { texto: r.texto, conocimiento: r.conocimiento || null, t: ahora };\n	}\n	if (conf) { reglasAdmin = conf.texto.trim().slice(0, 4000); conocimientoAdmin = conf.conocimiento || null; }"],
]);

// 2. Compilar.
editar('Compilar', [
	["'intro', 'sugerencias'];", "'intro', 'sugerencias', 'buscar', 'exacto', 'cercanos', 'otros', 'rol', 'oferta', 'aliados', 'puntos', 'abierta', 'paso'];"],
	["const raw = String(", "const raw = est.atajo ? JSON.stringify(est.atajo) : String("],
	["		inferido: lista(o.inferido),\n		respuesta:", "		inferido: lista(o.inferido),\n		terminos: textos(o.buscar),\n		exactos: textos(o.exacto),\n		cercanos: textos(o.cercanos),\n		otros: textos(o.otros).filter((x) => !/^(unas? |unos )?\\d+ (empresas?|resultados?|opciones|afiliad[ao]s?)$/i.test(String(x).trim())),\n		rol: o.rol ?? null,\n		oferta: o.oferta ?? null,\n		aliados: lista(o.aliados),\n		puntos: lista(o.puntos),\n		abierta: o.abierta === true,\n		paso: o.paso ?? null,\n		respuesta:"],
	["const salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o } }];", leer('compilar_extra.js').replace('__CIUDADES__', JSON.stringify(cat.ciudades)) + "const _parche = {};\nconst salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o, _parche } }];"],
	["	const sd = $getWorkflowStaticData('global');\n	sd.t42 = sd.t42 || {};\n	sd.t42[pre.sessionId] = { ...(sd.t42[pre.sessionId] || {}), ...cambios, t: Date.now() };", '	Object.assign(_parche, cambios);'],
	["'inferido', 'respuesta', 'voz'];", "'inferido', 'respuesta', 'voz', 'terminos', 'exactos', 'cercanos', 'otros', 'rol', 'oferta', 'aliados', 'puntos', 'abierta', 'paso'];"],
	["'fuera_de_alcance', 'ambigua'],", "'fuera_de_alcance', 'ambigua', 'orientacion'],\n	rol: ['comprador', 'proveedor', 'inversionista', 'aspirante'],"],
	["const quitar = Array.isArray(it.quitar)", "// Todo el directorio es de Venezuela: el país no es un filtro de lugar.\nI.lugares = I.lugares.filter((l) => !/^(VENEZUELA|(TODO )?EL PAIS|TODO EL TERRITORIO( NACIONAL)?|TERRITORIO NACIONAL)$/.test(plano(l.texto)));\n// Tras una orientación no hay búsqueda vigente: lo siguiente es una búsqueda nueva y las empresas ya vistas no se excluyen.\nif (it.tipo === 'busqueda' && st.orientacion && !st.busqueda) {\n	I.excluir = I.excluir.filter((x) => x.campo !== 'empresa');\n	if (!['reintentar', 'responde_aclaracion'].includes(it.cambio)) it.cambio = 'nueva';\n}\nconst quitar = Array.isArray(it.quitar)"],
	["empresa: { nombre: emp.nombre ?? null,", "empresa: { id: est.atajo ? emp.id ?? null : null, nombre: emp.nombre ?? null,"],
	["	if (pos) {\n", "	if (emp.id) return salida({ accion: 'detalle', tool: 'get_empresa', args: { id: emp.id }, queryIntent: 'COMPANY', humanSummary: str(emp.nombre), params: { query: str(emp.nombre) }, voz: vozDelAgente(null), busqueda: st.busqueda || null, intent: it });\n	if (pos) {\n"],
	// TASK-0047: normaliza antes de validar la intención; «costa afuera» se busca también como «offshore».
	["	S.excluir = [...S.excluir, ...I.excluir];", "	S.excluir = [...S.excluir, ...I.excluir.filter((x) => !S.excluir.some((y) => y.campo === x.campo && plano(y.valor) === plano(x.valor)))];"],
	// TASK-0047: excluir también una ciudad del catálogo; y la acción pedida se comprueba en «Verificar», no se anuncia aquí.
	["avisos.push(`Sin empresas con sede en ${x.valor}.`); } else limit.push({ tipo: 'excluir', x });", "avisos.push(`Sin empresas con sede en ${x.valor}.`); }\n		else if (ciudadCatalogo(x.valor)) { add('excluir_sede_ciudades', ciudadCatalogo(x.valor)); avisos.push(`Sin empresas con sede en ${x.valor}.`); }\n		else limit.push({ tipo: 'excluir', x });"],
	["if (S.relacion && query) avisos.push(", "if (S.relacion && query && !(S.exactos || []).length && S.relacion !== 'ha_ejecutado') avisos.push("],
	["const anioOk = ", leer('compilar_normaliza.js') + "const anioOk = "],
	["		else exp.textos = [...(exp.textos || []), l.texto];", "		else if (l.texto === 'costa afuera' && !S.trabajos && S.relacion !== 'ha_ejecutado' && !S.periodo.desde && !S.periodo.hasta) { filtros.texto_cualquiera = [...MAR_TERMINOS]; avisos.push('Solo empresas que declaran costa afuera o tienen trabajos documentados allí.'); continue; }\n		else exp.textos = [...(exp.textos || []), ...(l.texto === 'costa afuera' ? MAR_TERMINOS : [l.texto])];"],
	["// Respuestas de texto: conversar,", leer('compilar_orientacion.js') + "// Respuestas de texto: conversar,"],
	["'¡Hola! Soy CIRA. ¿Qué empresa, servicio o producto de la industria buscas?'", "'¡Hola! Soy CIRA, asistente de la Cámara Petrolera de Venezuela. Puedo ayudarte a encontrar una empresa afiliada, a ubicar posibles clientes para lo que ofreces o a orientarte si quieres invertir. ¿Qué necesitas?'"],
	["	return salida({ accion: 'conversar', mensaje: m, intent: it });", "	const citados = it.tipo === 'institucional' ? (Array.isArray(it.puntos) ? it.puntos : []).map(String).filter((p) => PUNTOS.has(p)) : [];\n	return salida({ accion: 'conversar', mensaje: m, ...citar(citados.map((p) => PUNTOS.get(p).fuente)), intent: it });"],
	["	trabajos: it.requiere_trabajos_documentados === true,\n};", "	trabajos: it.requiere_trabajos_documentados === true,\n	terminos: terminosValidos(it.terminos, str(it.actividad)),\n	exactos: exactosValidos(it.exactos, it.relacion, str(it.actividad), it.otros),\n	cercanos: terminosValidos(it.cercanos, str(it.actividad)).slice(0, 2),\n	preferencias: (Array.isArray(it.preferencias) ? it.preferencias : []).map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 4),\n	otros: (Array.isArray(it.otros) ? it.otros : []).map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 4),\n};\nconst inferidos = (Array.isArray(it.inferido) ? it.inferido : []).map(String);"],
	["	if (!I.sector) { validacion", "	if (I.sector && inferidos.includes('sector')) { validacion.corregidos.push('sector inferido: no se usa como filtro'); if (I.actividad) I.sector = null; }\n	else if (!I.sector) { validacion"],
	["periodo: { desde: null, hasta: null }, trabajos: false };\nconst base", "periodo: { desde: null, hasta: null }, trabajos: false, terminos: [], exactos: [], cercanos: [], preferencias: [], otros: [] };\nconst base"],
	["let S = JSON.parse(JSON.stringify(base));", "let S = { ...JSON.parse(JSON.stringify(vacia)), ...JSON.parse(JSON.stringify(base)) };\nconst unir = (a, b, n) => [...new Set([...(a || []), ...(b || [])])].slice(0, n);"],
	["	S.actividad = I.actividad || S.actividad;\n	S.relacion = I.relacion || S.relacion;", "	if (I.actividad && S.actividad && !mismoObjeto(I.actividad, S.actividad)) {\n		// «y también compresores»: suma otra necesidad sin perder la anterior.\n		S.terminos = unir([S.actividad, I.actividad], [...I.terminos, ...S.terminos], 7);\n		S.cercanos = unir(I.cercanos, S.cercanos, 3);\n		S.exactos = I.exactos.length && (S.exactos || []).length ? unir(I.exactos, S.exactos, 10) : [];\n		S.actividad = `${S.actividad} y ${I.actividad}`;\n	} else {\n		if (I.actividad) { S.terminos = unir(I.terminos, S.terminos, 5); S.cercanos = unir(I.cercanos, S.cercanos, 2); S.exactos = I.exactos.length ? I.exactos : S.exactos; }\n		S.actividad = I.actividad || S.actividad;\n	}\n	S.preferencias = unir(S.preferencias, I.preferencias, 4);\n	S.otros = unir(S.otros, I.otros, 4);\n	S.relacion = I.relacion || S.relacion;"],
	["	if (I.actividad) S.actividad = I.actividad;\n	if (I.relacion)", "	if (I.actividad) { S.actividad = I.actividad; S.terminos = I.terminos; S.cercanos = I.cercanos; S.exactos = I.exactos; }\n	if (I.preferencias.length) S.preferencias = I.preferencias;\n	if (I.otros.length) S.otros = I.otros;\n	if (I.relacion)"],
	["	if (q === 'actividad') S.actividad = null;", "	if (q === 'actividad') { S.actividad = null; S.terminos = []; S.cercanos = []; S.exactos = []; S.relacion = null; }"],
	["'responde_aclaracion', 'ninguno'],", "'responde_aclaracion', 'ninguno', 'reintentar'],"],
	["} else if (cambio === 'quitar') {\n", "} else if (cambio === 'reintentar') {\n	if (st.fallida) S = { ...vacia, ...JSON.parse(JSON.stringify(st.fallida)) };\n} else if (cambio === 'quitar') {\n	S.excluir = [...S.excluir, ...I.excluir.filter((x) => !S.excluir.some((y) => y.campo === x.campo && plano(y.valor) === plano(x.valor)))];\n"],
	["cambio !== 'responde_aclaracion') {\n	S = ", "!['responde_aclaracion', 'reintentar'].includes(cambio)) {\n	S = "],
	["if (contesto && (it.tipo", "const yaBuscable = cambio === 'nueva' && I.lugares.some((l) => l.relacion !== 'zona_atendida') && !(Array.isArray(amb.opciones) && amb.opciones.length > 1);\nif (yaBuscable && it.tipo === 'ambigua') validacion.corregidos.push('pregunta innecesaria: hay lugar para buscar');\nif (contesto && (it.tipo"],
	["if (!contesto && (it.tipo", "if (!contesto && !yaBuscable && (it.tipo"],
	["	const t = limpiaLugar(l.texto);\n	const c = clase(t);\n	if (l.relacion === 'zona_atendida')", "	let t = limpiaLugar(l.texto);\n	let c = clase(t);\n	if (c === 'otro') {\n		const cc = ciudadCatalogo(l.texto);\n		if (cc) { t = cc; if (plano(cc) !== plano(l.texto)) validacion.corregidos.push(`lugar «${l.texto}» → ${cc}`); }\n	}\n	if (l.relacion === 'zona_atendida')"],
	["Con trabajos documentados o sede en la región ${l.texto}", "${l.relacion === 'trabajos' ? 'Con trabajos documentados' : 'Con trabajos documentados o sede'} en la región ${l.texto}"],
	["const args = { queryIntent: query ? 'SERVICE' : S.sector ? 'SECTOR' : 'CITY', explain: true, filtros };", "const args = { queryIntent: query ? 'SERVICE' : S.sector ? 'SECTOR' : 'CITY', explain: true, limit: 60, filtros };"],
	["	if (llano !== query) args.resolvedPhrases = [query];", "	if (!(S.exactos || []).length) S.exactos = exactosPropios(S.actividad);\n	const frases = [...(llano !== query ? [query] : []), ...(S.terminos || []), ...frasesExactas(S, query)];\n	if (frases.length) args.resolvedPhrases = frases;"],
	["return salida({ accion: 'buscar', tool: 'search_empresas', args,", "// Categorías cercanas: segunda llamada en paralelo; «Verificar» solo la usa si faltan coincidencias directas.\nconst otra = query && (S.cercanos || []).length ? [{ json: { accion: 'buscar', tool: 'search_empresas', args: { ...args, query: plano(S.cercanos[0]).toLowerCase(), resolvedPhrases: S.cercanos } } }] : [];\nconst conCercanas = (o) => [...salida(o), ...otra];\nreturn conCercanas({ accion: 'buscar', tool: 'search_empresas', args,"],
	["if (cambio === 'mas') avisos.unshift(", "// Si las palabras exactas ya llevan la exigencia («válvula API 6A»), la comprueba «Verificar» empresa por empresa.\nconst fichas = (s) => plano(s).split(/[^A-Z0-9]+/).filter((w) => /\\d/.test(w) || w.length > 4);\nconst sinComprobar = (S.otros || []).filter((o) => !((S.exactos || []).length && S.exactos.every((e) => fichas(o).some((w) => fichas(e).includes(w) && !fichas(S.actividad).includes(w)))));\nif (sinComprobar.length) avisos.push(`${sinComprobar.map((o) => '«' + o + '»').join(' y ')} no lo puedo comprobar en el directorio: confírmalo con la empresa.`);\nif (cambio === 'mas') avisos.unshift("],
]);

// 3. Verificar: relación del lugar en regiones, prueba del tema en los trabajos, orden y estado.
editar('Verificar', [
	["const c = $('Compilar').first().json;", "const c = $('Compilar').first().json;\nconst est0 = $('Estado').first().json.estado || {};\nlet matiz = null;"],
	["	if (f.excluir_sectores && ", "	if (f.excluir_sede_ciudades && f.excluir_sede_ciudades.some((s) => plano(s) === ciu)) return 'excluir_sede';\n	if (f.excluir_sectores && "],
	["	if (lugar && lugar.respaldo) {", leer('verificar_extra.js').replace('__EXACTO__\n', () => leer('verificar_exacto.js')) + "	if (lugar && lugar.respaldo) {"],
	["const sd = $getWorkflowStaticData('global');\nsd.t42 = sd.t42 || {};\nconst prev = sd.t42[pre.sessionId] || {};", 'const prev = est0;\nlet nuevo;'],
	["	sd.t42[pre.sessionId] = { ...prev, busqueda:", "	nuevo = { ...prev, fallida: null, orientacion: null, busqueda:"],
	["if (r.error) {\n", leer('verificar_orientacion.js') + "if (r.error) {\n"],
	["	sd.t42[pre.sessionId] = { ...prev, ...(rows.length > 1", "	nuevo = { ...prev, ...(rows.length > 1"],
	["filtros_meta: meta, t_mcp } }];", "filtros_meta: meta, t_mcp, _nuevo: nuevo, avisosExtra, matiz } }];"],
	["let rows = [];\nlet lugar = null;", "let rows = [];\nlet cercanas = [];\ntry { const s = $input.all()[1]; if (s && !s.json.error) { const t2 = String(s.json.data); const m2 = t2.match(/data:\\s*(\\{[\\s\\S]*\\})/); const b2 = JSON.parse(JSON.parse(m2 ? m2[1] : t2).result.content[0].text); cercanas = Array.isArray(b2) ? b2 : b2.resultados || []; } } catch (e) { cercanas = []; }\nconst avisosExtra = [];\nlet lugar = null;"],
]);

// 3b. Tarjetas: la cabecera, las pestañas y los separadores dicen qué prueba cada empresa (TASK-0047).
editar('Format Cards', [
	["function renderGrouped() {", leer('tarjetas_matiz.js') + "function renderGrouped() {"],
	["  // TASK-0040: búsqueda solo por lugar", "  if (!expFirst || nCap && MATIZ && !MATIZ.capE) lead = leadMatiz(lead);\n  // TASK-0040: búsqueda solo por lugar"],
	["+ ROL_NOTE + '</div>'\n        + '<div style=\"display:flex", "+ (MATIZ && MATIZ.relacion ? '' : ROL_NOTE) + '</div>'\n        + '<div style=\"display:flex"],
	["? 'Su perfil menciona ' + que + '.'", "? 'Su perfil menciona &laquo;' + txt(String(cap.nombre).replace(/^texto del perfil[^:]*:\\s*/i, '').replace(/^\"|\"$/g, '')) + '&raquo;.'"],
	["return groupRow(r, i, 'exp'); })", "return separadorExp(exp, i) + groupRow(r, i, 'exp'); })"],
	["var bCap = viewButton(VIEW_CAP + ' ('", "var bCap = viewButton(nombreVista() + ' ('"],
	["cap.map(function (r, i) { return groupRow(r, i, 'cap'); })", "cap.map(function (r, i) { return separador(cap, i) + groupRow(r, i, 'cap'); })"],
]);

// 4. Final: avisos añadidos y estado que se guarda.
editar('Final', [
	["let output;\n", leer('final_extra.js') + "\nlet output;\n"],
	["if (v && v.mensajeDirecto) {", "if (c.accion === 'orientacion') {\n	output = orientar();\n	type = v && v.rows && v.rows.length ? 'results' : 'conversation';\n	if (v && v.fallo) accion = 'fallo_tecnico';\n} else if (v && v.mensajeDirecto) {"],
	["output = parrafo(esc(c.mensaje || ''));", "output = formato(c.mensaje || '') + citas();"],
	["(c.avisos || []).length ?", "(c.avisos || []).concat((v && v.avisosExtra) || []).length ?"],
	["+ c.avisos.map(esc).join(' ') +", "+ c.avisos.concat((v && v.avisosExtra) || []).map(esc).join(' ') +"],
	["return [{ json: { output, type, t42: traza } }];", "const previo = $('Estado').first().json.estado || {};\nconst nuevo = (v && v._nuevo) || { ...previo, ...(c._parche || {}), t: ahora };\nif (v && v.fallo && c.accion === 'buscar') nuevo.fallida = c.busqueda;\nif (c.intent && ['inversionista', 'proveedor'].includes(c.intent.rol)) nuevo.perfil = { ...(nuevo.perfil || {}), rol: c.intent.rol, ...(c.intent.oferta ? { oferta: c.intent.oferta } : {}) };\ntraza.atajo = !!$('Estado').first().json.atajo;\nreturn [{ json: { respuesta: { output, type, t42: traza }, sesion: pre.sessionId, estado: JSON.stringify(nuevo), t: pre.t0 } }];"],
]);

const td = { __rl: true, mode: 'id', value: tabla };
const esq = [['sesion', 'string'], ['estado', 'string'], ['t', 'number']].map(([id, type]) => ({ id, displayName: id, type, required: false, defaultMatch: false, display: true, readOnly: false, removed: false }));
wf.nodes.push(
	{ id: crypto.randomUUID(), name: 'Leer estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [300, 120], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'get', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: '={{ $json.sessionId }}' }] }, returnAll: false, limit: 10 } },
	{ id: crypto.randomUUID(), name: 'Guardar estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [2500, 420], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'upsert', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: "={{ $('Final').first().json.sesion }}" }, { keyName: 't', condition: 'lte', keyValue: "={{ $('Final').first().json.t }}" }] }, columns: { mappingMode: 'defineBelow', value: { sesion: "={{ $('Final').first().json.sesion }}", estado: "={{ $('Final').first().json.estado }}", t: "={{ $('Final').first().json.t }}" }, matchingColumns: [], schema: esq, attemptToConvertTypes: false, convertFieldsToString: false }, options: {} } },
);
nodo('Respond').parameters.responseBody = "={{ $('Final').first().json.respuesta }}";
const une = (a, b) => { wf.connections[a] = { main: [[{ node: b, type: 'main', index: 0 }]] }; };
une('Pre', 'Leer estado'); une('Leer estado', '¿Reglas en memoria?'); une('Final', 'Respond'); une('Respond', 'Guardar estado');
delete wf.connections['Guardar estado'];

// 5. Las reglas del configurador se leen de la red como mucho cada cinco minutos.
wf.nodes.push({ id: crypto.randomUUID(), name: '¿Reglas en memoria?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [400, 120], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: crypto.randomUUID(), leftValue: "={{ !!$('Pre').first().json.reglas }}", rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} } });
wf.connections['¿Reglas en memoria?'] = { main: [[{ node: 'Estado', type: 'main', index: 0 }], [{ node: 'CIRA Config Reglas', type: 'main', index: 0 }]] };

nodo('CIRA Config Reglas').parameters.url += '?borradores=1'; // la copia de revisión muestra los borradores, marcados
// 5b. Refresco después de responder: quien pregunta no espera la lectura de la configuración.
const si = (nombre, expr, position) => ({ id: crypto.randomUUID(), name: nombre, type: 'n8n-nodes-base.if', typeVersion: 2.2, position, parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: crypto.randomUUID(), leftValue: expr, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} } });
{
	const lector = JSON.parse(JSON.stringify(nodo('CIRA Config Reglas')));
	wf.nodes.push(si('¿Refrescar?', "={{ $('Pre').first().json.refrescar }}", [2700, 420]), { ...lector, id: crypto.randomUUID(), name: 'Refrescar config', position: [2900, 420], onError: 'continueRegularOutput' },
		{ id: crypto.randomUUID(), name: 'Guardar config', type: 'n8n-nodes-base.code', typeVersion: 2, position: [3100, 420], parameters: { jsCode: "// Configuración igual para todas las sesiones; nunca el estado de una sesión.\nconst r = $input.first().json;\nif (typeof r.texto === 'string') $getWorkflowStaticData('global').reglas = { texto: r.texto, conocimiento: r.conocimiento_error ? $('Pre').first().json.reglas.conocimiento : r.conocimiento || null, t: Date.now() };\nreturn [];" } });
	une('Guardar estado', '¿Refrescar?'); une('¿Refrescar?', 'Refrescar config'); une('Refrescar config', 'Guardar config');
}

// 5c. Petición inequívoca: se contesta sin llamar al modelo.
wf.nodes.push(si('¿Inmediata?', '={{ !!$json.atajo }}', [700, 120]));
une('Estado', '¿Inmediata?');
wf.connections['¿Inmediata?'] = { main: [[{ node: 'Compilar', type: 'main', index: 0 }], [{ node: 'Intérprete', type: 'main', index: 0 }]] };

// 6. Texto en vivo: segunda entrada que transmite por partes (la usa la página) y el intérprete como agente sin herramientas,
// que es el nodo que n8n sabe transmitir. La entrada original sigue devolviendo un solo JSON (la usan las pruebas).
wf.nodes.push({ id: crypto.randomUUID(), name: 'Webhook vivo', type: 'n8n-nodes-base.webhook', typeVersion: 2.1, position: [0, 480], webhookId: hook + '-vivo', parameters: { httpMethod: 'POST', path: hook + '-vivo', responseMode: 'streaming', options: {} } });
une('Webhook vivo', 'Pre');
const viejo = nodo('Intérprete');
const { id: idInt, position: posInt, credentials } = viejo;
for (const k of Object.keys(viejo)) delete viejo[k];
Object.assign(viejo, { id: idInt, name: 'Intérprete', type: '@n8n/n8n-nodes-langchain.agent', typeVersion: 3, position: posInt, onError: 'continueRegularOutput', parameters: { promptType: 'define', text: '={{ $json.entrada }}', options: { systemMessage: '={{ $json.systemPrompt }}', enableStreaming: true } } });
wf.nodes.push({ id: crypto.randomUUID(), name: 'Modelo', type: '@n8n/n8n-nodes-langchain.lmChatOpenAi', typeVersion: 1.3, position: [800, 480], credentials: { openAiApi: credentials.openAiApi }, parameters: { model: { __rl: true, mode: 'id', value: MODELO }, responsesApiEnabled: false, options: { responseFormat: 'json_object', reasoningEffort: RAZONA, timeout: 60000 } } });
wf.connections.Modelo = { ai_languageModel: [[{ node: 'Intérprete', type: 'ai_languageModel', index: 0 }]] };
// TASK-0047: una categoría CPV también coincide por el nombre de sus categorías superiores («Macho» está dentro de «Válvulas»).
{ const p = nodo('Call MCP').parameters; p.jsonBody = cambia(p.jsonBody, '{ grupos: true, perfil: "test" }', '{ grupos: true, perfil: "test", ramas: true }'); }
Object.assign(nodo('Respond'), { typeVersion: 1.5 });
nodo('Respond').parameters.options = { enableStreaming: true };
{ const q = nodo('¿Buscar?').parameters.conditions.conditions[0]; q.leftValue = cambia(q.leftValue, '["buscar","detalle"].includes($json.accion)', '(["buscar","detalle"].includes($json.accion) || ($json.accion === "orientacion" && !!$json.tool))'); }

wf.name = `[PRUEBA TASK-0046] ${CLAVE} · orienta antes de mostrar, respuesta inmediata y fuentes administrables`;
const limpio = { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: { executionOrder: 'v1' } };
const s = JSON.stringify(limpio);
for (const n of limpio.nodes) if (n.parameters.jsCode) new Function('$', '$input', '$json', '$getWorkflowStaticData', n.parameters.jsCode);
if (/__(CIUDADES|SERVICIOS|CPV|REVISION|FUENTES_INICIALES)__/.test(s)) throw new Error('marcador sin sustituir');
if (s.includes('perfilafiliados-mcp.sisteg')) throw new Error('apunta al buscador vivo');
if (/sd\.t42|StaticData\('global'\)(?!\.reglas)/.test(s)) throw new Error('queda estado de sesión en los datos del flujo');
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, `t43_${CLAVE}.json`), JSON.stringify(limpio, null, 1));
const g = path.join(salida, 'ganchos_nuevos.json');
fs.writeFileSync(g, JSON.stringify({ [CLAVE]: hook, ...(fs.existsSync(g) ? JSON.parse(fs.readFileSync(g, 'utf8')) : {}) }));
console.log(`${CLAVE} (${MODELO}, ${RAZONA}): ${limpio.nodes.length} nodos; prompt ${nodo('Estado').parameters.jsCode.length} caracteres`);
