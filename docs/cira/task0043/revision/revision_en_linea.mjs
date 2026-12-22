// TASK-0043: versión en línea (artifact de claude.ai) del paquete de revisión a ciegas, sin volver a sortear los lados.
// Toma el revision_ciega.html ya generado (misma clave y misma huella) y cambia solo el guardado:
//   - cada revisor guarda sus puntuaciones en la base del artifact (revisiones/<id de su cuenta>), mientras puntúa;
//     la página no muestra las de otros, y el dueño las lee para consolidar;
//   - copia local en el navegador como respaldo, y botón para copiar las respuestas en JSON;
//   - sin alert ni descargas, que el marco del artifact no permite.
// Uso: node revision_en_linea.mjs <revision_ciega.html> <salida.html>
// Declaración del artifact: {db:{rules:[{path:"revisiones",read:"admin",write:"self"},
//                                      {path:"revisiones/{self}",read:"view",write:"interact"}]}, user:{}}
import fs from 'node:fs';

const [entrada, salida] = process.argv.slice(2);
let h = fs.readFileSync(entrada, 'utf8');
const reemplazar = (de, a) => { if (!h.includes(de)) throw new Error(`no encontré: ${de.slice(0, 60)}`); h = h.replace(de, a); };

reemplazar('<meta charset="UTF-8">', '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">');
reemplazar('<title>CIRA · revisión a ciegas</title>', '<title>CIRA · revisión a ciegas</title><meta name="claude:search" content="Revisión humana a ciegas de un asistente de búsqueda de empresas: cada caso muestra la misma conversación respondida por dos versiones anónimas, lado a lado. Quien revisa puntúa intención, pertinencia, continuidad y claridad, marca errores críticos y elige izquierda, derecha o empate. Funciona como una ficha de evaluación o prueba A/B.">');
reemplazar('Las respuestas se guardan en este navegador; al terminar usa «Exportar».', 'Tus respuestas se guardan solas en tu cuenta mientras puntúas: puedes cerrar y seguir después. Esta página no muestra las puntuaciones de otros revisores.');
reemplazar(`<div class="barra"><span id="progreso"></span><button onclick="exportar('json')">Exportar JSON</button><button onclick="exportar('csv')">Exportar CSV</button><span>Revisor: <input id="revisor" placeholder="nombre"></span></div>`,
	'<div class="barra"><span id="progreso"></span><span id="guardado">Conectando…</span><span>Revisor: <input id="revisor" placeholder="tu nombre"></span><button type="button" id="copiar">Copiar mis respuestas</button><span id="aviso" role="status"></span></div>');
h = h.replace('.barra button{', '#guardado{color:#666}#aviso{color:#b45309}.barra{flex-wrap:wrap}.barra button{');

const ini = h.lastIndexOf('</main><script>');
const fin = h.lastIndexOf('</script></body></html>');
if (ini < 0 || fin < 0) throw new Error('no encontré el script final');
const viejo = h.slice(ini, fin);
const codigos = viejo.match(/CODIGOS=(\[[^\]]*\])/)[1];

