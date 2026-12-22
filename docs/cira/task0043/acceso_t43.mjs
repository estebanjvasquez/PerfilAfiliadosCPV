// TASK-0043: páginas de prueba (fuera del repo) para conversar con el candidato optimizado y con la copia del chat actual,
// a partir de la página de CIRA Test de staging (public/cira-test/index.html). Cambia la URL del webhook y el rótulo,
// desactiva los votos y el modo de depuración (que consulta el Worker de producción) y apunta la imagen del bot a staging,
// para que la página funcione también servida desde otro sitio. Las rutas salen de los estado.json (fuera del repo).
// Uso:
//   node acceso_t43.mjs <public/cira-test/index.html> <estado t42.json> <estado t43.json> <dir salida> <variante candidata>
//   node acceso_t43.mjs ... <variante candidata> --neutro <dir clave>
//     Con --neutro, para la revisión a ciegas: rótulos «Versión 1» y «Versión 2» sorteados, archivos version-1.html,
//     version-2.html e index.html, y la correspondencia en <dir clave>/clave_versiones_en_linea.json (no va al paquete).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const iN = args.indexOf('--neutro');
const dirClave = iN >= 0 ? args.splice(iN, 2)[1] : null;
const [pagina, rutaT42, rutaT43, salida, candidata] = args;
const html = fs.readFileSync(pagina, 'utf8');
const estado = { ...JSON.parse(fs.readFileSync(rutaT42, 'utf8')), ...JSON.parse(fs.readFileSync(rutaT43, 'utf8')) };
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const STAGING = 'https://pruebas.camarapetrolera.app';
fs.mkdirSync(salida, { recursive: true });

let paginas;
if (dirClave) {
	const orden = crypto.randomInt(2) === 0 ? [candidata, 'B'] : ['B', candidata];
	paginas = orden.map((k, i) => [k, `Versión ${i + 1}`, `version-${i + 1}.html`]);
	fs.mkdirSync(dirClave, { recursive: true });
	const txt = JSON.stringify({ nota: 'Correspondencia de las páginas en línea de TASK-0043. No abrir antes de terminar la revisión a ciegas.', versiones: Object.fromEntries(paginas.map(([k, r]) => [r, k === 'B' ? 'chat actual (B)' : `candidato (${k})`])) }, null, 1) + '\n';
	fs.writeFileSync(path.join(dirClave, 'clave_versiones_en_linea.json'), txt);
	console.log('huella clave versiones:', crypto.createHash('sha256').update(txt).digest('hex'));
} else {
	paginas = [[candidata, 'candidato optimizado', 'cira_t43_candidato.html'], ['B', 'copia aislada del chat actual (referencia)', 'cira_t43_actual.html']];
}

for (const [k, rotulo, archivo] of paginas) {
	let h = html.replace(/var WEBHOOK_URL = "[^"]+";/, `var WEBHOOK_URL = "${base}/webhook/${estado[k].hook}";`);
	if (h === html) throw new Error('no encontré WEBHOOK_URL en la página');
	h = h.replace(/var VOTE_URL = [^;]+;/, 'var VOTE_URL = null; // TASK-0043: copia aislada, sin votos');
	h = h.replace(/var DEBUG_URL = "[^"]+";/, 'var DEBUG_URL = "about:blank"; // TASK-0043: sin depuración');
	h = h.replaceAll('src="/images/', `src="${STAGING}/images/`);
	h = h.replace(/(🧪 <strong>)[^<]*(<\/strong>)/, `$1[PRUEBA TASK-0043] ${rotulo}$2`);
	h = h.replace('<title>', dirClave ? `<title>[T43 · ${rotulo}] ` : '<title>[T43] ');
	if (dirClave) h = h.replace('<head>', '<head><meta name="robots" content="noindex, nofollow">');
	fs.writeFileSync(path.join(salida, archivo), h);
	console.log(`${dirClave ? rotulo : k}: ${path.join(salida, archivo)}`);
}

if (dirClave) {
	fs.writeFileSync(path.join(salida, 'index.html'), `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>CIRA · prueba TASK-0043</title>
<style>body{margin:0;font:16px/1.55 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;background:#1a1a2e;color:#fff;display:grid;place-items:center;min-height:100vh}main{max-width:560px;padding:24px}h1{font-size:28px;margin:0 0 12px}p{color:#ddd}a{display:block;margin:14px 0;padding:16px 20px;border-radius:12px;background:#faa819;color:#1a1a2e;font-weight:700;text-decoration:none;font-size:18px}</style></head>
<body><main><h1>CIRA · prueba en staging aislado</h1><p>Dos versiones de CIRA con el mismo directorio de staging. Conversa con cada una como lo harías normalmente. Te recomendamos hacer primero la revisión a ciegas y después usar estas versiones.</p>
${paginas.map(([, r, a]) => `<a href="${a}">${r}</a>`).join('\n')}
<p style="font-size:13px">Entorno de prueba: los datos son de staging y estas versiones no afectan al chat real.</p></main></body></html>\n`);
	console.log(`índice: ${path.join(salida, 'index.html')}`);
}
