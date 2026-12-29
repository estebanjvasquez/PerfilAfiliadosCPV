// TASK-0048 · copias TEMPORALES para medir con el modelo real (autorizadas por el propietario el 29/12/2026). Crea un Worker nuevo con datos
// inventados, una credencial y, por versión, una tabla y un flujo: la referencia y las variantes. No toca CIRA Test, el Worker compartido ni producción.
// Uso: node nube.mjs <crear|actualizar|borrar|ver> <referencia.json> <carpeta fuera del repo> <repo del Worker, por wrangler y esbuild> [--variantes=REF,C,D] [--datos=carpeta con documentos_reserva.json y empresas_reserva.mjs]
// Entorno: N8N_BASE_URL, N8N_API_KEY, CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID. Direcciones e identificadores quedan solo en la carpeta.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const opc = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), [accion, fref, dir, repo] = process.argv.slice(2).filter((a) => !a.startsWith('--')), aqui = path.dirname(fileURLToPath(import.meta.url)), WORKER = 'perfilafiliados-t48-temporal', fe = path.join(dir, 'nube.json');
fs.mkdirSync(dir, { recursive: true }); const E = fs.existsSync(fe) ? JSON.parse(fs.readFileSync(fe)) : {}, guarda = () => fs.writeFileSync(fe, JSON.stringify(E, null, 1));
const api = async (m, p, b) => { const r = await fetch(process.env.N8N_BASE_URL.replace(/\/$/, '') + '/api/v1' + p, { method: m, headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY, 'content-type': 'application/json' }, body: b && JSON.stringify(b) }), t = await r.text(); if (!r.ok) throw new Error(`${m} ${p.split('?')[0]} ${r.status} ${t.slice(0, 300)}`); return t ? JSON.parse(t) : {}; };
const wrangler = (a, input) => execFileSync(process.execPath, [path.join(repo, 'node_modules/wrangler/bin/wrangler.js'), ...a], { cwd: dir, input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
const VARIANTES = (opc.variantes || 'REF,A,B').split(',');
if (accion === 'crear' || accion === 'actualizar') { const nuevo = accion === 'actualizar';
	const ref = JSON.parse(fs.readFileSync(fref)), N = (n) => ref.nodes.find((x) => x.name === n);
	if (!E.url || nuevo) { // 1. Worker
		const { build } = createRequire(path.join(repo, 'package.json'))('esbuild'), docs = JSON.parse(fs.readFileSync(opc.datos ? path.join(opc.datos, 'documentos_reserva.json') : path.join(aqui, '../casos/documentos_sinteticos.json')));
		await build({ entryPoints: [path.join(aqui, 'worker_prueba.mjs')], bundle: true, format: 'esm', platform: 'node', outfile: path.join(dir, 'w.mjs'), logLevel: 'error', alias: { 'conocimiento-web': path.join(repo, 'src/conocimiento-web.ts') }, plugins: [{ name: 'docs', setup(b) { if (opc.datos) b.onLoad({ filter: /worker_prueba\.mjs$/ }, (a) => ({ loader: 'js', resolveDir: aqui, contents: `import { EMPRESAS_RESERVA } from ${JSON.stringify(path.resolve(opc.datos, 'empresas_reserva.mjs').replace(/\\/g, '/'))};\n` + fs.readFileSync(a.path, 'utf8').replace('[...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL]', 'EMPRESAS_RESERVA') })); b.onLoad({ filter: /conocimiento\.mjs$/ }, (a) => ({ loader: 'js', contents: fs.readFileSync(a.path, 'utf8').replace(/import fs from 'node:fs';/, '').replace(/export const SINTETICOS = .*;/, () => `export const SINTETICOS = ${JSON.stringify(docs.documentos)};`) })); } }] });
		fs.writeFileSync(path.join(dir, 'wrangler.toml'), `name = "${WORKER}"\nmain = "w.mjs"\nno_bundle = true\ncompatibility_date = "2026-09-11"\ncompatibility_flags = ["nodejs_compat"]\nworkers_dev = true\npreview_urls = false\n`);
		E.token ??= crypto.randomBytes(32).toString('hex'); guarda();
		const s = wrangler(['deploy']); E.url = (s.match(/https:\/\/\S+\.workers\.dev/) || [])[0]; if (!E.url) throw new Error('sin dirección'); guarda(); wrangler(['secret', 'put', 'TOKEN'], E.token); console.log(nuevo ? 'Worker actualizado' : 'Worker creado');
	}
	if (!E.credencial) { const c = await api('POST', '/credentials', { name: 'T48 temporal (borrar)', type: 'httpBearerAuth', data: { token: E.token } }); E.credencial = { id: c.id, name: c.name }; guarda(); console.log('credencial creada'); }
	E.flujos ??= {};
	for (const v of VARIANTES) { const f = (E.flujos[v] ??= {}); if (f.id && (!nuevo || v === 'REF')) continue;
		if (!f.tabla) { f.tabla = (await api('POST', '/data-tables', { name: 't48_temporal_' + v.toLowerCase(), columns: [{ name: 'sesion', type: 'string' }, { name: 'estado', type: 'string' }, { name: 't', type: 'number' }] })).id; guarda(); }
		f.ruta ??= 't48-' + crypto.randomBytes(12).toString('hex'); f.rutaViva ??= 't48v-' + crypto.randomBytes(12).toString('hex'); guarda();
		const D = { nombre: `CIRA T48 ${v} (temporal, borrar)`, ruta: f.ruta, rutaViva: f.rutaViva, tabla: f.tabla, buscador: E.url, modelo: N('Intérprete').parameters.url, credencialBuscador: E.credencial, credencialModelo: N('Intérprete').credentials.openAiApi }, sal = path.join(dir, v + '.json'); let w;
		if (v !== 'REF') { const fd = path.join(dir, 'destinos.json'); fs.writeFileSync(fd, JSON.stringify(D)); execFileSync(process.execPath, [path.join(aqui, '../construir_t48.mjs'), fref, sal, '--variante=' + v, '--destinos=' + fd]); w = JSON.parse(fs.readFileSync(sal)); }
		else { // La referencia tal cual, con sus destinos cambiados y sin el subflujo de registro compartido.
			w = { name: D.nombre, nodes: structuredClone(ref.nodes), connections: structuredClone(ref.connections), settings: { executionOrder: 'v1' } }; const fuera = ['Build Log', "Call 'CIRA_log'"]; w.nodes = w.nodes.filter((n) => !fuera.includes(n.name)); for (const n of fuera) delete w.connections[n]; for (const c of Object.values(w.connections)) c.main = c.main.map((xs) => (xs || []).filter((x) => !fuera.includes(x.node)));
			for (const n of w.nodes) { n.id = crypto.randomUUID(); const p = n.parameters; if (n.type.endsWith('.webhook')) { p.path = n.webhookId = D.ruta; p.options.allowedOrigins = 'https://pagina.invalid'; } if (n.type.endsWith('.dataTable')) p.dataTableId = { __rl: true, mode: 'id', value: D.tabla }; if (n.type.endsWith('.httpRequest') && n.name !== 'Intérprete') { p.url = E.url + new URL(p.url).pathname; n.credentials = { httpBearerAuth: E.credencial }; } }
			fs.writeFileSync(sal, JSON.stringify(w));
		}
		const t = JSON.stringify(w); for (const x of [ref.id, N('Webhook').parameters.path, N('Leer estado').parameters.dataTableId.value, new URL(N('Call MCP').parameters.url).host, N("Call 'CIRA_log'").parameters.workflowId.value, N('Call MCP').credentials.httpBearerAuth.id]) if (t.includes(x)) throw new Error(v + ': queda un destino compartido');
		if (f.id) { await api('PUT', '/workflows/' + f.id, { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings }); console.log(v, 'actualizado'); continue; }
		f.id = (await api('POST', '/workflows', { name: w.name, nodes: w.nodes, connections: w.connections, settings: w.settings })).id; guarda(); await api('POST', `/workflows/${f.id}/activate`); console.log(v, 'creado y activo');
	}
} else if (accion === 'borrar') {
	const intenta = async (n, f) => { try { await f(); console.log('borrado:', n); return true; } catch (e) { const ya = /404/.test(e.message); console.log(ya ? 'ya no estaba:' : 'NO BORRADO:', n, ya ? '' : e.message.slice(0, 200)); return ya; } };
	for (const [v, f] of Object.entries(E.flujos || {})) { if (f.id && await intenta('flujo ' + v, () => api('DELETE', '/workflows/' + f.id))) delete f.id; if (f.tabla && await intenta('tabla ' + v, () => api('DELETE', '/data-tables/' + f.tabla))) delete f.tabla; guarda(); }
	if (E.credencial && await intenta('credencial', () => api('DELETE', '/credentials/' + E.credencial.id))) { delete E.credencial; guarda(); }
	if (E.url && await intenta('Worker', async () => wrangler(['delete', '--name', WORKER, '--force']))) { delete E.url; delete E.token; guarda(); }
} else console.log(JSON.stringify({ worker: !!E.url, credencial: !!E.credencial, flujos: Object.fromEntries(Object.entries(E.flujos || {}).map(([k, f]) => [k, f.id])) }));
