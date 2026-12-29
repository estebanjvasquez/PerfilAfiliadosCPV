// TASK-0047 · arma el flujo que reemplaza a CIRA Test (staging) a partir de K2 y del flujo vivo respaldado.
// Conserva de CIRA Test: ruta y origen permitido del webhook, registro de búsquedas (votos y evaluación) y CIRA_log.
// Quita de K2: entrada de la página de pruebas, interruptores de prueba, traza en la respuesta y fuentes en borrador.
// Uso: node build_promo.mjs <respaldo CIRA Test.json> <t43_K2.json> <id tabla de estado> <salida.json>
import fs from 'node:fs';
import crypto from 'node:crypto';
const [vivoP, k2P, tabla, salida] = process.argv.slice(2);
const vivo = JSON.parse(fs.readFileSync(vivoP, 'utf8')), k2 = JSON.parse(fs.readFileSync(k2P, 'utf8'));
const V = (n) => { const x = vivo.nodes.find((y) => y.name === n); if (!x) throw new Error(`falta ${n} en CIRA Test`); return structuredClone(x); };
const K = (n) => { const x = k2.nodes.find((y) => y.name === n); if (!x) throw new Error(`falta ${n} en K2`); return x; };
const cambia = (nodo, de, a) => { const s = nodo.parameters.jsCode; if (s.split(de).length !== 2) throw new Error(`${nodo.name}: «${de.slice(0, 60)}» aparece ${s.split(de).length - 1} veces`); nodo.parameters.jsCode = s.split(de).join(a); };

// 1. Entrada: la de CIRA Test, sin la de la página de pruebas.
const hook = V('Webhook1');
const w = K('Webhook');
w.parameters = structuredClone(hook.parameters); w.webhookId = hook.webhookId;
k2.nodes = k2.nodes.filter((n) => n.name !== 'Webhook vivo');
delete k2.connections['Webhook vivo'];

// 2. Nada de interruptores de prueba, traza ni borradores.
cambia(K('Pre'), "modo: body._modo || null, hoy: body._hoy || null, sinAtajo: body._sin_atajo === true,", 'modo: null, hoy: null, sinAtajo: false,');
cambia(K('Pre'), 'fallo: body._t42_fallo || null', 'fallo: null');
cambia(K('Estado'), "const REVISION = true && pre.modo !== 'publico';", 'const REVISION = false; // CIRA Test muestra solo fuentes aprobadas');
cambia(K('Final'), 'respuesta: { output, type, t42: traza }', 'respuesta: { output, type }, traza');
for (const n of ['CIRA Config Reglas', 'Refrescar config']) { if (!K(n).parameters.url.endsWith('?borradores=1')) throw new Error(n); K(n).parameters.url = K(n).parameters.url.replace('?borradores=1', ''); }

// 3. Estado de las conversaciones en su propia tabla; se borra lo que tenga más de un día (caduca a las 3 horas).
for (const n of ['Leer estado', 'Guardar estado']) K(n).parameters.dataTableId.value = tabla;
const nuevo = (name, type, typeVersion, position, parameters, extra = {}) => ({ id: crypto.randomUUID(), name, type, typeVersion, position, parameters, ...extra });
k2.nodes.push(nuevo('Limpiar estados', 'n8n-nodes-base.dataTable', 1, [2700, 260], { resource: 'row', operation: 'deleteRows', dataTableId: { __rl: true, mode: 'id', value: tabla }, matchType: 'allConditions', filters: { conditions: [{ keyName: 't', condition: 'lt', keyValue: '={{ Date.now() - 24 * 60 * 60 * 1000 }}' }] }, options: {} }, { onError: 'continueRegularOutput' }));

// 4. Registro de búsquedas: da el número que usan los votos y «Evaluar esta búsqueda».
const base = new URL(K('Call MCP').parameters.url).origin;
const bsl = V('Build Search Log'), log = V('Log Search'), att = V('Attach Log Id');
cambia(bsl, "'T30-B r2 + T32-ficha-id + T40-lugar + T41-config'", "'T47-K2'");
cambia(bsl, "$('Pre-Procesing3')", "$('Pre')");
cambia(bsl, "$('Parse Intent JSON3')", "$('Compilar')");
cambia(bsl, "const bsp = $('Build System Prompt').first().json;\n", '');
cambia(bsl, "(bsp.promptVersion || '') + ' | ' + FLOW_REVISION", 'FLOW_REVISION');
cambia(bsl, 'agent_params: p.params', 'agent_params: p.args || p.params || null');
cambia(bsl, 'u.toolError || null', 'u.fallo || null');
log.parameters.url = base + new URL(log.parameters.url).pathname;
log.parameters.options = { ...log.parameters.options, timeout: 3000 };
cambia(att, "$('Unwrap MCP Result')", "$('Verificar')");
bsl.position = [1700, 60]; log.position = [1860, 60]; att.position = [2020, 60];

