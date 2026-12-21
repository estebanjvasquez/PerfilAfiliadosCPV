// TASK-0042: publica las copias aisladas A, B y C en n8n como flujos NUEVOS y activos (con webhook propio), y las
// retira. Nunca toca los flujos activos: Z2OvMPk0zj2MSYwL (producción) ni zbVLoCdR09IA9yQK (CIRA Test).
// El estado (ids y rutas de webhook) vive FUERA del repo, en <dir>/estado.json.
// Uso (N8N_BASE_URL y N8N_API_KEY en el entorno):
//   node publish_t42.mjs crear      <dir>          crea y activa A, B y C (las que falten)
//   node publish_t42.mjs actualizar <dir> <A|B|C>  sustituye una copia por su versión armada, conservando la ruta
//   node publish_t42.mjs revertir   <dir>          desactiva y borra las copias; verifica que los activos no cambiaron
//   node publish_t42.mjs ensayo     <dir>          crea y borra una copia inactiva de C (ensayo de reversión)
//   node publish_t42.mjs estado     <dir>
import fs from 'node:fs';
import path from 'node:path';

const ACTIVOS = ['Z2OvMPk0zj2MSYwL', 'zbVLoCdR09IA9yQK'];
const [cmd, dir, cual] = process.argv.slice(2);
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const api = async (method, p, body) => {
	const r = await fetch(`${base}/api/v1${p}`, { method, headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
	const t = await r.text();
	if (!r.ok) throw new Error(`${method} ${p} -> ${r.status} ${t.slice(0, 300)}`);
	return t ? JSON.parse(t) : null;
};
const rutaEstado = path.join(dir, 'estado.json');
const estado = fs.existsSync(rutaEstado) ? JSON.parse(fs.readFileSync(rutaEstado, 'utf8')) : {};
const guardar = () => fs.writeFileSync(rutaEstado, JSON.stringify(estado, null, 1));
const armado = (k) => JSON.parse(fs.readFileSync(path.join(dir, `t42_${k}.json`), 'utf8'));
const conRuta = (wf, hook) => ({ ...wf, nodes: wf.nodes.map((n) => (n.type === 'n8n-nodes-base.webhook' ? { ...n, webhookId: hook, parameters: { ...n.parameters, path: hook } } : n)) });
const huellaActivos = async () => Object.fromEntries(await Promise.all(ACTIVOS.map(async (id) => { const w = await api('GET', `/workflows/${id}`); return [id, `${w.versionId}|${w.active}`]; })));

const antes = await huellaActivos();
if (cmd === 'crear') {
	const ganchos = JSON.parse(fs.readFileSync(path.join(dir, 'ganchos_nuevos.json'), 'utf8'));
	for (const k of ['A', 'B', 'C']) {
		if (estado[k]) { console.log(`${k}: ya existe (${estado[k].id})`); continue; }
		const wf = conRuta(armado(k), ganchos[k]);
		const creado = await api('POST', '/workflows', wf);
		await api('POST', `/workflows/${creado.id}/activate`);
		const w = await api('GET', `/workflows/${creado.id}`);
		estado[k] = { id: creado.id, hook: ganchos[k], version: w.versionId, active: w.active };
		guardar();
		console.log(`${k}: creado ${creado.id} activo=${w.active} versión=${w.versionId.slice(0, 8)}`);
	}
} else if (cmd === 'actualizar') {
	const e = estado[cual];
	if (!e) throw new Error(`no hay copia ${cual}`);
	await api('PUT', `/workflows/${e.id}`, conRuta(armado(cual), e.hook));
	const w = await api('GET', `/workflows/${e.id}`);
	if (!w.active) await api('POST', `/workflows/${e.id}/activate`);
	const w2 = await api('GET', `/workflows/${e.id}`);
	console.log(`${cual}: versión ${e.version.slice(0, 8)} -> ${w2.versionId.slice(0, 8)} activo=${w2.active}`);
	estado[cual] = { ...e, version: w2.versionId, active: w2.active };
	guardar();
} else if (cmd === 'revertir') {
	for (const k of ['A', 'B', 'C']) {
		const e = estado[k];
		if (!e) continue;
		try { await api('POST', `/workflows/${e.id}/deactivate`); } catch (err) { console.log(`${k}: desactivar: ${err.message}`); }
		await api('DELETE', `/workflows/${e.id}`);
		console.log(`${k}: borrado ${e.id}`);
		delete estado[k];
		guardar();
	}
} else if (cmd === 'ensayo') {
	// Ensayo de reversión sin tocar las copias en uso: crea una copia INACTIVA de C, la borra y verifica que no queda.
	const wf = conRuta(armado('C'), `ensayo-${Date.now()}`);
	const creado = await api('POST', '/workflows', { ...wf, name: '[PRUEBA TASK-0042] ensayo de reversión (inactiva)' });
	await api('DELETE', `/workflows/${creado.id}`);
	let sigue = true;
	try { await api('GET', `/workflows/${creado.id}`); } catch { sigue = false; }
	console.log(`ensayo: copia ${creado.id} creada y borrada; sigue existiendo=${sigue}`);
} else if (cmd === 'estado') {
	for (const k of ['A', 'B', 'C']) if (estado[k]) { const w = await api('GET', `/workflows/${estado[k].id}`); console.log(`${k}: ${estado[k].id} activo=${w.active} versión=${w.versionId.slice(0, 8)} nodos=${w.nodes.length}`); }
} else throw new Error('orden: crear | actualizar | revertir | estado');
const despues = await huellaActivos();
console.log(`flujos activos sin cambios: ${JSON.stringify(antes) === JSON.stringify(despues)}`);
