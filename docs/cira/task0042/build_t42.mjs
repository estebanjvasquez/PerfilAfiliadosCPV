// TASK-0042: arma las tres copias aisladas para la comparación A/B/C, a partir de los respaldos (fuera del repo).
//   A  = copia del chat viejo (Z2OvMPk0zj2MSYwL): catálogos de staging como herramientas de código, memoria en proceso,
//        y se detiene antes de la consulta MySQL: devuelve la cláusula WHERE, que el corredor ejecuta en una MySQL 8
//        desechable con datos de staging. No toca la MySQL de producción.
//   B  = copia del chat actual (zbVLoCdR09IA9yQK) sin cambios de comportamiento: memoria en proceso, sin registros, y
//        apuntada a la copia aislada del Worker (idéntica al vivo sin «filtros», 41/41).
//   C  = candidato: Estado → intérprete (una llamada, salida JSON, sin herramientas ni memoria de chat) → Compilar
//        (determinista) → Worker copia con «filtros» → Verificar → tarjetas de B → Final.
// Las tres respetan un campo de prueba «_t42_fallo» (mcp_error | timeout | malformada) para inducir fallos.
// Uso: node build_t42.mjs <respaldo A.json> <respaldo B.json> <catalogo_staging.json> <dir salida fuera del repo>
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const [rutaA, rutaB, rutaCat, salida] = process.argv.slice(2);
const leer = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
const vivo = (wf) => (wf.activeVersion?.nodes ? { ...wf, nodes: wf.activeVersion.nodes, connections: wf.activeVersion.connections } : wf);
const A0 = vivo(leer(rutaA));
const B0 = vivo(leer(rutaB));
const cat = leer(rutaCat);
const WORKER_VIVO = 'https://perfilafiliados-mcp.sisteg.workers.dev';
const WORKER_COPIA = 'https://perfilafiliados-mcp-t42-prueba.sisteg.workers.dev';
const uuid = () => crypto.randomUUID();
const clon = (x) => JSON.parse(JSON.stringify(x));
const nodo = (wf, n) => {
	const x = wf.nodes.find((y) => y.name === n);
	if (!x) throw new Error(`no existe el nodo ${n}`);
	return x;
};
const quitar = (wf, nombres) => {
	wf.nodes = wf.nodes.filter((n) => !nombres.includes(n.name));
	for (const n of nombres) delete wf.connections[n];
	for (const v of Object.values(wf.connections)) for (const arr of Object.values(v)) for (const salidaN of arr) for (let i = salidaN.length - 1; i >= 0; i--) if (nombres.includes(salidaN[i].node)) salidaN.splice(i, 1);
};
const unir = (wf, de, a, tipo = 'main', indice = 0) => {
	wf.connections[de] = wf.connections[de] || {};
	wf.connections[de][tipo] = wf.connections[de][tipo] || [];
	while (wf.connections[de][tipo].length <= indice) wf.connections[de][tipo].push([]);
	wf.connections[de][tipo][indice].push({ node: a, type: tipo, index: 0 });
};
const memoriaEnProceso = (anterior) => ({
	id: uuid(),
	name: anterior.name,
	type: '@n8n/n8n-nodes-langchain.memoryBufferWindow',
	typeVersion: 1.3,
	position: anterior.position,
	parameters: { sessionIdType: 'customKey', sessionKey: anterior.parameters.sessionKey, contextWindowLength: 5 },
});
const conFallo = (code, nombrePre) => code.replace(/return \{ json: \{ chatInput, sessionId, meta, t0: Date\.now\(\) \} \};/, "return { json: { chatInput, sessionId, meta, t0: Date.now(), fallo: body._t42_fallo || null } };") + (code.includes('_t42_fallo') ? '' : '');
const exprFallo = (pre) => `$('${pre}').first().json.fallo`;
const cuerpoMcp = (pre, tool, args) =>
	`={{ JSON.stringify({ jsonrpc: "2.0", id: 1, method: (${exprFallo(pre)} === "malformada" ? "tools/list" : "tools/call"), params: { name: (${exprFallo(pre)} === "mcp_error" ? "herramienta_inexistente_t42" : ${tool}), arguments: (${tool} === "search_empresas" ? Object.assign({}, ${args}, { grupos: true, perfil: "test" }) : ${args}) } }) }}`;
const sinRegistro = (wf) => quitar(wf, ["Build Log", "Call 'CIRA_log'"]);
const aWorkerCopia = (wf) => { wf.nodes = JSON.parse(JSON.stringify(wf.nodes).split(WORKER_VIVO).join(WORKER_COPIA)); };
const ganchos = { A: uuid(), B: uuid(), C: uuid() };
const nuevoWebhook = (n, hook) => { n.id = uuid(); n.webhookId = hook; n.parameters = { ...n.parameters, path: hook, options: {} }; };

