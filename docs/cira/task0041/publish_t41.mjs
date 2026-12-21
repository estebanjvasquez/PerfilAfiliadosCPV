// TASK-0041: publicación de T41 (perfil de prueba y reglas del configurador) en el flujo de CIRA Test (zbVLoCdR09IA9yQK) y su reversión. Nunca toca otro flujo.
// Uso (N8N_BASE_URL y N8N_API_KEY en el entorno; el respaldo y el flujo armado viven FUERA del repo):
//   node publish_t41.mjs ensayo   <respaldo.json> <t41_live.json>   copia INACTIVA: base → T41 → base; el vivo solo se lee
//   node publish_t41.mjs publicar <respaldo.json> <t41_live.json>   exige vivo == respaldo; PUT de T41; verifica
//   node publish_t41.mjs revertir <respaldo.json>                   PUT del respaldo; verifica
import fs from 'node:fs';
import crypto from 'node:crypto';

const LIVE = 'zbVLoCdR09IA9yQK'; // CIRA Test (staging). Producción es Z2OvMPk0zj2MSYwL: fuera de alcance.
const [cmd, backupPath, armadoPath] = process.argv.slice(2);
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const api = async (method, path, body) => {
	const r = await fetch(`${base}/api/v1${path}`, { method, headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
	const t = await r.text();
	if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${t.slice(0, 300)}`);
	return t ? JSON.parse(t) : null;
};
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8').replace(/^﻿/, ''));
// Huella funcional: nombre, tipo, versión, parámetros, desactivado y credenciales de cada nodo + conexiones.
const fp = (wf, { sinRuta = false } = {}) => {
	const nodes = wf.nodes.map((n) => {
		const p = structuredClone(n.parameters ?? {});
		if (sinRuta && n.type === 'n8n-nodes-base.webhook') delete p.path;
		return { name: n.name, type: n.type, typeVersion: n.typeVersion, parameters: p, disabled: !!n.disabled, credentials: Object.keys(n.credentials ?? {}).sort() };
	}).sort((a, b) => a.name.localeCompare(b.name));
	return crypto.createHash('sha256').update(JSON.stringify({ nodes, connections: wf.connections })).digest('hex').slice(0, 16);
};
// La API pública rechaza claves que no conoce (p. ej. binaryMode, availableInMCP): solo se envían las suyas.
const SETTINGS = ['executionOrder', 'saveManualExecutions', 'callerPolicy', 'errorWorkflow', 'timezone', 'saveExecutionProgress', 'saveDataErrorExecution', 'saveDataSuccessExecution', 'executionTimeout'];
const bodyOf = (wf, name = wf.name) => ({ name, nodes: wf.nodes, connections: wf.connections, settings: Object.fromEntries(Object.entries(wf.settings ?? {}).filter(([k]) => SETTINGS.includes(k))) });
const asCopy = (wf, name, hook) => ({ ...bodyOf(wf, name), nodes: wf.nodes.map((n) => n.type === 'n8n-nodes-base.webhook' ? { ...n, id: crypto.randomUUID(), webhookId: hook, parameters: { ...n.parameters, path: hook } } : { ...n, id: crypto.randomUUID() }) });

const bk = read(backupPath);
const bkWf = bk.activeVersion?.nodes ? { ...bk, nodes: bk.activeVersion.nodes, connections: bk.activeVersion.connections } : bk;
const live = await api('GET', `/workflows/${LIVE}`);
console.log(`vivo ${LIVE}: active=${live.active} version=${live.versionId.slice(0, 8)} fp=${fp(live)} | respaldo version=${String(bk.versionId).slice(0, 8)} fp=${fp(bkWf)}`);

if (cmd === 'ensayo') {
	const armado = read(armadoPath);
	const hook = crypto.randomUUID();
	const copy = await api('POST', '/workflows', asCopy(bkWf, `[PRUEBA TASK-0041] ensayo de publicación (copia inactiva)`, hook));
	try {
		console.log(`copia ${copy.id} active=${copy.active} igual_al_respaldo=${fp(copy, { sinRuta: true }) === fp(bkWf, { sinRuta: true })}`);
		await api('PUT', `/workflows/${copy.id}`, asCopy(armado, copy.name, hook));
		const a = await api('GET', `/workflows/${copy.id}`);
		console.log(`PUT T41: igual_a_T41=${fp(a, { sinRuta: true }) === fp(armado, { sinRuta: true })} settings=${JSON.stringify(a.settings)}`);
		await api('PUT', `/workflows/${copy.id}`, asCopy(bkWf, copy.name, hook));
		const b = await api('GET', `/workflows/${copy.id}`);
		console.log(`PUT respaldo (reversión): igual_al_respaldo=${fp(b, { sinRuta: true }) === fp(bkWf, { sinRuta: true })}`);
	} finally {
		await api('DELETE', `/workflows/${copy.id}`);
		const after = await api('GET', `/workflows/${LIVE}`);
		console.log(`copia borrada; vivo sin cambios=${after.versionId === live.versionId}`);
	}
} else if (cmd === 'publicar') {
	if (live.versionId !== bk.versionId) throw new Error(`el vivo (${live.versionId}) no es la versión del respaldo (${bk.versionId}): no se publica`);
	const armado = read(armadoPath);
	if (armado.nodes.find((n) => n.name === 'Webhook1').parameters.path !== live.nodes.find((n) => n.name === 'Webhook1').parameters.path) throw new Error('la ruta del webhook no coincide');
	if (armado.nodes.some((n) => n.disabled)) throw new Error('el flujo armado tiene nodos desactivados (¿es una copia?)');
	await api('PUT', `/workflows/${LIVE}`, bodyOf(armado, live.name));
	const after = await api('GET', `/workflows/${LIVE}`);
	console.log(`publicado: version ${live.versionId.slice(0, 8)} -> ${after.versionId.slice(0, 8)} active=${after.active} activeVersion=${String(after.activeVersionId ?? '').slice(0, 8)} igual_a_T41=${fp(after) === fp(armado)}`);
} else if (cmd === 'revertir') {
	await api('PUT', `/workflows/${LIVE}`, bodyOf(bkWf, live.name));
	const after = await api('GET', `/workflows/${LIVE}`);
	console.log(`revertido: version ${live.versionId.slice(0, 8)} -> ${after.versionId.slice(0, 8)} active=${after.active} igual_al_respaldo=${fp(after) === fp(bkWf)}`);
} else {
	throw new Error('orden desconocida: ensayo | publicar | revertir');
}
