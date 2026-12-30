// TASK-0048 · versión en línea (artifact de claude.ai) de la página de `revision_ciega.mjs`: mismas parejas, mismo orden y mismo lote; solo cambia el guardado.
// Se guarda en el navegador de quien evalúa y, si su cuenta puede escribir en la base del artifact, también allí (revisiones/<cuenta>). Quien no pueda —por ejemplo,
// alguien de fuera de la organización— copia sus respuestas y las envía. El texto copiado lo lee `revision_ciega.mjs --leer`.
// Uso: node revision_en_linea.mjs <pagina.html> <salida/index.html> <clave.json: solo para comprobar que no se cuela nada de ella>
// Declaración: {db:{rules:[{path:"revisiones",read:"admin",write:"self"},{path:"revisiones/{self}",read:"view",write:"interact"}]},user:{}}
import fs from 'node:fs';
const [entrada, salida, clave] = process.argv.slice(2); let h = fs.readFileSync(entrada, 'utf8'); const lote = h.match(/lote="([0-9a-f]+)"/)[1];
const pon = (de, a) => { if (h.split(de).length !== 2) throw new Error('no encontré: ' + String(de).slice(0, 60)); h = h.replace(de, () => a); };
h = h.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
pon('<title>Comparación de respuestas de CIRA</title>', '<title>Comparación de respuestas de CIRA</title><meta name="claude:search" content="Evaluación a ciegas de un asistente de búsqueda de empresas. Muestra la misma pregunta con dos respuestas anónimas, lado a lado, y la persona marca cuál ayuda más, si dan igual o si ninguna sirve, con una nota opcional. Funciona como un formulario de comparación A/B.">');
pon('</style></head>', '.guia{background:#fff;border-radius:6px;padding:16px 20px;margin:16px 0}.guia ol{margin:0;padding-left:20px;max-width:70ch}.guia li{margin:4px 0}.quien{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;font-weight:600}.quien input,.nota input{font-size:16px;min-height:44px;padding:6px 10px;border:1px solid #8a949e;border-radius:4px}label{min-height:44px;cursor:pointer}input[type=radio]{width:20px;height:20px}footer{flex-wrap:wrap;gap:8px 16px}footer button{min-height:44px}main{padding-bottom:180px}.r a{color:#8a5200!important;text-decoration:underline}#copia{width:100%;max-width:900px}#copia textarea{width:100%;height:90px;font:14px monospace}[hidden]{display:none!important}body{color-scheme:light}</style></head>');
h = h.replace(/<p>Lee la pregunta y las dos respuestas\.[\s\S]*?<\/p>/, () => '<p>La misma pregunta, contestada por dos versiones de CIRA. Son 30 conversaciones y 36 votos.</p><div class="guia"><ol><li>Lee la pregunta y las dos respuestas.</li><li>Marca la que más ayuda a quien preguntó: si la entendió, si le sirve, si es clara y si dice lo que no sabe.</li><li>Si dudas entre las dos, marca «Igual de bien». Si las dos fallan, «Ninguna sirve».</li><li>Al terminar, pulsa «Copiar mis respuestas» y envíalas a Esteban por mensaje.</li></ol><p style="margin:12px 0 0">El orden cambia al azar: la 1 no es siempre la misma versión. Las empresas y los documentos son de prueba, y los botones dentro de las respuestas no hacen nada, salvo cambiar de pestaña. Puedes cerrar y seguir después en este mismo navegador.</p><div class="quien"><label for="revisor">Tu nombre</label><input id="revisor" type="text" maxlength="60" autocomplete="name"></div></div>');
if (!h.includes('id="revisor"')) throw new Error('no encontré la introducción');
const n = (h.match(/<fieldset data-k=/g) || []).length, c = (h.match(/<section id=/g) || []).length; h = h.replace('Son 30 conversaciones y 36 votos.', `Son ${c} conversaciones y ${n} votos.`);
pon('<button type="button" id="baja">Descargar respuestas</button>', '<button type="button" id="siguiente">Ir a la siguiente sin contestar</button><button type="button" id="copiar">Copiar mis respuestas</button><span id="aviso" role="status"></span><div id="copia" hidden><p style="margin:0 0 4px">Selecciona este texto, cópialo y envíalo:</p><textarea readonly aria-label="Tus respuestas"></textarea></div>');
const i = h.lastIndexOf('<script>'), f = h.lastIndexOf('</script>'); h = h.slice(0, i) + `<script>
{
const LOTE = ${JSON.stringify(lote)}, CLAVE = 'ciega-' + LOTE, $ = (x) => document.getElementById(x), campos = [...document.querySelectorAll('fieldset[data-k]')];
let v = {}, nombre = '', ref = null, enCurso = false, pendiente = false, reloj;
const lee = (o) => { v = o.votos || {}; nombre = o.revisor || ''; }, guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify({ revisor: nombre, votos: v })); } catch (e) {} };
const contestadas = () => campos.filter((x) => (v[x.dataset.k] || {}).voto).length;
const cuenta = () => { $('cuenta').textContent = contestadas() + ' de ' + campos.length + ' contestadas'; };
const pinta = () => { $('revisor').value = nombre; for (const x of campos) { const s = v[x.dataset.k] || {}; for (const r of x.querySelectorAll('input[type=radio]')) r.checked = r.value === s.voto; x.querySelector('input[type=text]').value = s.nota || ''; } cuenta(); };
const todo = () => ({ lote: LOTE, revisor: nombre, votos: Object.fromEntries(campos.map((x) => [x.dataset.k, v[x.dataset.k] || { voto: null }])) });
try { lee(JSON.parse(localStorage.getItem(CLAVE)) || {}); } catch (e) {}
pinta();
async function sube() {
	if (!ref) return; if (enCurso) { pendiente = true; return; } enCurso = true; pendiente = false;
	try { await ref.set({ ...todo(), actualizado: new Date().toISOString() }); } catch (e) { ref = null; }
	enCurso = false; if (pendiente) sube();
}
const cambio = () => { guarda(); cuenta(); clearTimeout(reloj); reloj = setTimeout(sube, 1200); };
$('revisor').addEventListener('input', () => { nombre = $('revisor').value.trim(); cambio(); });
for (const x of campos) x.addEventListener('input', () => { const m = x.querySelector('input:checked'); v[x.dataset.k] = { voto: m ? m.value : null, nota: x.querySelector('input[type=text]').value.trim() }; cambio(); });
$('siguiente').addEventListener('click', () => { const x = campos.find((y) => !(v[y.dataset.k] || {}).voto); if (x) { x.closest('.turno').scrollIntoView({ block: 'start' }); x.querySelector('input').focus({ preventScroll: true }); $('aviso').textContent = ''; } else $('aviso').textContent = 'Ya contestaste todas.'; });
$('copiar').addEventListener('click', async () => {
	const t = JSON.stringify(todo()), faltan = campos.length - contestadas(), nota = (nombre ? '' : ' Falta tu nombre, arriba.') + (faltan ? ' Quedan ' + faltan + ' sin contestar.' : '');
	try { await navigator.clipboard.writeText(t); $('copia').hidden = true; $('aviso').textContent = 'Copiadas. Pégalas en un mensaje a Esteban.' + nota; }
	catch (e) { $('copia').hidden = false; const a = $('copia').querySelector('textarea'); a.value = t; a.focus(); a.select(); $('aviso').textContent = 'No se copió sola: usa el recuadro.' + nota; }
});
document.addEventListener('click', (e) => { const b = e.target.closest('[data-vista-btn]'), x = b && b.closest('.cira-b'); if (!x) return; for (const p of x.querySelectorAll('[data-vista-panel]')) p.hidden = p.getAttribute('data-vista-panel') !== b.getAttribute('data-vista-btn'); for (const y of x.querySelectorAll('[data-vista-btn]')) { const si = y === b; y.setAttribute('aria-pressed', si); y.style.background = si ? '#faa819' : 'transparent'; y.style.color = si ? '#1a1a2e' : 'inherit'; } });
(async () => {
	const db = await window.claude?.use?.('db'), user = db && await window.claude.use('user'), id = user && await user.id(); if (!id) return;
	const r = db.doc('revisiones/' + id), s = await r.get(); if (!s.exists && s.metadata?.fromCache) return;
	// Lo contestado aquí manda sobre lo guardado antes en la cuenta.
	if (s.exists && s.data().lote === LOTE) { const o = s.data(); lee({ revisor: nombre || o.revisor, votos: { ...o.votos, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x.voto || x.nota)) } }); guarda(); pinta(); }
	ref = r;
})().catch(() => {});
}
` + h.slice(f);
const K = JSON.parse(fs.readFileSync(clave)); for (const p of Object.values(K.parejas)) if (new RegExp('\\b' + p.caso + '\\b').test(h)) throw new Error('la página lleva un identificador de caso'); if (/149cf292|variante|"orden"|\bREF\b/.test(h)) throw new Error('la página delata la versión');
fs.writeFileSync(salida, h); console.log(`${c} conversaciones, ${n} votos, ${(h.length / 1024).toFixed(0)} KB`);