// ── A ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const A = clon(A0);
A.name = '[PRUEBA TASK-0042] A · copia aislada del chat viejo';
nuevoWebhook(nodo(A, 'Webhook1'), ganchos.A);
const preA = nodo(A, 'Pre-Procesing3');
preA.parameters.jsCode = conFallo(preA.parameters.jsCode);
const memA = nodo(A, 'Postgres Memory Intent3');
A.nodes[A.nodes.indexOf(memA)] = memoriaEnProceso(memA);
for (const [n, tabla] of [['Catalog Sectores2', 'sectors'], ['Catalog Servicios2', 'services']]) {
	const v = nodo(A, n);
	A.nodes[A.nodes.indexOf(v)] = {
		id: uuid(), name: n, type: '@n8n/n8n-nodes-langchain.toolCode', typeVersion: 1.3, position: v.position,
		parameters: { name: tabla === 'sectors' ? 'catalogo_sectores' : 'catalogo_servicios', description: v.parameters.toolDescription, language: 'javaScript', jsCode: `// TASK-0042: catálogo de staging en lugar de la MySQL de producción.\nreturn ${JSON.stringify(JSON.stringify(cat[tabla]))};` },
	};
}
quitar(A, ['MySQL Query3', 'If2', 'Code in JavaScript1', 'Respond Conversation6', 'Format Cards2', 'Final Respond3', 'Google Gemini Chat Model5']);
sinRegistro(A);
A.nodes.push({ id: uuid(), name: 'Respond WHERE (T42)', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [1400, 200], parameters: { respondWith: 'json', responseBody: "={{ { type: 't42_where', whereClause: $json.whereClause, queryIntent: $json.queryIntent, humanSummary: $json.humanSummary } }}", options: {} } });
unir(A, 'Is Search Ready?3', 'Respond WHERE (T42)', 'main', 0);

// ── B ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const B = clon(B0);
B.name = '[PRUEBA TASK-0042] B · copia aislada del chat actual';
nuevoWebhook(nodo(B, 'Webhook1'), ganchos.B);
const preB = nodo(B, 'Pre-Procesing3');
preB.parameters.jsCode = conFallo(preB.parameters.jsCode);
const memB = nodo(B, 'Postgres Memory Intent3');
B.nodes[B.nodes.indexOf(memB)] = memoriaEnProceso(memB);
aWorkerCopia(B);
const mcpB = nodo(B, 'Call MCP Empresas');
mcpB.parameters.jsonBody = cuerpoMcp('Pre-Procesing3', '$json.tool', '$json.params');
mcpB.parameters.options = { ...mcpB.parameters.options, timeout: `={{ ${exprFallo('Pre-Procesing3')} === "timeout" ? 1 : 300000 }}` };
quitar(B, ['Build Search Log', 'Log Search']);
unir(B, 'Unwrap MCP Result', 'Attach Log Id');
nodo(B, 'Attach Log Id').parameters.jsCode = "// TASK-0042: copia sin registro de búsquedas (registros separados).\nreturn [{ json: Object.assign({}, $('Unwrap MCP Result').first().json, { search_log_id: null }) }];";
sinRegistro(B);

