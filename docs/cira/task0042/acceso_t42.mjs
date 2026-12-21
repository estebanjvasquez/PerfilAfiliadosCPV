// TASK-0042: genera páginas locales de prueba (fuera del repo) para conversar con las copias aisladas B y C, a partir de
// la página de CIRA Test de staging (public/cira-test/index.html). Solo cambia la URL del webhook, el rótulo, y desactiva
// los votos y el modo DEBUG. Las rutas de webhook salen de <dir>/estado.json (fuera del repo).
// Uso: node acceso_t42.mjs <public/cira-test/index.html> <dir estado> <dir salida>
import fs from 'node:fs';
import path from 'node:path';

const [pagina, dir, salida] = process.argv.slice(2);
const html = fs.readFileSync(pagina, 'utf8');
const estado = JSON.parse(fs.readFileSync(path.join(dir, 'estado.json'), 'utf8'));
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
fs.mkdirSync(salida, { recursive: true });
for (const [k, rotulo] of [['C', 'C · candidato con análisis de intención'], ['B', 'B · copia aislada del chat actual']]) {
	let h = html.replace(/var WEBHOOK_URL = "[^"]+";/, `var WEBHOOK_URL = "${base}/webhook/${estado[k].hook}";`);
	if (h === html) throw new Error('no encontré WEBHOOK_URL en la página');
	h = h.replace(/var VOTE_URL = [^;]+;/, 'var VOTE_URL = null; // TASK-0042: copia aislada, sin votos');
	h = h.replace(/(🧪 <strong>)[^<]*(<\/strong>)/, `$1[PRUEBA TASK-0042] ${rotulo}$2`);
	h = h.replace('<title>', '<title>[T42 ' + k + '] ');
	fs.writeFileSync(path.join(salida, `cira_t42_${k}.html`), h);
	console.log(`${k}: ${path.join(salida, `cira_t42_${k}.html`)}`);
}
