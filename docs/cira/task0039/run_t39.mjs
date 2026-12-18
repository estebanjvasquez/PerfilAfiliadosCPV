// TASK-0039: envía las mismas consultas a las copias aisladas de V0 y T39 (cada variante en serie, las dos a la vez,
// para que compartan las condiciones de red, Worker y modelo). Una sesión nueva por consulta y variante.
// Guarda la respuesta completa (HTML) para revisar el tono: la salida va FUERA del repo.
// Uso: N8N_BASE_URL=... node run_t39.mjs <entradas.json> <salida.json> V0=<ruta_webhook> T39=<ruta_webhook>
import fs from 'node:fs';

const [inPath, outPath, ...pairs] = process.argv.slice(2);
const { corpus, extra = [] } = JSON.parse(fs.readFileSync(inPath, 'utf8'));
const jobs = [...corpus, ...extra];
const base = process.env.N8N_BASE_URL.replace(/\/$/, '') + '/webhook/';
const variants = pairs.map((p) => p.split('='));

async function runVariant([variant, hookPath]) {
	const out = [];
	for (const j of jobs) {
		const sessionId = `t39-${variant}-${j.id}-${Date.now()}`;
		const t0 = Date.now();
		let status = 0, type = null, output = '', err = null;
		try {
			const r = await fetch(base + hookPath, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatInput: j.input, sessionId }) });
			status = r.status;
			const raw = await r.json().catch(() => ({}));
			const body = Array.isArray(raw) ? (raw[0] ?? {}) : raw; // la rama sin resultados responde con un arreglo
			type = body.type ?? null;
			output = String(body.output ?? '');
		} catch (e) {
			err = String(e.message ?? e);
		}
		out.push({ ...j, variant, sessionId, client_ms: Date.now() - t0, status, type, output, error: err, at: new Date(t0).toISOString() });
		process.stderr.write(`${variant} ${j.id} ${status} ${Date.now() - t0}ms ${type}\n`);
	}
	return out;
}
const all = (await Promise.all(variants.map(runVariant))).flat();
fs.writeFileSync(outPath, JSON.stringify(all, null, 1));
console.log('consultas', jobs.length, 'variantes', variants.map((v) => v[0]).join(','), 'respuestas', all.length);
