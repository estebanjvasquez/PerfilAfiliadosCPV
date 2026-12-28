// TASK-0045: publica y retira la versión K como flujos NUEVOS y activos, con webhook propio.
// Nunca toca los flujos activos (Z2OvMPk0zj2MSYwL producción, zbVLoCdR09IA9yQK CIRA Test) ni las copias congeladas de
// TASK-0042 (B y C): comprueba sus versiones antes y después de cada orden.
// El estado (ids y rutas de webhook) vive FUERA del repo, en <dir>/estado.json.
// Uso (N8N_BASE_URL y N8N_API_KEY en el entorno):
//   node publish_t45.mjs crear      <dir> <dir t42> O1,O2,O3   crea y activa las que falten
//   node publish_t45.mjs actualizar <dir> <dir t42> O2         sustituye una variante por su versión armada (misma ruta)
//   node publish_t45.mjs revertir   <dir> <dir t42> [O1,...]   desactiva y borra las variantes (todas si no se indican)
//   node publish_t45.mjs ensayo     <dir> <dir t42> O2         crea y borra una copia inactiva (ensayo de reversión)
//   node publish_t45.mjs estado     <dir> <dir t42>
import fs from 'node:fs';
import path from 'node:path';

const ACTIVOS = ['Z2OvMPk0zj2MSYwL', 'zbVLoCdR09IA9yQK'];
const [cmd, dir, dirT42, cualesTxt] = process.argv.slice(2);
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
const t42 = JSON.parse(fs.readFileSync(path.join(dirT42, 'estado.json'), 'utf8'));
const PROTEGIDOS = [...ACTIVOS, t42.B.id, t42.C.id, 'FIL6y8t0iyuioxoh'];
const armado = (k) => JSON.parse(fs.readFileSync(path.join(dir, `t43_${k}.json`), 'utf8'));
const conRuta = (wf, hook) => ({ ...wf, nodes: wf.nodes.map((n) => {
	if (n.type !== 'n8n-nodes-base.webhook') return n;
	const ruta = n.name === 'Webhook vivo' ? `${hook}-vivo` : hook; // la entrada que transmite cuelga de la misma ruta
	return { ...n, webhookId: ruta, parameters: { ...n.parameters, path: ruta } };
}) });
const huella = async () => Object.fromEntries(await Promise.all(PROTEGIDOS.map(async (id) => { const w = await api('GET', `/workflows/${id}`); return [id, `${w.versionId}|${w.active}`]; })));
const cuales = (cualesTxt || '').split(',').filter(Boolean);

const antes = await huella();
if (cmd === 'crear') {
	const ganchos = JSON.parse(fs.readFileSync(path.join(dir, 'ganchos_nuevos.json'), 'utf8'));
	for (const k of cuales) {
		if (estado[k]) { console.log(`${k}: ya existe (${estado[k].id})`); continue; }
		const creado = await api('POST', '/workflows', conRuta(armado(k), ganchos[k]));
		await api('POST', `/workflows/${creado.id}/activate`);
		const w = await api('GET', `/workflows/${creado.id}`);
		estado[k] = { id: creado.id, hook: ganchos[k], version: w.versionId, active: w.active };
		guardar();
		console.log(`${k}: creado ${creado.id} activo=${w.active} versión=${w.versionId.slice(0, 8)}`);
	}
} else if (cmd === 'actualizar') {
	for (const k of cuales) {
		const e = estado[k];
		if (!e) throw new Error(`no hay variante ${k}`);
		await api('PUT', `/workflows/${e.id}`, conRuta(armado(k), e.hook));
		const w = await api('GET', `/workflows/${e.id}`);
		if (!w.active) await api('POST', `/workflows/${e.id}/activate`);
		const w2 = await api('GET', `/workflows/${e.id}`);
		console.log(`${k}: versión ${e.version.slice(0, 8)} -> ${w2.versionId.slice(0, 8)} activo=${w2.active}`);
		estado[k] = { ...e, version: w2.versionId, active: w2.active };
		guardar();
	}
} else if (cmd === 'revertir') {
	for (const k of cuales.length ? cuales : Object.keys(estado)) {
		const e = estado[k];
		if (!e) continue;
		try { await api('POST', `/workflows/${e.id}/deactivate`); } catch (err) { console.log(`${k}: desactivar: ${err.message}`); }
		await api('DELETE', `/workflows/${e.id}`);
		console.log(`${k}: borrado ${e.id}`);
		delete estado[k];
		guardar();
	}
} else if (cmd === 'ensayo') {
	const k = cuales[0] || 'O2';
	const creado = await api('POST', '/workflows', { ...conRuta(armado(k), `ensayo-${Date.now()}`), name: '[PRUEBA TASK-0045] ensayo de reversión (inactiva)' });
	await api('DELETE', `/workflows/${creado.id}`);
	let sigue = true;
	try { await api('GET', `/workflows/${creado.id}`); } catch { sigue = false; }
	console.log(`ensayo: copia ${creado.id} creada y borrada; sigue existiendo=${sigue}`);
} else if (cmd === 'estado') {
	for (const [k, e] of Object.entries(estado)) { const w = await api('GET', `/workflows/${e.id}`); console.log(`${k}: ${e.id} activo=${w.active} versión=${w.versionId.slice(0, 8)} nodos=${w.nodes.length}`); }
	for (const k of ['B', 'C']) { const w = await api('GET', `/workflows/${t42[k].id}`); console.log(`${k} (TASK-0042, congelada): ${t42[k].id} activo=${w.active} versión=${w.versionId.slice(0, 8)} registrada=${t42[k].version.slice(0, 8)} igual=${w.versionId === t42[k].version}`); }
} else throw new Error('orden: crear | actualizar | revertir | ensayo | estado');
const despues = await huella();
console.log(`flujos activos y copias congeladas sin cambios: ${JSON.stringify(antes) === JSON.stringify(despues)}`);