// 5. CIRA_log: las mismas columnas, leídas de los nodos de K2.
const bl = V('Build Log'), cl = V("Call 'CIRA_log'");
cambia(bl, "$('Webhook1')", "$('Webhook')");
cambia(bl, "$('Pre-Procesing3')", "$('Pre')");
cambia(bl, "$('Parse Intent JSON3')", "$('Compilar')");
cambia(bl, "$('Interactive Intent Agent3')", "$('Intérprete')");
cambia(bl, "$('Unwrap MCP Result')", "$('Verificar')");
cambia(bl, "$('OpenAI Chat Model')", "$('Modelo')");
cambia(bl, "var searchReady = String(parse.isSearchReady) === 'true';", "var fin = safe(function(){ return $('Final').first().json; }, {});\nvar traza = fin.traza || {};\nvar searchReady = parse.accion === 'buscar' || parse.accion === 'detalle';");
cambia(bl, "var agentRaw = agent.output || '';", "var agentRaw = typeof agent.output === 'string' ? agent.output : agent.output ? JSON.stringify(agent.output) : '';");
cambia(bl, "var error_log_val = (parse_status === 'failed') ? 'json_parse_failed' : null;", "var error_log_val = traza.fallo ? 'fallo_' + traza.fallo : (parse_status === 'failed') ? 'json_parse_failed' : null;");
cambia(bl, 'var respuesta_ia = agent.output || parse.conversationalText || null;', 'var respuesta_ia = agentRaw || parse.mensaje || null;');
cambia(bl, "safe(function(){ return $json.output; }, null)\n          || safe(function(){ return $('Format Cards2').first().json.output; }, null)\n          || safe(function(){ return $('Code in JavaScript1').first().json.output; }, null)", "safe(function(){ return fin.respuesta.output; }, null)");
cambia(bl, 'tokens = agent.response_metadata.tokenUsage.totalTokens;', 'tokens = traza.uso.entrada + traza.uso.salida;');
cambia(bl, 'needs_clarification: (parse.needsClarification === true || parse.needsClarification === \'true\')', "needs_clarification: parse.accion === 'aclarar'");
cambia(bl, 'mcp_params: parse.params ? JSON.stringify(parse.params) : null', 'mcp_params: parse.args ? JSON.stringify(parse.args) : null');
bl.position = [2700, 640]; cl.position = [2900, 640];
for (const n of [bsl, log, att, bl, cl]) k2.nodes.push(n);

// 6. Conexiones.
const a = (...ns) => ({ main: [ns.map((node) => ({ node, type: 'main', index: 0 }))] });
const C = k2.connections;
C['Verificar'] = a('Build Search Log'); C['Build Search Log'] = a('Log Search'); C['Log Search'] = a('Attach Log Id'); C['Attach Log Id'] = a('¿Directo?');
C['Respond'] = a('Guardar estado', 'Build Log'); C['Build Log'] = a("Call 'CIRA_log'");
C['Guardar estado'] = a('Limpiar estados', '¿Refrescar?');
const nombres = new Set(k2.nodes.map((n) => n.name));
for (const [o, c] of Object.entries(C)) for (const d of Object.values(c).flat(2).filter(Boolean)) if (!nombres.has(o) || !nombres.has(d.node)) throw new Error(`conexión rota ${o} → ${d.node}`);
const txt = JSON.stringify(k2.nodes);
for (const m of txt.matchAll(/\$\('([^']+)'\)/g)) if (!nombres.has(m[1])) throw new Error(`referencia a un nodo que no existe: ${m[1]}`);
if (/_t42_fallo|_sin_atajo|borradores=1|t42: traza/.test(txt)) throw new Error('quedan interruptores de prueba');
fs.writeFileSync(salida, JSON.stringify({ name: vivo.name, nodes: k2.nodes, connections: C, settings: vivo.settings }));
console.log(`armado: ${k2.nodes.length} nodos → ${salida}`);
