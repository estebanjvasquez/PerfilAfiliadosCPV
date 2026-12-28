// TASK-0045: arma la versión K a partir de O3 (TASK-0043, fuera del repo), sin tocar O3.
// Cambios: intérprete con catálogo y términos de búsqueda; varias frases en la misma llamada al buscador (resolvedPhrases);
// ciudades resueltas contra catálogo; preferencias que ordenan; exigencias sin soporte que se avisan; estado por sesión en
// una tabla de datos de n8n (una fila por sesión) en lugar de los datos estáticos del flujo.
// Uso: node build_t45.mjs <t43_O3.json> <dir salida fuera del repo> <id tabla de datos>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const [rutaO3, salida, tabla] = process.argv.slice(2);
if (!tabla) throw new Error('falta el id de la tabla');
const wf = JSON.parse(fs.readFileSync(rutaO3, 'utf8'));
const leer = (f) => fs.readFileSync(path.join(aqui, 'k', f), 'utf8').replace(/\r\n/g, '\n');
const cat = JSON.parse(leer('catalogo_perfil.json'));
const nodo = (n) => { const x = wf.nodes.find((y) => y.name === n); if (!x) throw new Error('no existe ' + n); return x; };
const cambia = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${n} apariciones de: ${a.slice(0, 70)}`); return s.split(a).join(b); };
const editar = (n, pares) => { let c = nodo(n).parameters.jsCode.replace(/\r\n/g, '\n'); for (const [a, b] of pares) c = cambia(c, a, b); nodo(n).parameters.jsCode = c; };

const hook = crypto.randomUUID();
for (const n of wf.nodes) n.id = crypto.randomUUID();
const ficha = JSON.parse(leer('ficha_inversion.json'));
Object.assign(nodo('Webhook'), { webhookId: hook });
nodo('Webhook').parameters.path = hook;

// 1. Estado por sesión.
const conoc = leer('conocimiento.txt').replace('__SERVICIOS__', cat.servicios.join('; ')).replace('__CPV__', cat.cpv.join('; '));
const orienta = leer('orientacion.txt').replace('__FECHA_FICHA__', ficha.fecha_texto).replace('__FICHA__', ficha.puntos.map((p) => `- ${p.id} · ${p.tema}: ${p.texto}`).join('\n'));
editar('Pre', [["return { json: { chatInput,", "const _r = $getWorkflowStaticData('global').reglas;\nconst reglas = _r && Date.now() - _r.t < 5 * 60 * 1000 ? _r.texto : null;\nreturn { json: { reglas, chatInput,"]]);
editar('Estado', [
	["const sd = $getWorkflowStaticData('global');\nsd.t42 = sd.t42 || {};\n", ''],
	['for (const k of Object.keys(sd.t42)) if (ahora - (sd.t42[k].t || 0) > TTL) delete sd.t42[k];\nconst st = sd.t42[pre.sessionId] || null;',
		"let st = null;\ntry { const f = $('Leer estado').first().json; if (f.sesion === pre.sessionId && f.estado) { const e = JSON.parse(f.estado); if (ahora - (e.t || 0) <= TTL) st = e; } } catch (e) { st = null; }"],
	["	if (b) {\n", "	if (b) {\n\t\tdelete b.terminos; delete b.cercanos;\n"],
	["	if (st.pendiente) resumen.pendiente", "	if (st.fallida) resumen.fallida = compacto({ actividad: st.fallida.actividad, lugares: (st.fallida.lugares || []).map((l) => [l.texto, l.relacion]) }) || true;\n	if (st.pendiente) resumen.pendiente"],
	["+ (reglasAdmin ?", `+ ${JSON.stringify(conoc + orienta)} + (reglasAdmin ?`],
	["	if (st.pendiente) resumen.pendiente", "	if (st.orientacion) resumen.orientacion = compacto({ rol: st.orientacion.rol, oferta: st.orientacion.oferta, aliados: st.orientacion.aliados, lugares: (st.orientacion.lugares || []).map((l) => [l.texto, l.relacion]) });\n	if (st.pendiente) resumen.pendiente"],
	["	const r = $('CIRA Config Reglas').first().json;\n	if (r && typeof r.texto === 'string') reglasAdmin = r.texto.trim().slice(0, 4000);",
		"	let texto = pre.reglas;\n	if (typeof texto !== 'string') {\n		// Solo las reglas (iguales para todas las sesiones) se guardan en los datos del flujo; nunca el estado de una sesión.\n		texto = $('CIRA Config Reglas').first().json.texto;\n		if (typeof texto === 'string') $getWorkflowStaticData('global').reglas = { texto, t: ahora };\n	}\n	if (typeof texto === 'string') reglasAdmin = texto.trim().slice(0, 4000);"],
]);

// 2. Compilar.
editar('Compilar', [
	["'intro', 'sugerencias'];", "'intro', 'sugerencias', 'buscar', 'cercanos', 'otros', 'rol', 'oferta', 'aliados', 'puntos'];"],
	["		inferido: lista(o.inferido),\n		respuesta:", "		inferido: lista(o.inferido),\n		terminos: lista(o.buscar),\n		cercanos: lista(o.cercanos),\n		otros: lista(o.otros),\n		rol: o.rol ?? null,\n		oferta: o.oferta ?? null,\n		aliados: lista(o.aliados),\n		puntos: lista(o.puntos),\n		respuesta:"],
	["const salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o } }];", leer('compilar_extra.js').replace('__CIUDADES__', JSON.stringify(cat.ciudades)) + "const _parche = {};\nconst salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o, _parche } }];"],
	["	const sd = $getWorkflowStaticData('global');\n	sd.t42 = sd.t42 || {};\n	sd.t42[pre.sessionId] = { ...(sd.t42[pre.sessionId] || {}), ...cambios, t: Date.now() };", '	Object.assign(_parche, cambios);'],
	["'inferido', 'respuesta', 'voz'];", "'inferido', 'respuesta', 'voz', 'terminos', 'cercanos', 'otros', 'rol', 'oferta', 'aliados', 'puntos'];"],
	["'fuera_de_alcance', 'ambigua'],", "'fuera_de_alcance', 'ambigua', 'orientacion'],\n	rol: ['comprador', 'proveedor', 'inversionista', 'aspirante'],"],
	["const quitar = Array.isArray(it.quitar)", "// Todo el directorio es de Venezuela: el país no es un filtro de lugar.\nI.lugares = I.lugares.filter((l) => !/^(VENEZUELA|(TODO )?EL PAIS|TODO EL TERRITORIO( NACIONAL)?|TERRITORIO NACIONAL)$/.test(plano(l.texto)));\n// Tras una orientación no hay búsqueda vigente: lo siguiente es una búsqueda nueva y las empresas ya vistas no se excluyen.\nif (it.tipo === 'busqueda' && st.orientacion && !st.busqueda) {\n	I.excluir = I.excluir.filter((x) => x.campo !== 'empresa');\n	if (!['reintentar', 'responde_aclaracion'].includes(it.cambio)) it.cambio = 'nueva';\n}\nconst quitar = Array.isArray(it.quitar)"],
	["if (it.tipo === 'fuera_de_alcance') {", leer('compilar_orientacion.js').replace('__FICHA_JSON__', JSON.stringify({ puntos: ficha.puntos, fuentes: ficha.fuentes, base: ficha.base, aliados: ficha.aliados, aviso: ficha.aviso, fecha_texto: ficha.fecha_texto })) + "if (it.tipo === 'fuera_de_alcance') {"],
	["	trabajos: it.requiere_trabajos_documentados === true,\n};", "	trabajos: it.requiere_trabajos_documentados === true,\n	terminos: terminosValidos(it.terminos, str(it.actividad)),\n	cercanos: terminosValidos(it.cercanos, str(it.actividad)).slice(0, 2),\n	preferencias: (Array.isArray(it.preferencias) ? it.preferencias : []).map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 4),\n	otros: (Array.isArray(it.otros) ? it.otros : []).map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 4),\n};\nconst inferidos = (Array.isArray(it.inferido) ? it.inferido : []).map(String);"],
	["	if (!I.sector) { validacion", "	if (I.sector && inferidos.includes('sector')) { validacion.corregidos.push('sector inferido: no se usa como filtro'); if (I.actividad) I.sector = null; }\n	else if (!I.sector) { validacion"],
	["periodo: { desde: null, hasta: null }, trabajos: false };\nconst base", "periodo: { desde: null, hasta: null }, trabajos: false, terminos: [], cercanos: [], preferencias: [], otros: [] };\nconst base"],
	["let S = JSON.parse(JSON.stringify(base));", "let S = { ...JSON.parse(JSON.stringify(vacia)), ...JSON.parse(JSON.stringify(base)) };\nconst unir = (a, b, n) => [...new Set([...(a || []), ...(b || [])])].slice(0, n);"],
	["	S.actividad = I.actividad || S.actividad;\n	S.relacion = I.relacion || S.relacion;", "	if (I.actividad && S.actividad && !mismoObjeto(I.actividad, S.actividad)) {\n		// «y también compresores»: suma otra necesidad sin perder la anterior.\n		S.terminos = unir([S.actividad, I.actividad], [...I.terminos, ...S.terminos], 7);\n		S.cercanos = unir(I.cercanos, S.cercanos, 3);\n		S.actividad = `${S.actividad} y ${I.actividad}`;\n	} else {\n		if (I.actividad) { S.terminos = unir(I.terminos, S.terminos, 5); S.cercanos = unir(I.cercanos, S.cercanos, 2); }\n		S.actividad = I.actividad || S.actividad;\n	}\n	S.preferencias = unir(S.preferencias, I.preferencias, 4);\n	S.otros = unir(S.otros, I.otros, 4);\n	S.relacion = I.relacion || S.relacion;"],
	["	if (I.actividad) S.actividad = I.actividad;\n	if (I.relacion)", "	if (I.actividad) { S.actividad = I.actividad; S.terminos = I.terminos; S.cercanos = I.cercanos; }\n	if (I.preferencias.length) S.preferencias = I.preferencias;\n	if (I.otros.length) S.otros = I.otros;\n	if (I.relacion)"],
	["	if (q === 'actividad') S.actividad = null;", "	if (q === 'actividad') { S.actividad = null; S.terminos = []; S.cercanos = []; S.relacion = null; }"],
	["'responde_aclaracion', 'ninguno'],", "'responde_aclaracion', 'ninguno', 'reintentar'],"],
	["} else if (cambio === 'quitar') {\n", "} else if (cambio === 'reintentar') {\n	if (st.fallida) S = { ...vacia, ...JSON.parse(JSON.stringify(st.fallida)) };\n} else if (cambio === 'quitar') {\n	S.excluir = [...S.excluir, ...I.excluir.filter((x) => !S.excluir.some((y) => y.campo === x.campo && plano(y.valor) === plano(x.valor)))];\n"],
	["cambio !== 'responde_aclaracion') {\n	S = ", "!['responde_aclaracion', 'reintentar'].includes(cambio)) {\n	S = "],
	["if (contesto && (it.tipo", "const yaBuscable = cambio === 'nueva' && I.lugares.some((l) => l.relacion !== 'zona_atendida') && !(Array.isArray(amb.opciones) && amb.opciones.length > 1);\nif (yaBuscable && it.tipo === 'ambigua') validacion.corregidos.push('pregunta innecesaria: hay lugar para buscar');\nif (contesto && (it.tipo"],
	["if (!contesto && (it.tipo", "if (!contesto && !yaBuscable && (it.tipo"],
	["	const t = limpiaLugar(l.texto);\n	const c = clase(t);\n	if (l.relacion === 'zona_atendida')", "	let t = limpiaLugar(l.texto);\n	let c = clase(t);\n	if (c === 'otro') {\n		const cc = ciudadCatalogo(l.texto);\n		if (cc) { t = cc; if (plano(cc) !== plano(l.texto)) validacion.corregidos.push(`lugar «${l.texto}» → ${cc}`); }\n	}\n	if (l.relacion === 'zona_atendida')"],
	["Con trabajos documentados o sede en la región ${l.texto}", "${l.relacion === 'trabajos' ? 'Con trabajos documentados' : 'Con trabajos documentados o sede'} en la región ${l.texto}"],
	["const args = { queryIntent: query ? 'SERVICE' : S.sector ? 'SECTOR' : 'CITY', explain: true, filtros };", "const args = { queryIntent: query ? 'SERVICE' : S.sector ? 'SECTOR' : 'CITY', explain: true, limit: 60, filtros };"],
	["	if (llano !== query) args.resolvedPhrases = [query];", "	const frases = [...(llano !== query ? [query] : []), ...(S.terminos || [])];\n	if (frases.length) args.resolvedPhrases = frases;"],
	["return salida({ accion: 'buscar', tool: 'search_empresas', args,", "// Categorías cercanas: segunda llamada en paralelo; «Verificar» solo la usa si faltan coincidencias directas.\nconst otra = query && (S.cercanos || []).length ? [{ json: { accion: 'buscar', tool: 'search_empresas', args: { ...args, query: plano(S.cercanos[0]).toLowerCase(), resolvedPhrases: S.cercanos } } }] : [];\nconst conCercanas = (o) => [...salida(o), ...otra];\nreturn conCercanas({ accion: 'buscar', tool: 'search_empresas', args,"],
	["if (cambio === 'mas') avisos.unshift(", "for (const o of S.otros || []) avisos.push(`«${o}» no lo puedo comprobar en el directorio: confírmalo con la empresa.`);\nif (cambio === 'mas') avisos.unshift("],
]);

// 3. Verificar: relación del lugar en regiones, prueba del tema en los trabajos, orden y estado.
editar('Verificar', [
	["const c = $('Compilar').first().json;", "const c = $('Compilar').first().json;\nconst est0 = $('Estado').first().json.estado || {};"],
	["	if (lugar && lugar.respaldo) {", leer('verificar_extra.js') + "	if (lugar && lugar.respaldo) {"],
	["const sd = $getWorkflowStaticData('global');\nsd.t42 = sd.t42 || {};\nconst prev = sd.t42[pre.sessionId] || {};", 'const prev = est0;\nlet nuevo;'],
	["	sd.t42[pre.sessionId] = { ...prev, busqueda:", "	nuevo = { ...prev, fallida: null, orientacion: null, busqueda:"],
	["if (r.error) {\n", leer('verificar_orientacion.js') + "if (r.error) {\n"],
	["	sd.t42[pre.sessionId] = { ...prev, ...(rows.length > 1", "	nuevo = { ...prev, ...(rows.length > 1"],
	["filtros_meta: meta, t_mcp } }];", "filtros_meta: meta, t_mcp, _nuevo: nuevo, avisosExtra } }];"],
	["let rows = [];\nlet lugar = null;", "let rows = [];\nlet cercanas = [];\ntry { const s = $input.all()[1]; if (s && !s.json.error) { const t2 = String(s.json.data); const m2 = t2.match(/data:\\s*(\\{[\\s\\S]*\\})/); const b2 = JSON.parse(JSON.parse(m2 ? m2[1] : t2).result.content[0].text); cercanas = Array.isArray(b2) ? b2 : b2.resultados || []; } } catch (e) { cercanas = []; }\nconst avisosExtra = [];\nlet lugar = null;"],
]);

// 4. Final: avisos añadidos y estado que se guarda.
editar('Final', [
	["let output;\n", leer('final_extra.js') + "\nlet output;\n"],
	["if (v && v.mensajeDirecto) {", "if (c.accion === 'orientacion') {\n	output = orientar();\n	type = v && v.rows && v.rows.length ? 'results' : 'conversation';\n	if (v && v.fallo) accion = 'fallo_tecnico';\n} else if (v && v.mensajeDirecto) {"],
	["output = parrafo(esc(c.mensaje || ''));", "output = formato(c.mensaje || '');"],
	["(c.avisos || []).length ?", "(c.avisos || []).concat((v && v.avisosExtra) || []).length ?"],
	["+ c.avisos.map(esc).join(' ') +", "+ c.avisos.concat((v && v.avisosExtra) || []).map(esc).join(' ') +"],
	["return [{ json: { output, type, t42: traza } }];", "const previo = $('Estado').first().json.estado || {};\nconst nuevo = (v && v._nuevo) || { ...previo, ...(c._parche || {}), t: ahora };\nif (v && v.fallo && c.accion === 'buscar') nuevo.fallida = c.busqueda;\nreturn [{ json: { respuesta: { output, type, t42: traza }, sesion: pre.sessionId, estado: JSON.stringify(nuevo), t: ahora } }];"],
]);

const td = { __rl: true, mode: 'id', value: tabla };
const esq = [['sesion', 'string'], ['estado', 'string'], ['t', 'number']].map(([id, type]) => ({ id, displayName: id, type, required: false, defaultMatch: false, display: true, readOnly: false, removed: false }));
wf.nodes.push(
	{ id: crypto.randomUUID(), name: 'Leer estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [300, 120], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'get', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: '={{ $json.sessionId }}' }] }, returnAll: false, limit: 1 } },
	{ id: crypto.randomUUID(), name: 'Guardar estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [2500, 420], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'upsert', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: "={{ $('Final').first().json.sesion }}" }] }, columns: { mappingMode: 'defineBelow', value: { sesion: "={{ $('Final').first().json.sesion }}", estado: "={{ $('Final').first().json.estado }}", t: "={{ $('Final').first().json.t }}" }, matchingColumns: [], schema: esq, attemptToConvertTypes: false, convertFieldsToString: false }, options: {} } },
);
nodo('Respond').parameters.responseBody = "={{ $('Final').first().json.respuesta }}";
const une = (a, b) => { wf.connections[a] = { main: [[{ node: b, type: 'main', index: 0 }]] }; };
une('Pre', 'Leer estado'); une('Leer estado', '¿Reglas en memoria?'); une('Final', 'Respond'); une('Respond', 'Guardar estado');
delete wf.connections['Guardar estado'];

// 5. Las reglas del configurador se leen de la red como mucho cada cinco minutos.
wf.nodes.push({ id: crypto.randomUUID(), name: '¿Reglas en memoria?', type: 'n8n-nodes-base.if', typeVersion: 2.2, position: [400, 120], parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: crypto.randomUUID(), leftValue: "={{ typeof $('Pre').first().json.reglas === 'string' }}", rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} } });
wf.connections['¿Reglas en memoria?'] = { main: [[{ node: 'Estado', type: 'main', index: 0 }], [{ node: 'CIRA Config Reglas', type: 'main', index: 0 }]] };

// 6. Texto en vivo: segunda entrada que transmite por partes (la usa la página) y el intérprete como agente sin herramientas,
// que es el nodo que n8n sabe transmitir. La entrada original sigue devolviendo un solo JSON (la usan las pruebas).
wf.nodes.push({ id: crypto.randomUUID(), name: 'Webhook vivo', type: 'n8n-nodes-base.webhook', typeVersion: 2.1, position: [0, 480], webhookId: hook + '-vivo', parameters: { httpMethod: 'POST', path: hook + '-vivo', responseMode: 'streaming', options: {} } });
une('Webhook vivo', 'Pre');
const viejo = nodo('Intérprete');
const { id: idInt, position: posInt, credentials } = viejo;
for (const k of Object.keys(viejo)) delete viejo[k];
Object.assign(viejo, { id: idInt, name: 'Intérprete', type: '@n8n/n8n-nodes-langchain.agent', typeVersion: 3, position: posInt, onError: 'continueRegularOutput', parameters: { promptType: 'define', text: '={{ $json.entrada }}', options: { systemMessage: '={{ $json.systemPrompt }}', enableStreaming: true } } });
wf.nodes.push({ id: crypto.randomUUID(), name: 'Modelo', type: '@n8n/n8n-nodes-langchain.lmChatOpenAi', typeVersion: 1.3, position: [800, 480], credentials: { openAiApi: credentials.openAiApi }, parameters: { model: { __rl: true, mode: 'id', value: 'gpt-6-luna' }, responsesApiEnabled: false, options: { responseFormat: 'json_object', reasoningEffort: 'low', timeout: 60000 } } });
wf.connections.Modelo = { ai_languageModel: [[{ node: 'Intérprete', type: 'ai_languageModel', index: 0 }]] };
Object.assign(nodo('Respond'), { typeVersion: 1.5 });
nodo('Respond').parameters.options = { enableStreaming: true };
{ const q = nodo('¿Buscar?').parameters.conditions.conditions[0]; q.leftValue = cambia(q.leftValue, '["buscar","detalle"].includes($json.accion)', '(["buscar","detalle"].includes($json.accion) || ($json.accion === "orientacion" && !!$json.tool))'); }

wf.name = '[PRUEBA TASK-0045] K · intérprete con catálogo y búsqueda múltiple';
const limpio = { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: { executionOrder: 'v1' } };
const s = JSON.stringify(limpio);
for (const n of limpio.nodes) if (n.parameters.jsCode) new Function('$', '$input', '$json', '$getWorkflowStaticData', n.parameters.jsCode);
if (/__(CIUDADES|SERVICIOS|CPV|FICHA|FECHA_FICHA|FICHA_JSON)__/.test(s)) throw new Error('marcador sin sustituir');
if (s.includes('perfilafiliados-mcp.sisteg')) throw new Error('apunta al buscador vivo');
if (/sd\.t42|StaticData\('global'\)(?!\.reglas)/.test(s)) throw new Error('queda estado de sesión en los datos del flujo');
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, 't43_K.json'), JSON.stringify(limpio, null, 1));
const g = path.join(salida, 'ganchos_nuevos.json');
fs.writeFileSync(g, JSON.stringify({ K: hook, ...(fs.existsSync(g) ? JSON.parse(fs.readFileSync(g, 'utf8')) : {}) }));
console.log(`K: ${limpio.nodes.length} nodos; prompt ${nodo('Estado').parameters.jsCode.length} caracteres`);