// ── C ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
const src = (f) => fs.readFileSync(path.join(aqui, 'c', f), 'utf8');
const parseB = nodo(B0, 'Parse Intent JSON3').parameters.jsCode;
const desde = (s, ini, fin) => { const i = s.indexOf(ini); const j = s.indexOf(fin, i); if (i < 0 || j < 0) throw new Error('no encontré ' + ini); return s.slice(i, j); };
const voz = desde(parseB, 'const OPERADORAS', '\n', 0) + '\n' + desde(parseB, 'function vozDelAgente', '\nconst rawOutput');
const refsC = (code) => code.split("$('Parse Intent JSON3')").join("$('Compilar')").split("$('Pre-Procesing3')").join("$('Pre')").split("$('Unwrap MCP Result')").join("$('Verificar')");
const code = (name, js, pos) => ({ id: uuid(), name, type: 'n8n-nodes-base.code', typeVersion: 2, position: pos, parameters: { jsCode: js } });
const si = (name, left, op, right, pos) => ({
	id: uuid(), name, type: 'n8n-nodes-base.if', typeVersion: 2.2, position: pos,
	parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: uuid(), leftValue: left, rightValue: right, operator: op }], combinator: 'and' }, options: {} },
});
const C = { name: '[PRUEBA TASK-0042] C · candidato con análisis de intención', nodes: [], connections: {}, settings: { executionOrder: 'v1' } };
const whC = clon(nodo(B0, 'Webhook1'));
whC.name = 'Webhook';
nuevoWebhook(whC, ganchos.C);
const preC = clon(nodo(B0, 'Pre-Procesing3'));
Object.assign(preC, { id: uuid(), name: 'Pre' });
preC.parameters.jsCode = conFallo(preC.parameters.jsCode);
const reglasC = clon(nodo(B0, 'CIRA Config Reglas'));
reglasC.id = uuid();
reglasC.parameters.url = reglasC.parameters.url.split(WORKER_VIVO).join(WORKER_COPIA);
reglasC.onError = 'continueRegularOutput';
const modeloC = clon(nodo(B0, 'OpenAI Chat Model'));
modeloC.id = uuid();
modeloC.parameters.options = { responseFormat: 'json_object' };
const prompt = src('prompt_interprete.txt');
const matriz = JSON.parse(src('matriz_capacidades.json'));
const mcpC = clon(nodo(B0, 'Call MCP Empresas'));
Object.assign(mcpC, { id: uuid(), name: 'Call MCP', onError: 'continueRegularOutput' });
mcpC.parameters.url = mcpC.parameters.url.split(WORKER_VIVO).join(WORKER_COPIA);
mcpC.parameters.jsonBody = cuerpoMcp('Pre', '$json.tool', '$json.args');
mcpC.parameters.options = { ...mcpC.parameters.options, timeout: `={{ ${exprFallo('Pre')} === "timeout" ? 1 : 30000 }}` };
C.nodes.push(
	{ ...whC, position: [0, 300] },
	{ ...preC, position: [200, 300] },
	{ ...reglasC, position: [400, 300] },
	code('Estado', src('estado.js').replace('__PROMPT__', JSON.stringify(prompt)), [600, 300]),
	{ id: uuid(), name: 'Intérprete', type: '@n8n/n8n-nodes-langchain.agent', typeVersion: 1.7, position: [800, 300], parameters: { promptType: 'define', text: '={{ $json.entrada }}', options: { systemMessage: '={{ $json.systemPrompt }}' } } },
	{ ...modeloC, position: [800, 520] },
	code('Compilar', src('compilar.js').replace('__MATRIZ__', JSON.stringify(matriz)).replace('__VOZ__', voz), [1000, 300]),
	si('¿Buscar?', '={{ ["buscar","detalle"].includes($json.accion) }}', { type: 'boolean', operation: 'true', singleValue: true }, '', [1200, 300]),
	{ ...mcpC, position: [1400, 200] },
	code('Verificar', src('verificar.js'), [1600, 200]),
	si('¿Directo?', '={{ !!$json.mensajeDirecto }}', { type: 'boolean', operation: 'true', singleValue: true }, '', [1800, 200]),
	si('¿Cero?', '={{ $json.rows.length }}', { type: 'number', operation: 'equals' }, 0, [2000, 260]),
	code('Sin resultados', refsC(nodo(B0, 'Code in JavaScript1').parameters.jsCode), [2200, 200]),
	code('Format Cards', refsC(nodo(B0, 'Format Cards2').parameters.jsCode), [2200, 360]),
	code('Final', src('final.js'), [2400, 300]),
	{ id: uuid(), name: 'Respond', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [2600, 300], parameters: { respondWith: 'json', responseBody: '={{ $json }}', options: {} } },
);
for (const [de, a, i] of [['Webhook', 'Pre'], ['Pre', 'CIRA Config Reglas'], ['CIRA Config Reglas', 'Estado'], ['Estado', 'Intérprete'], ['Intérprete', 'Compilar'], ['Compilar', '¿Buscar?'], ['¿Buscar?', 'Call MCP', 0], ['¿Buscar?', 'Final', 1], ['Call MCP', 'Verificar'], ['Verificar', '¿Directo?'], ['¿Directo?', 'Final', 0], ['¿Directo?', '¿Cero?', 1], ['¿Cero?', 'Sin resultados', 0], ['¿Cero?', 'Format Cards', 1], ['Sin resultados', 'Final'], ['Format Cards', 'Final'], ['Final', 'Respond']]) unir(C, de, a, 'main', i ?? 0);
unir(C, 'OpenAI Chat Model', 'Intérprete', 'ai_languageModel');

fs.mkdirSync(salida, { recursive: true });
for (const [k, wf] of Object.entries({ A, B, C })) {
	const limpio = { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: { executionOrder: 'v1' } };
	fs.writeFileSync(path.join(salida, `t42_${k}.json`), JSON.stringify(limpio, null, 1));
	const prod = JSON.stringify(limpio).includes(WORKER_VIVO);
	console.log(`${k}: ${limpio.nodes.length} nodos; apunta al Worker vivo: ${prod}`);
}
fs.writeFileSync(path.join(salida, 'ganchos_nuevos.json'), JSON.stringify(ganchos));
