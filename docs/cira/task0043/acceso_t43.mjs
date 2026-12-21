// TASK-0043: páginas locales de prueba (fuera del repo) para conversar con el candidato optimizado y con la copia del chat
// actual, a partir de la página de CIRA Test de staging (public/cira-test/index.html). Solo cambia la URL del webhook y
// el rótulo, y desactiva los votos. Las rutas salen de los estado.json (fuera del repo).
// Uso: node acceso_t43.mjs <public/cira-test/index.html> <estado t42.json> <estado t43.json> <dir salida> <variante candidata>
import fs from 'node:fs';
import path from 'node:path';

const [pagina, rutaT42, rutaT43, salida, candidata] = process.argv.slice(2);
const html = fs.readFileSync(pagina, 'utf8');
const estado = { ...JSON.parse(fs.readFileSync(rutaT42, 'utf8')), ...JSON.parse(fs.readFileSync(rutaT43, 'utf8')) };
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
fs.mkdirSync(salida, { recursive: true });
for (const [k, rotulo, archivo] of [[candidata, 'candidato optimizado', 'cira_t43_candidato.html'], ['B', 'copia aislada del chat actual (referencia)', 'cira_t43_actual.html']]) {
	let h = html.replace(/var WEBHOOK_URL = "[^"]+";/, `var WEBHOOK_URL = "${base}/webhook/${estado[k].hook}";`);
	if (h === html) throw new Error('no encontré WEBHOOK_URL en la página');
	h = h.replace(/var VOTE_URL = [^;]+;/, 'var VOTE_URL = null; // TASK-0043: copia aislada, sin votos');
	h = h.replace(/(🧪 <strong>)[^<]*(<\/strong>)/, `$1[PRUEBA TASK-0043] ${rotulo}$2`);
	h = h.replace('<title>', '<title>[T43] ');
	fs.writeFileSync(path.join(salida, archivo), h);
	console.log(`${k}: ${path.join(salida, archivo)}`);
}
