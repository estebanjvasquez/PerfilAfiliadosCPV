// TASK-0034 ciclo 2: ensayo de reversión de n8n sobre una COPIA inactiva. El flujo activo solo se lee.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';

const base = process.env.N8N_BASE_URL, key = process.env.N8N_API_KEY, LIVE = 'zbVLoCdR09IA9yQK';
const backups = join(process.env.USERPROFILE, '.cpv', 'n8n_backups');
const api = async (method, path, body) => {
	const r = await fetch(`${base}/api/v1${path}`, { method, headers: { 'X-N8N-API-KEY': key, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
	const t = await r.text();
	if (!r.ok) throw new Error(`${method} ${path} -> ${r.status} ${t.slice(0, 200)}`);
	return t ? JSON.parse(t) : null;
};
// Huella funcional: nombre, tipo y parámetros de cada nodo + conexiones; sin ids, posiciones ni rutas de webhook.
const fp = (wf) => {
	const nodes = wf.nodes.map((n) => {
		const p = structuredClone(n.parameters ?? {});
		if (n.type === 'n8n-nodes-base.webhook') { delete p.path; }
		return { name: n.name, type: n.type, typeVersion: n.typeVersion, parameters: p, disabled: !!n.disabled, credentials: Object.keys(n.credentials ?? {}).sort() };
	}).sort((a, b) => a.name.localeCompare(b.name));
	return createHash('sha256').update(JSON.stringify({ nodes, connections: wf.connections })).digest('hex').slice(0, 16);
};
const asCopy = (wf, name, hook) => ({
	name, connections: wf.connections, settings: { executionOrder: wf.settings?.executionOrder ?? 'v1' },
	nodes: wf.nodes.map((n) => n.type === 'n8n-nodes-base.webhook' ? { ...n, id: randomUUID(), webhookId: hook, parameters: { ...n.parameters, path: hook } } : { ...n, id: randomUUID() }),
});

const ts = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const live = await api('GET', `/workflows/${LIVE}`);
writeFileSync(join(backups, `${LIVE}_${ts}_t34-live.json`), JSON.stringify(live, null, 1));
const prevFile = readdirSync(backups).filter((f) => f.includes('pre-fuera-sector')).sort().pop();
const prev = JSON.parse(readFileSync(join(backups, prevFile), 'utf8').replace(/^\uFEFF/, ''));
console.log(`live active=${live.active} versionId=${live.versionId.slice(0, 8)} fp=${fp(live)}`);
console.log(`backup ${prevFile} versionId=${(prev.versionId ?? '').slice(0, 8)} fp=${fp(prev)}`);

const hook = randomUUID();
const copy = await api('POST', '/workflows', asCopy(live, `ZZZ T34 ensayo reversion (copia inactiva) ${ts}`, hook));
let t0 = Date.now();
console.log(`copia creada id=${copy.id} active=${copy.active} fp=${fp(copy)} igual_a_vivo=${fp(copy) === fp(live)}`);
try {
	await api('PUT', `/workflows/${copy.id}`, asCopy(prev, copy.name, hook));
	const rolled = await api('GET', `/workflows/${copy.id}`);
	console.log(`reversion a la version previa: fp=${fp(rolled)} igual_al_respaldo=${fp(rolled) === fp(prev)} active=${rolled.active} ms=${Date.now() - t0}`);
	t0 = Date.now();
	await api('PUT', `/workflows/${copy.id}`, asCopy(live, copy.name, hook));
	const fwd = await api('GET', `/workflows/${copy.id}`);
	console.log(`vuelta a la version viva: fp=${fp(fwd)} igual_al_vivo=${fp(fwd) === fp(live)} ms=${Date.now() - t0}`);
} finally {
	await api('DELETE', `/workflows/${copy.id}`);
	console.log(`copia borrada; vivo sin cambios: ${(await api('GET', `/workflows/${LIVE}`)).versionId === live.versionId}`);
}