const script = `</main><script>
{
const CLAVE_LS = 'cira_t43_revision_ciega', CODIGOS = ${codigos};
const $ = (i) => document.getElementById(i);
let aviso;
window.sendPrompt = () => { $('aviso').textContent = 'En la revisión los botones de las tarjetas no envían mensajes.'; clearTimeout(aviso); aviso = setTimeout(() => { $('aviso').textContent = ''; }, 3500); };
const datos = () => {
	const d = { revisor: $('revisor').value };
	document.querySelectorAll('main input, main textarea').forEach((x) => {
		if (!x.name) return;
		if (x.type === 'radio') { if (x.checked) d[x.name] = x.value; } else if (x.type === 'checkbox') d[x.name] = x.checked; else d[x.name] = x.value;
	});
	return d;
};
const aplicar = (d) => {
	if (d.revisor) $('revisor').value = d.revisor;
	document.querySelectorAll('main input, main textarea').forEach((x) => {
		if (!x.name || !(x.name in d)) return;
		if (x.type === 'radio') x.checked = d[x.name] === x.value; else if (x.type === 'checkbox') x.checked = !!d[x.name]; else x.value = d[x.name];
	});
};
const progreso = () => { const d = datos(); $('progreso').textContent = CODIGOS.filter((c) => d[c + '_preferencia']).length + ' de ' + CODIGOS.length + ' casos con elección'; };
const local = (d) => { try { localStorage.setItem(CLAVE_LS, JSON.stringify(d)); } catch (e) {} };
try { aplicar(JSON.parse(localStorage.getItem(CLAVE_LS) || '{}')); } catch (e) {}
progreso();

let db = null, ref = null, listo = false, pendiente = false, enCurso = false, temporizador;
const estado = (t) => { $('guardado').textContent = t; };
async function subir() {
	if (!ref || !listo) return;
	if (enCurso) { pendiente = true; return; }
	enCurso = true; pendiente = false;
	try {
		await ref.set({ respuestas: datos(), actualizado: new Date().toISOString(), casos: CODIGOS.length });
		estado('Guardado en tu cuenta ' + new Date().toLocaleTimeString());
	} catch (e) {
		estado('No se pudo guardar en tu cuenta: tus respuestas siguen en este navegador. Avísale al responsable de la revisión.');
	}
	enCurso = false;
	if (pendiente) subir();
}
function cambio() {
	const d = datos(); local(d); progreso();
	if (ref && listo) { estado('Guardando…'); clearTimeout(temporizador); temporizador = setTimeout(subir, 1200); }
}
document.addEventListener('change', cambio);
document.addEventListener('input', cambio);
$('copiar').addEventListener('click', async () => {
	try { await navigator.clipboard.writeText(JSON.stringify(datos(), null, 1)); $('aviso').textContent = 'Respuestas copiadas.'; }
	catch (e) { $('aviso').textContent = 'No se pudo copiar.'; }
});

const espera = setTimeout(() => { if (!listo) estado('Sin conexión con tu cuenta: tus respuestas se guardan solo en este navegador.'); }, 10000);
(async () => {
	db = await window.claude?.use?.('db');
	const user = await window.claude?.use?.('user');
	const id = db && user ? await user.id() : null;
	if (!id) { clearTimeout(espera); estado('Sin conexión con tu cuenta: tus respuestas se guardan solo en este navegador.'); return; }
	ref = db.doc('revisiones/' + id);
	try {
		let snap = await ref.get();
		// Un «no existe» leído de la caché no prueba que no haya nada guardado: se vuelve a leer antes de escribir.
		for (let i = 0; i < 3 && !snap.exists && snap.metadata?.fromCache; i++) { await new Promise((r) => setTimeout(r, 2000)); snap = await ref.get(); }
		if (!snap.exists && snap.metadata?.fromCache) { clearTimeout(espera); estado('No se pudo confirmar tu cuenta: tus respuestas se guardan en este navegador. Recarga más tarde.'); return; }
		const guardado = snap.exists ? (snap.data().respuestas || {}) : null;
		if (guardado) { aplicar({ ...datos(), ...guardado }); local(datos()); progreso(); }
		listo = true; clearTimeout(espera);
		estado(guardado ? 'Respuestas recuperadas de tu cuenta' : 'Conectado: se guardará en tu cuenta');
	} catch (e) {
		clearTimeout(espera);
		estado('No se pudo leer tu cuenta: tus respuestas se guardan en este navegador.');
	}
})();
}
`;
h = h.slice(0, ini) + script + h.slice(fin);
if (/\balert\(|a\.download|exportar\(/.test(h.slice(ini))) throw new Error('quedó código de exportación o alert');
fs.writeFileSync(salida, h);
console.log(`${salida}: ${(h.length / 1048576).toFixed(2)} MiB`);
