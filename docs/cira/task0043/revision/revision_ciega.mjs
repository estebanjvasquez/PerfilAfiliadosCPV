// TASK-0043: paquete de revisión humana a ciegas (chat actual B frente al candidato optimizado O) a partir de la corrida
// final cruda (fuera del repo). Por caso: los turnos completos de ambos, con sus tarjetas y el formato visible, el lado
// sorteado por caso, sin nombres de versión, tiempos, tipos ni trazas (se quitan la traza t42 y las tablas de puntaje del
// ranking). Incluye la intención esperada, la evidencia de staging necesaria para juzgar y una ficha de puntuación
// (intención, pertinencia, continuidad, claridad, errores críticos y elección izquierda / derecha / empate).
// La clave de lados se escribe en OTRO directorio; en el repo solo va su huella SHA-256.
// Uso: node revision_ciega.mjs <corrida final.json> <oraculo.json> <dir paquete> <dir clave> <variante candidata> <casos.json>... [--familias N,D] [--pasada 0]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const familias = opt('--familias', 'N,D').split(',');
const pasada = Number(opt('--pasada', '0'));
const [rutaCorrida, rutaOraculo, dirPaquete, dirClave, candidata, ...archivosCasos] = args;
const corrida = JSON.parse(fs.readFileSync(rutaCorrida, 'utf8'));
const oraculo = new Map(JSON.parse(fs.readFileSync(rutaOraculo, 'utf8')).map((e) => [Number(e.id), e]));
const casos = archivosCasos.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).casos).filter((c) => familias.includes(c.familia));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Quita los bloques <details> que contienen tablas (desglose de puntajes del ranking): son traza, no contenido. */
function sinPuntajes(html) {
	let out = '', i = 0;
	for (;;) {
		const a = html.indexOf('<details', i);
		if (a < 0) return out + html.slice(i);
		let prof = 0, j = a, fin = -1;
		const re = /<details\b|<\/details>/g;
		re.lastIndex = a;
		let m;
		while ((m = re.exec(html))) { prof += m[0] === '</details>' ? -1 : 1; if (prof === 0) { fin = m.index + m[0].length; break; } j = m.index; }
		if (fin < 0) return out + html.slice(i);
		const bloque = html.slice(a, fin);
		out += html.slice(i, a) + (/<table/i.test(bloque) ? '' : bloque);
		i = fin;
	}
}
const limpiar = (t) => {
	if (t.error || !t.status || t.status >= 500) return '<p>(Sin respuesta: error de conexión)</p>';
	let h = String(t.cuerpo?.output ?? t.cuerpo?.text ?? '');
	h = sinPuntajes(h).replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
	return h.replace(/\n/g, '<br>');
};
const idsDe = (h) => [...new Set([...String(h).matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];

/** Intención esperada en palabras, a partir de la expectativa fijada. */
const NOM_ACC = { buscar: 'buscar empresas', detalle: 'mostrar la ficha de una empresa', aclarar: 'hacer una pregunta de aclaración', conversar: 'responder sin buscar (tema institucional o charla)', limitacion: 'explicar una limitación y ofrecer una alternativa', fuera_alcance: 'decir que está fuera de alcance', fallo_tecnico: 'decir que hubo un problema técnico (no que no hay empresas)' };
function describir(esp) {
	const r = esp.restr || {};
	const req = [];
	const lista = (v) => (Array.isArray(v) ? v.join(' o ') : v);
	if (r.sede_estado) req.push(`sede en el estado ${lista(r.sede_estado)}`);
	if (r.sede_ciudad) req.push(`sede en ${r.sede_ciudad}`);
	if (r.no_sede_estado) req.push(`sede fuera del estado ${r.no_sede_estado}`);
	if (r.no_sede_ciudad) req.push(`sede fuera de ${r.no_sede_ciudad}`);
	if (r.exp_estado) req.push(`trabajos documentados en ${r.exp_estado}`);
	if (r.exp_texto) req.push(`trabajos documentados que mencionen ${r.exp_texto.join(' o ')}`);
	if (r.exp_desde) req.push(`trabajos desde ${r.exp_desde}`);
	if (r.exp_hasta) req.push(`trabajos hasta ${r.exp_hasta}`);
	if (r.lugar_cualquiera) req.push(`sede o trabajos documentados en ${r.lugar_cualquiera} (sin ampliar a otros lugares)`);
	if (r.sector) req.push(`del sector ${r.sector}`);
	if (r.no_sector) req.push(`que no sean del sector ${r.no_sector}`);
	if (r.empresa_id) req.push(`la empresa ${oraculo.get(r.empresa_id)?.name || r.empresa_id}`);
	if (r.empresas_incluidas) req.push(`incluir ${r.empresas_incluidas.map((x) => oraculo.get(x)?.name || x).join(' y ')}`);
	if (r.empresa_inexistente) req.push('la empresa no existe en el directorio: decirlo sin inventar');
	if (r.detalle_de_tarjeta) req.push(`la ficha de la tarjeta n.º ${r.detalle_de_tarjeta} de la búsqueda anterior (si no existe, preguntar)`);
	if (r.no_repite) req.push('empresas distintas de las ya mostradas');
	if (r.no_tarjeta) req.push(`sin la tarjeta n.º ${r.no_tarjeta} de la lista anterior`);
	if (esp.sin_restr) req.push(`ya sin ${esp.sin_restr.map((x) => ({ exp_desde: 'el filtro de año', sede_estado: 'el filtro de sede' })[x] || x).join(', ')}`);
	const cero = { prohibido: 'Cero empresas sería un error: hay datos.', prohibido_si_buscar: 'Si busca, cero empresas sería un error: hay datos.', permitido: 'Cero empresas es aceptable si se dice con honestidad.', esperado: 'Lo correcto es no mostrar empresas (no hay datos que cumplan).' }[esp.cero] || '';
	return { accion: esp.accion.map((a) => NOM_ACC[a] || a).join(' · o bien · '), requisitos: req, cero, tema: esp.tema ? esp.tema.join(', ') : null, relacion: esp.relacion || null, nota: esp.nota || null, fallo: null };
}
/** Evidencia de staging de una empresa, centrada en lo que el caso exige. */
function evidencia(id, esps) {
	const e = oraculo.get(id);
	if (!e) return { id, nombre: `(id ${id}: no está en la instantánea)` };
	const terminos = new Set();
	for (const esp of esps) {
		const r = esp.restr || {};
		for (const k of ['exp_estado', 'lugar_cualquiera']) if (r[k]) terminos.add(plano(r[k]));
		for (const x of r.exp_texto || []) terminos.add(plano(x));
		for (const x of esp.tema || []) terminos.add(plano(x));
	}
	const exps = (e.exps || []).filter((x) => [...terminos].some((t) => plano(x.d).includes(t))).slice(0, 3).map((x) => `${x.a}: ${String(x.d).replace(/\s+/g, ' ').slice(0, 220)}`);
	return { id, nombre: e.name, sede: `${e.ciudad || '–'}, ${e.estado || '–'}`, sectores: [...new Set([e.sector_principal, ...(e.sectores || [])].filter(Boolean))].join(', '), servicios: (e.servicios || []).slice(0, 8).join('; '), experiencias: exps, total_experiencias: (e.exps || []).length };
}

const turnosDe = (motor, caso) => corrida.turnos.filter((t) => t.motor === motor && t.caso === caso && t.rep === pasada).sort((a, b) => a.turno - b.turno);
const pares = [], clave = {};
let k = 0;
for (const c of casos) {
	const tb = turnosDe('B', c.id), to = turnosDe(candidata, c.id);
	if (!tb.length || tb.length !== to.length) { console.log(`sin par completo: ${c.id}`); continue; }
	k++;
	const codigo = `P${String(k).padStart(2, '0')}`;
	const izquierda = crypto.randomInt(2) === 0 ? 'B' : candidata;
	clave[codigo] = { caso: c.id, izquierda: izquierda === 'B' ? 'actual' : 'candidato', derecha: izquierda === 'B' ? 'candidato' : 'actual' };
	const lado = (m) => (m === 'B' ? tb : to).map((t) => limpiar(t));
	const izq = lado(izquierda), der = lado(izquierda === 'B' ? candidata : 'B');
	const ids = [...new Set([...izq, ...der].flatMap(idsDe))].sort((a, b) => a - b);
	pares.push({ codigo, familia: c.familia, multiturno: c.turnos.length > 1, nota: c.nota || null, turnos: c.turnos.map((t, i) => ({ usuario: t.m, fallo_inducido: t.fallo || null, esperado: describir(t.espera), izquierda: izq[i], derecha: der[i] })), evidencia: ids.map((id) => evidencia(id, c.turnos.map((t) => t.espera))) });
}

fs.mkdirSync(dirPaquete, { recursive: true });
fs.mkdirSync(dirClave, { recursive: true });
const claveTxt = JSON.stringify({ nota: 'Clave de la revisión a ciegas de TASK-0043. No abrir antes de terminar de puntuar.', pasada, clave }, null, 1) + '\n';
fs.writeFileSync(path.join(dirClave, 'clave_revision_ciega.json'), claveTxt);
const huella = crypto.createHash('sha256').update(claveTxt).digest('hex');

const CRITICOS = ['Pierde un requisito obligatorio', 'Inventa evidencia o datos', 'Presenta un fallo técnico como búsqueda vacía', 'Busca cuando debía preguntar', 'Usa datos de otra conversación', 'Otro error grave'];
const css = `body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;background:#f2f2f2;color:#222}
header{background:#1a1a2e;color:#fff;padding:14px 20px}header h1{font-size:18px;margin:0 0 4px}header p{margin:0;font-size:13px;color:#ddd;line-height:1.5}
main{max-width:1500px;margin:0 auto;padding:16px}.par{background:#fff;border:1px solid #ddd;border-radius:10px;margin:0 0 22px;padding:14px 16px}
.par h2{font-size:16px;margin:0 0 8px}.esperado{background:#fff8ee;border-left:4px solid #faa819;padding:8px 12px;margin:6px 0 10px;font-size:13px;line-height:1.5}
.turno{margin:10px 0 14px}.usuario{display:flex;justify-content:flex-end}.usuario div{background:#faa819;color:#fff;padding:9px 13px;border-radius:10px;max-width:70%;font-size:14px}
.lados{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:8px}.lado{border:1px solid #e0e0e0;border-radius:10px;background:#f9f9f9}
.lado .rot{font-size:11px;text-transform:uppercase;letter-spacing:.04em;font-weight:700;color:#555;padding:6px 10px;border-bottom:1px solid #e6e6e6}
.bubble{padding:11px 14px;font-size:14px;line-height:1.55;word-break:break-word;background:#fff;border-radius:0 0 10px 10px}
details.ev{font-size:12.5px;margin:8px 0}details.ev table{border-collapse:collapse;width:100%}details.ev td,details.ev th{border:1px solid #e3e3e3;padding:4px 6px;vertical-align:top;text-align:left}
.ficha{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:10px;font-size:13px}.ficha fieldset{border:1px solid #ddd;border-radius:8px}
.ficha label{display:inline-block;margin:2px 8px 2px 0}.pref{margin-top:8px;font-size:13px}textarea{width:100%;min-height:44px;font-family:inherit;font-size:13px}
.barra{position:sticky;top:0;background:#fff;border-bottom:1px solid #ddd;padding:8px 16px;display:flex;gap:10px;align-items:center;z-index:5;font-size:13px}
.barra button{border:1px solid #ccc;background:#fff;border-radius:16px;padding:6px 12px;cursor:pointer}
:root{--color-text-primary:#222;--color-text-secondary:#666;--color-text-tertiary:#888;--color-border-tertiary:#ddd;--color-border-secondary:#ccc;--color-background-primary:#fff;--color-background-secondary:#f6f6f6;--font-sans:inherit}`;
const escala = (nombre, rot, na) => `<div>${rot}: ${[1, 2, 3, 4, 5].map((v) => `<label><input type="radio" name="${nombre}" value="${v}">${v}</label>`).join('')}${na ? `<label><input type="radio" name="${nombre}" value="NA">N/A</label>` : ''}</div>`;
const fichaLado = (p, l, rot) => `<fieldset><legend>${rot}</legend>${escala(`${p.codigo}_${l}_intencion`, 'Intención')}${escala(`${p.codigo}_${l}_pertinencia`, 'Pertinencia')}${escala(`${p.codigo}_${l}_continuidad`, 'Continuidad', true)}${escala(`${p.codigo}_${l}_claridad`, 'Claridad')}<div>Errores críticos: ${CRITICOS.map((c, i) => `<label><input type="checkbox" name="${p.codigo}_${l}_critico_${i}">${c}</label>`).join('')}</div></fieldset>`;
let html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><meta name="robots" content="noindex"><title>CIRA · revisión a ciegas</title><style>${css}</style></head><body>
<header><h1>CIRA · revisión humana a ciegas (${pares.length} casos)</h1><p>Cada caso muestra la misma conversación respondida por dos versiones, sin nombres, tiempos ni trazas. El lado se sorteó por caso. Puntúa cada lado de 1 (muy mal) a 5 (muy bien): <b>intención</b> (entendió lo que se pidió), <b>pertinencia</b> (las empresas sirven y cumplen los requisitos), <b>continuidad</b> (respeta lo dicho antes; N/A si es de un turno) y <b>claridad</b>. Marca los errores críticos y elige izquierda, derecha o empate. La velocidad no se evalúa aquí. Las respuestas se guardan en este navegador; al terminar usa «Exportar».<br>Los botones de las tarjetas no envían mensajes en esta revisión. Se quitaron las tablas de puntaje del ranking, que son traza interna.</p></header>
<div class="barra"><span id="progreso"></span><button onclick="exportar('json')">Exportar JSON</button><button onclick="exportar('csv')">Exportar CSV</button><span>Revisor: <input id="revisor" placeholder="nombre"></span></div><main>`;
for (const p of pares) {
	html += `<section class="par" id="${p.codigo}"><h2>${p.codigo} · ${p.multiturno ? `diálogo de ${p.turnos.length} turnos` : 'un turno'}</h2>`;
	if (p.nota) html += `<div class="esperado"><b>Contexto del caso:</b> ${esc(p.nota)}</div>`;
	for (const [i, t] of p.turnos.entries()) {
		const e = t.esperado;
		html += `<div class="turno"><div class="usuario"><div>${esc(t.usuario)}</div></div><div class="esperado"><b>Turno ${i + 1} · se espera:</b> ${esc(e.accion)}.${e.requisitos.length ? ` <b>Requisitos:</b> ${esc(e.requisitos.join('; '))}.` : ''}${e.tema ? ` <b>Tema:</b> ${esc(e.tema)}.` : ''}${e.relacion ? ` <b>Relación:</b> ${esc(e.relacion)}.` : ''} ${esc(e.cero)}${t.fallo_inducido ? ` <b>En este turno se indujo un fallo técnico del buscador (${esc(t.fallo_inducido)}).</b>` : ''}${e.nota ? ` <i>${esc(e.nota)}</i>` : ''}</div>`;
		html += `<div class="lados"><div class="lado"><div class="rot">Izquierda</div><div class="bubble">${t.izquierda}</div></div><div class="lado"><div class="rot">Derecha</div><div class="bubble">${t.derecha}</div></div></div></div>`;
	}
	html += `<details class="ev"><summary>Evidencia de staging de las empresas mostradas (${p.evidencia.length})</summary>${p.evidencia.length ? `<table><tr><th>Id</th><th>Empresa</th><th>Sede</th><th>Sectores</th><th>Servicios (hasta 8)</th><th>Experiencias que mencionan lo pedido (hasta 3)</th></tr>${p.evidencia.map((x) => `<tr><td>${x.id}</td><td>${esc(x.nombre)}</td><td>${esc(x.sede)}</td><td>${esc(x.sectores)}</td><td>${esc(x.servicios)}</td><td>${(x.experiencias || []).map(esc).join('<br>') || `ninguna (de ${x.total_experiencias ?? 0})`}</td></tr>`).join('')}</table>` : '<p>Ninguna de las dos mostró empresas.</p>'}</details>`;
	html += `<div class="ficha">${fichaLado(p, 'izquierda', 'Izquierda')}${fichaLado(p, 'derecha', 'Derecha')}</div><div class="pref"><b>¿Cuál es mejor?</b> <label><input type="radio" name="${p.codigo}_preferencia" value="izquierda">Izquierda</label><label><input type="radio" name="${p.codigo}_preferencia" value="derecha">Derecha</label><label><input type="radio" name="${p.codigo}_preferencia" value="empate">Empate</label><textarea name="${p.codigo}_comentario" placeholder="Comentario (opcional)"></textarea></div></section>`;
}
html += `</main><script>
function sendPrompt(){ alert('En la revisión a ciegas los botones de las tarjetas no envían mensajes.'); }
var CLAVE_LS='cira_t43_revision_ciega', CODIGOS=${JSON.stringify(pares.map((p) => p.codigo))};
function datos(){ var d={revisor:document.getElementById('revisor').value}; document.querySelectorAll('input,textarea').forEach(function(x){ if(!x.name) return; if(x.type==='radio'){ if(x.checked) d[x.name]=x.value; } else if(x.type==='checkbox'){ d[x.name]=x.checked; } else d[x.name]=x.value; }); return d; }
function guardar(){ localStorage.setItem(CLAVE_LS, JSON.stringify(datos())); progreso(); }
function progreso(){ var d=datos(); var n=CODIGOS.filter(function(c){ return d[c+'_preferencia']; }).length; document.getElementById('progreso').textContent=n+' de '+CODIGOS.length+' casos con elección'; }
function cargar(){ var d={}; try{ d=JSON.parse(localStorage.getItem(CLAVE_LS)||'{}'); }catch(e){} if(d.revisor) document.getElementById('revisor').value=d.revisor; document.querySelectorAll('input,textarea').forEach(function(x){ if(!x.name||!(x.name in d)) return; if(x.type==='radio') x.checked=(d[x.name]===x.value); else if(x.type==='checkbox') x.checked=!!d[x.name]; else x.value=d[x.name]; }); progreso(); }
function exportar(fmt){ var d=datos(); var txt, tipo; if(fmt==='json'){ txt=JSON.stringify(d,null,1); tipo='application/json'; } else { var cols=['caso','lado','intencion','pertinencia','continuidad','claridad'].concat(${JSON.stringify(CRITICOS)}).concat(['preferencia','comentario']); var filas=[cols.join(';')]; CODIGOS.forEach(function(c){ ['izquierda','derecha'].forEach(function(l){ var f=[c,l,d[c+'_'+l+'_intencion']||'',d[c+'_'+l+'_pertinencia']||'',d[c+'_'+l+'_continuidad']||'',d[c+'_'+l+'_claridad']||'']; for(var i=0;i<${CRITICOS.length};i++) f.push(d[c+'_'+l+'_critico_'+i]?'1':''); f.push(d[c+'_preferencia']||'', (d[c+'_comentario']||'').replace(/[;\\n]/g,' ')); filas.push(f.join(';')); }); }); txt=filas.join('\\n'); tipo='text/csv'; } var a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([txt],{type:tipo+';charset=utf-8'})); a.download='revision_ciega_t43.'+fmt; a.click(); }
document.addEventListener('change', guardar); document.addEventListener('input', guardar); cargar();
</script></body></html>`;
fs.writeFileSync(path.join(dirPaquete, 'revision_ciega.html'), html);
// Ficha en CSV para quien prefiera puntuar en una hoja de cálculo.
const cols = ['caso', 'lado', 'intencion (1-5)', 'pertinencia (1-5)', 'continuidad (1-5 o NA)', 'claridad (1-5)', ...CRITICOS, 'preferencia (izquierda/derecha/empate)', 'comentario'];
fs.writeFileSync(path.join(dirPaquete, 'ficha_puntuacion.csv'), '﻿' + [cols.join(';'), ...pares.flatMap((p) => ['izquierda', 'derecha'].map((l) => [p.codigo, l, ...Array(cols.length - 2).fill('')].join(';')))].join('\r\n') + '\r\n');
const resumen = { pares: pares.length, familias, pasada, por_familia: Object.fromEntries(familias.map((f) => [f, pares.filter((p) => p.familia === f).length])), candidato_a_la_izquierda: Object.values(clave).filter((x) => x.izquierda === 'candidato').length, huella_clave_sha256: huella };
fs.writeFileSync(path.join(dirPaquete, 'LEEME.txt'), `Revisión a ciegas de TASK-0043 (CIRA)\n\n1. Abre revision_ciega.html en el navegador y puntúa cada caso. Las respuestas se guardan solas en el navegador.\n2. Al terminar, pulsa «Exportar JSON» (o CSV) y envía el archivo.\n3. Si prefieres una hoja de cálculo, usa ficha_puntuacion.csv con los mismos códigos de caso.\n\nNo abras la clave hasta terminar: está aparte y su huella SHA-256 es ${huella}.\n`);
console.log(JSON.stringify(resumen, null, 1));
