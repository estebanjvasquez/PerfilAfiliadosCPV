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
Object.assign(nodo('Webhook'), { webhookId: hook });
nodo('Webhook').parameters.path = hook;

// 1. Estado por sesión.
const conoc = leer('conocimiento.txt').replace('__SERVICIOS__', cat.servicios.join('; ')).replace('__CPV__', cat.cpv.join('; '));
editar('Estado', [
	["const sd = $getWorkflowStaticData('global');\nsd.t42 = sd.t42 || {};\n", ''],
	['for (const k of Object.keys(sd.t42)) if (ahora - (sd.t42[k].t || 0) > TTL) delete sd.t42[k];\nconst st = sd.t42[pre.sessionId] || null;',
		"let st = null;\ntry { const f = $('Leer estado').first().json; if (f.sesion === pre.sessionId && f.estado) { const e = JSON.parse(f.estado); if (ahora - (e.t || 0) <= TTL) st = e; } } catch (e) { st = null; }"],
	["	if (b) {\n", "	if (b) {\n\t\tdelete b.terminos; delete b.cercanos;\n"],
	["	if (st.pendiente) resumen.pendiente", "	if (st.fallida) resumen.fallida = compacto({ actividad: st.fallida.actividad, lugares: (st.fallida.lugares || []).map((l) => [l.texto, l.relacion]) }) || true;\n	if (st.pendiente) resumen.pendiente"],
	["+ (reglasAdmin ?", `+ ${JSON.stringify(conoc)} + (reglasAdmin ?`],
]);

// 2. Compilar.
editar('Compilar', [
	["'intro', 'sugerencias'];", "'intro', 'sugerencias', 'buscar', 'cercanos', 'otros'];"],
	["		inferido: lista(o.inferido),\n		respuesta:", "		inferido: lista(o.inferido),\n		terminos: lista(o.buscar),\n		cercanos: lista(o.cercanos),\n		otros: lista(o.otros),\n		respuesta:"],
	["const salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o } }];", leer('compilar_extra.js').replace('__CIUDADES__', JSON.stringify(cat.ciudades)) + "const _parche = {};\nconst salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o, _parche } }];"],
	["	const sd = $getWorkflowStaticData('global');\n	sd.t42 = sd.t42 || {};\n	sd.t42[pre.sessionId] = { ...(sd.t42[pre.sessionId] || {}), ...cambios, t: Date.now() };", '	Object.assign(_parche, cambios);'],
	["'inferido', 'respuesta', 'voz'];", "'inferido', 'respuesta', 'voz', 'terminos', 'cercanos', 'otros'];"],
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
	["	sd.t42[pre.sessionId] = { ...prev, busqueda:", "	nuevo = { ...prev, fallida: null, busqueda:"],
	["	sd.t42[pre.sessionId] = { ...prev, ...(rows.length > 1", "	nuevo = { ...prev, ...(rows.length > 1"],
	["filtros_meta: meta, t_mcp } }];", "filtros_meta: meta, t_mcp, _nuevo: nuevo, avisosExtra } }];"],
	["let rows = [];\nlet lugar = null;", "let rows = [];\nlet cercanas = [];\ntry { const s = $input.all()[1]; if (s && !s.json.error) { const t2 = String(s.json.data); const m2 = t2.match(/data:\\s*(\\{[\\s\\S]*\\})/); const b2 = JSON.parse(JSON.parse(m2 ? m2[1] : t2).result.content[0].text); cercanas = Array.isArray(b2) ? b2 : b2.resultados || []; } } catch (e) { cercanas = []; }\nconst avisosExtra = [];\nlet lugar = null;"],
]);

// 4. Final: avisos añadidos y estado que se guarda.
editar('Final', [
	["(c.avisos || []).length ?", "(c.avisos || []).concat((v && v.avisosExtra) || []).length ?"],
	["+ c.avisos.map(esc).join(' ') +", "+ c.avisos.concat((v && v.avisosExtra) || []).map(esc).join(' ') +"],
	["return [{ json: { output, type, t42: traza } }];", "const previo = $('Estado').first().json.estado || {};\nconst nuevo = (v && v._nuevo) || { ...previo, ...(c._parche || {}), t: ahora };\nif (v && v.fallo && c.accion === 'buscar') nuevo.fallida = c.busqueda;\nreturn [{ json: { respuesta: { output, type, t42: traza }, sesion: pre.sessionId, estado: JSON.stringify(nuevo), t: ahora } }];"],
]);

const td = { __rl: true, mode: 'id', value: tabla };
const esq = [['sesion', 'string'], ['estado', 'string'], ['t', 'number']].map(([id, type]) => ({ id, displayName: id, type, required: false, defaultMatch: false, display: true, readOnly: false, removed: false }));
wf.nodes.push(
	{ id: crypto.randomUUID(), name: 'Leer estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [300, 120], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'get', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: '={{ $json.sessionId }}' }] }, returnAll: false, limit: 1 } },
	{ id: crypto.randomUUID(), name: 'Guardar estado', type: 'n8n-nodes-base.dataTable', typeVersion: 1, position: [2500, 420], alwaysOutputData: true, onError: 'continueRegularOutput', parameters: { resource: 'row', operation: 'upsert', dataTableId: td, matchType: 'allConditions', filters: { conditions: [{ keyName: 'sesion', condition: 'eq', keyValue: '={{ $json.sesion }}' }] }, columns: { mappingMode: 'defineBelow', value: { sesion: '={{ $json.sesion }}', estado: '={{ $json.estado }}', t: '={{ $json.t }}' }, matchingColumns: [], schema: esq, attemptToConvertTypes: false, convertFieldsToString: false }, options: {} } },
);
nodo('Respond').parameters.responseBody = "={{ $('Final').first().json.respuesta }}";
const une = (a, b) => { wf.connections[a] = { main: [[{ node: b, type: 'main', index: 0 }]] }; };
une('Pre', 'Leer estado'); une('Leer estado', 'CIRA Config Reglas'); une('Final', 'Guardar estado'); une('Guardar estado', 'Respond');

wf.name = '[PRUEBA TASK-0045] K · intérprete con catálogo y búsqueda múltiple';
const limpio = { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: { executionOrder: 'v1' } };
const s = JSON.stringify(limpio);
for (const n of limpio.nodes) if (n.parameters.jsCode) new Function('$', '$input', '$json', '$getWorkflowStaticData', n.parameters.jsCode);
if (/__(CIUDADES|SERVICIOS|CPV)__/.test(s)) throw new Error('marcador sin sustituir');
if (s.includes('perfilafiliados-mcp.sisteg')) throw new Error('apunta al buscador vivo');
if (s.includes("$getWorkflowStaticData('global')")) throw new Error('queda estado global');
fs.mkdirSync(salida, { recursive: true });
fs.writeFileSync(path.join(salida, 't43_K.json'), JSON.stringify(limpio, null, 1));
const g = path.join(salida, 'ganchos_nuevos.json');
fs.writeFileSync(g, JSON.stringify({ K: hook, ...(fs.existsSync(g) ? JSON.parse(fs.readFileSync(g, 'utf8')) : {}) }));
console.log(`K: ${limpio.nodes.length} nodos; prompt ${nodo('Estado').parameters.jsCode.length} caracteres`);
