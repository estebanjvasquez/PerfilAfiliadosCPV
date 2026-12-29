// TASK-0048 · Worker TEMPORAL para medir con el directorio de staging en SOLO LECTURA (autorizado por el propietario el 29/12/2026). Lleva dentro el
// código que usa K2 (/ref/…) y el nuevo (/nuevo/…), con la misma base, región y token de pruebas. Solo deja pasar buscar y ver una empresa, y leer las
// reglas: registros, votos y consultas se contestan aquí mismo sin tocar la base. Lo publica y lo borra `nube.mjs --real`.
import ref from 'worker-ref'; import nuevo from 'worker-nuevo';
const VERSION = { ref, nuevo };
export default { async fetch(q, env, ctx) {
	const u = new URL(q.url), [, v, ...resto] = u.pathname.split('/'), ruta = '/' + resto.join('/'), w = VERSION[v];
	if (!w || !env.TOKEN || q.headers.get('authorization') !== 'Bearer ' + env.TOKEN) return new Response('no', { status: 401 });
	if (ruta === '/search-log' || ruta === '/cira-conocimiento/consulta') { const b = await q.json(); return Response.json({ ok: true, id: b.id ?? 1 }); }
	if (ruta === '/cira-conocimiento/buscar') return Response.json({ estado: 'ok', fragmentos: [], indice: [] });
	const cuerpo = q.method === 'POST' ? await q.text() : undefined;
	if (ruta === '/mcp') { const c = JSON.parse(cuerpo); if (c.method !== 'tools/call' || !['search_empresas', 'get_empresa'].includes(c.params?.name)) return new Response('no', { status: 403 }); } else if (ruta !== '/cira-config/reglas' || q.method !== 'GET') return new Response('no', { status: 404 });
	return w.fetch(new Request(new URL(ruta + u.search, u.origin), { method: q.method, headers: q.headers, body: cuerpo }), { ...env, MCP_TOKEN: env.TOKEN }, ctx);
} };
