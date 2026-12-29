// TASK-0047 · publica en CIRA Test (staging) el flujo armado por build_promo.mjs, y su reversión. Producción nunca se toca.
// Uso (N8N_BASE_URL y N8N_API_KEY en el entorno; respaldo y flujo armado viven FUERA del repo):
//   node publish_promo.mjs copia     <respaldo.json> <promo.json> <copia.json>  copia ACTIVA con ruta propia y sin escribir en CIRA_log
//   node publish_promo.mjs borrar    <respaldo.json> <promo.json> <copia.json>  borra esa copia
//   node publish_promo.mjs publicar  <respaldo.json> <promo.json>               exige vivo == respaldo; PUT; verifica
//   node publish_promo.mjs revertir  <respaldo.json> <promo.json>               vuelve al respaldo; verifica
import fs from 'node:fs';
import crypto from 'node:crypto';
const LIVE = 'zbVLoCdR09IA9yQK', PROD = 'Z2OvMPk0zj2MSYwL';
const [cmd, bkP, prP, coP] = process.argv.slice(2);
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const api = async (method, p, body) => {
	const r = await fetch(`${base}/api/v1${p}`, { method, headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
	const t = await r.text();
	if (!r.ok) throw new Error(`${method} ${p} -> ${r.status} ${t.slice(0, 300)}`);
	return t ? JSON.parse(t) : null;
};
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const orden = (o) => (Array.isArray(o) ? o.map(orden) : o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map((k) => [k, orden(o[k])])) : o);
const huella = (w) => crypto.createHash('sha256').update(JSON.stringify(orden({ n: w.nodes.map((n) => ({ a: n.name, t: n.type, v: n.typeVersion, p: n.parameters, d: !!n.disabled, c: Object.keys(n.credentials ?? {}).sort() })).sort((a, b) => (a.a < b.a ? -1 : 1)), c: w.connections }))).digest('hex').slice(0, 16);
// La API pública rechaza ajustes que no conoce (binaryMode, availableInMCP).
const SETTINGS = ['executionOrder', 'saveManualExecutions', 'callerPolicy', 'errorWorkflow', 'timezone', 'saveExecutionProgress', 'saveDataErrorExecution', 'saveDataSuccessExecution', 'executionTimeout'];
const cuerpo = (w, name) => ({ name, nodes: w.nodes, connections: w.connections, settings: Object.fromEntries(Object.entries(w.settings ?? {}).filter(([k]) => SETTINGS.includes(k))) });
const bk = read(bkP), pr = read(prP);
const [vivo, prod] = await Promise.all([api('GET', `/workflows/${LIVE}`), api('GET', `/workflows/${PROD}`)]);
const ruta = (w) => w.nodes.find((n) => n.type === 'n8n-nodes-base.webhook').parameters.path;
if (cmd === 'copia') {
	const hook = crypto.randomUUID(), w = structuredClone(pr);
	const h = w.nodes.find((n) => n.type === 'n8n-nodes-base.webhook'); h.webhookId = hook; h.parameters.path = hook;
	w.nodes = w.nodes.filter((n) => n.name !== "Call 'CIRA_log'"); delete w.connections['Build Log'];
	const c = await api('POST', '/workflows', cuerpo(w, '[PRUEBA TASK-0047] candidata a CIRA Test'));
	await api('POST', `/workflows/${c.id}/activate`);
	fs.writeFileSync(coP, JSON.stringify({ id: c.id, hook }));
	console.log(`copia ${c.id} activa`);
} else if (cmd === 'borrar') {
	const c = read(coP);
	if ([LIVE, PROD].includes(c.id)) throw new Error('no');
	await api('POST', `/workflows/${c.id}/deactivate`).catch(() => {});
	await api('DELETE', `/workflows/${c.id}`); fs.rmSync(coP); console.log(`copia ${c.id} borrada`);
} else if (cmd === 'publicar' || cmd === 'revertir') {
	const w = cmd === 'publicar' ? pr : bk;
	if (cmd === 'publicar' && vivo.versionId !== bk.versionId) throw new Error('CIRA Test cambió desde el respaldo: no se publica');
	if (ruta(w) !== ruta(vivo)) throw new Error('la ruta del webhook no coincide');
	await api('PUT', `/workflows/${LIVE}`, cuerpo(w, vivo.name));
	let d = await api('GET', `/workflows/${LIVE}`);
	if (!d.active) { await api('POST', `/workflows/${LIVE}/activate`); d = await api('GET', `/workflows/${LIVE}`); }
	console.log(`${cmd}: ${vivo.versionId.slice(0, 8)} -> ${d.versionId.slice(0, 8)} activo=${d.active} versión activa=${String(d.activeVersionId).slice(0, 8)} igual a lo esperado=${huella(d) === huella(w)}`);
} else throw new Error('orden: copia | borrar | publicar | revertir');
const p2 = await api('GET', `/workflows/${PROD}`);
console.log(`producción sin cambios: ${p2.versionId === prod.versionId && p2.active === prod.active}`);
if (['copia', 'borrar'].includes(cmd)) console.log(`CIRA Test sin cambios: ${(await api('GET', `/workflows/${LIVE}`)).versionId === vivo.versionId}`);
