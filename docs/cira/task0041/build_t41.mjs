// TASK-0041: arma la variante de CIRA Test conectada al configurador del buscador.
// Parte del respaldo del flujo de CIRA Test (zbVLoCdR09IA9yQK), que vive FUERA del repo (contiene el prompt completo y
// el nodo «Admin Password»). La salida también contiene el flujo completo: se escribe FUERA del repo.
//
// Uso: node build_t41.mjs <respaldo.json> <V0|T41> <copy|live> <salida.json>
//   V0    línea base sin cambios (la versión publicada de TASK-0040)
//   T41   «Call MCP Empresas» manda perfil "test" (el Worker aplica fuentes, pesos, mapa y vocabulario aprobados);
//         un nodo nuevo lee las reglas aprobadas (GET /cira-config/reglas, mismo token MCP) antes del prompt, y
//         «Build System Prompt» las agrega AL FINAL (no rompe el prefijo en caché del modelo). Si la lectura falla, el
//         flujo sigue igual que antes (sin reglas del administrador).
//   copy  copia aislada: otro nombre y webhook, `Log Search` y `Call 'CIRA_log'` desactivados, ids de nodo nuevos.
//   live  mismo flujo (ids, webhook y registro intactos), listo para PUT en zbVLoCdR09IA9yQK
import fs from 'node:fs';
import crypto from 'node:crypto';

const [src, variant, mode, out] = process.argv.slice(2);
if (!['V0', 'T41'].includes(variant) || !['copy', 'live'].includes(mode)) throw new Error('uso: <respaldo> <V0|T41> <copy|live> <salida>');
const raw = JSON.parse(fs.readFileSync(src, 'utf8').replace(/^﻿/, ''));
const w = raw.activeVersion?.nodes ? { ...raw, nodes: raw.activeVersion.nodes, connections: raw.activeVersion.connections } : raw;
const node = (name) => {
	const n = w.nodes.find((x) => x.name === name);
	if (!n) throw new Error('falta el nodo ' + name);
	return n;
};
function replaceOnce(code, from, to, label) {
	const i = code.indexOf(from);
	if (i < 0) throw new Error('ancla no encontrada: ' + label);
	if (code.indexOf(from, i + from.length) >= 0) throw new Error('ancla repetida: ' + label);
	return code.slice(0, i) + to + code.slice(i + from.length);
}

const REGLAS = 'CIRA Config Reglas';

function patchPrompt(code) {
	code = replaceOnce(code, 'const validRows = [];', `// TASK-0041: reglas aprobadas por el administrador en el configurador del buscador (perfil de prueba).
let reglasAdmin = '';
try {
  const r = $('${REGLAS}').first().json;
  if (r && typeof r.texto === 'string') reglasAdmin = r.texto.trim().slice(0, 4000);
} catch (e) {}
const adminSection = reglasAdmin
  ? '\\n== REGLAS DEL ADMINISTRADOR ==\\nAjustes aprobados en el configurador del buscador. Aplicalos salvo que contradigan el tono, el formato JSON o las reglas fijas de arriba.\\n' + reglasAdmin + '\\n'
  : '';
const validRows = [];`, 'reglas admin');
	code = replaceOnce(code, 'systemPrompt: basePrompt + learningsSection,', 'systemPrompt: basePrompt + learningsSection + adminSection,', 'systemPrompt');
	code = replaceOnce(code, "+T39-voz'", "+T39-voz+T41-config'", 'promptVersion');
	return code;
}

let name = raw.name;
let hookPath = node('Webhook1').parameters.path;
if (variant === 'T41') {
	const call = node('Call MCP Empresas');
	call.parameters.jsonBody = replaceOnce(call.parameters.jsonBody, 'Object.assign({}, $json.params, { grupos: true })',
		'Object.assign({}, $json.params, { grupos: true, perfil: "test" })', 'perfil test');
	const url = String(call.parameters.url);
	if (!/\/mcp$/.test(url)) throw new Error('la URL de Call MCP Empresas no termina en /mcp');
	const pre = node('Pre-Procesing3');
	const bsp = node('Build System Prompt');
	w.nodes.push({
		parameters: {
			url: url.replace(/\/mcp$/, '/cira-config/reglas'),
			authentication: 'genericCredentialType',
			genericAuthType: 'httpBearerAuth',
			options: { timeout: 3000, response: { response: { responseFormat: 'json' } } },
		},
		id: crypto.randomUUID(),
		name: REGLAS,
		type: 'n8n-nodes-base.httpRequest',
		typeVersion: call.typeVersion,
		position: [Math.round((pre.position[0] + bsp.position[0]) / 2), pre.position[1] + 180],
		credentials: structuredClone(call.credentials),
		onError: 'continueRegularOutput',
		alwaysOutputData: true,
	});
	w.connections['Pre-Procesing3'] = { main: [[{ node: REGLAS, type: 'main', index: 0 }]] };
	w.connections[REGLAS] = { main: [[{ node: 'Build System Prompt', type: 'main', index: 0 }]] };
	bsp.parameters.jsCode = patchPrompt(bsp.parameters.jsCode);
	const log = node('Build Search Log');
	log.parameters.jsCode = log.parameters.jsCode.replace(/const FLOW_REVISION = '([^']*)';/, (m, v) => {
		if (v.includes('T41')) throw new Error('ya tiene T41');
		return `const FLOW_REVISION = '${v} + T41-config';`;
	});
	if (!log.parameters.jsCode.includes('T41-config')) throw new Error('FLOW_REVISION no encontrado');
	for (const n of [bsp, log]) new Function('$', '$input', '$json', '$execution', 'return (async () => {' + n.parameters.jsCode + '\n})');
}
if (mode === 'copy') {
	const hook = node('Webhook1');
	hook.parameters.path = crypto.randomUUID();
	hook.webhookId = crypto.randomUUID();
	hookPath = hook.parameters.path;
	node('Log Search').disabled = true;
	node("Call 'CIRA_log'").disabled = true;
	for (const x of w.nodes) if (x.id) x.id = crypto.randomUUID();
	name = `[PRUEBA TASK-0041] CIRA ${variant}`;
}
const settings = mode === 'live' ? (raw.settings ?? { executionOrder: 'v1' }) : { executionOrder: 'v1' };
const body = { name, nodes: w.nodes, connections: w.connections, settings };
fs.writeFileSync(out, JSON.stringify(body));
fs.writeFileSync(out + '.webhook_path.txt', hookPath);
console.log('ok', variant, mode, name, 'nodos', w.nodes.length);
