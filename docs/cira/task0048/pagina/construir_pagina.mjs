// TASK-0048 · arma la página candidata a partir de la de CIRA Test (public/cira-test/index.html de Laravel) sin modificarla.
// Uso: node construir_pagina.mjs <index.html de referencia> <salida.html> <destinos.json: { url, urlViva, urlVotos, evaluar }>
// Las direcciones viven en destinos.json, fuera del repositorio. Se niega a apuntar a los destinos de la página de referencia.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const [ref, salida, fd] = process.argv.slice(2), D = JSON.parse(fs.readFileSync(fd)); let h = fs.readFileSync(ref, 'utf8').replaceAll('\r\n', '\n');
const aqui = path.dirname(fileURLToPath(import.meta.url)), cliente = fs.readFileSync(path.join(aqui, 'cliente.js'), 'utf8').replaceAll('\r\n', '\n');
const compartidos = [...h.matchAll(/\/webhook\/([\w-]+)/g)].map((m) => m[1]);
for (const k of ['url', 'urlViva', 'urlVotos']) if (!/^https?:\/\//.test(D[k] || '') || compartidos.some((c) => D[k].includes(c))) throw new Error(`destino no válido o compartido: ${k}`);
const cambia = (a, b) => { const n = h.split(a).length - 1; if (n !== 1) throw new Error(`se esperaba una vez y hay ${n}: ${a.slice(0, 60)}`); h = h.replace(a, () => b); };
const entre = (a, z, b) => { const i = h.indexOf(a), j = h.indexOf(z, i); if (i < 0 || j < 0 || h.indexOf(a, i + 1) >= 0) throw new Error('bloque no encontrado: ' + a); h = h.slice(0, i) + b + h.slice(j); };
const q = JSON.stringify;
cambia('<script>\n(function(){\n  "use strict";', '<script>\n' + cliente + '</script>\n<script>\n(function(){\n  "use strict";');
h = h.replace(/  var WEBHOOK_URL = "[^"]+";/, () => `  var URL_JSON = ${q(D.url)}, URL_VIVA = ${q(D.urlViva)};`).replace(/  var VOTE_URL = [^\n]+/, () => `  var VOTE_URL = ${q(D.urlVotos)};`);
if (D.evaluar) cambia('a.href = "/admin/evaluacion-cira/evaluar"', `a.href = ${q(D.evaluar)}`);
// El voto espera al registro; si la persona cambia de opinión mientras tanto, el anterior se abandona.
entre('    fetch(VOTE_URL, {', '  function reasonPicker(', `    var turnoDeVoto = box._voto = (box._voto || 0) + 1;
    var vigente = function(){ return box._voto === turnoDeVoto; };
    CiraCliente.votar({ url: VOTE_URL, vigente: vigente, alEsperar: function(){ if(vigente()) voteStatus(box, "guardando la búsqueda…"); }, voto: {
      search_log_id: Number(box.getAttribute("data-log")), empresa_id: payload.empresa_id, vote: payload.vote,
      reason: payload.reason || null, comment: payload.comment || null, voter_ref: ref
    } }).then(function(j){
      if(!vigente() || j.reemplazado) return;
      if(!j.ok){ voteStatus(box, "no se registró: " + j.error, false); return; }
      if(payload.reason !== "falta_empresa") markChosen(box, payload.vote);
      voteStatus(box, j.updated ? "✓ voto actualizado" : okText);
    }).catch(function(e){ if(vigente()) voteStatus(box, "no se registró: error de conexión", false); });
  }

`);
// El turno: primero lo que se va a consultar y lo documental ya comprobado; al final, la respuesta completa en su lugar.
entre('  async function sendMsg(text){', '  send.onclick = ', `  var ocupado = false;
  async function sendMsg(text){
    if(typeof text !== "string" || !text){ text = input.value.trim(); }
    if(!text || ocupado) return;
    if(tryHandleDebugCommand(text)){ input.value = ""; return; }
    ocupado = true; send.disabled = true;
    addUser(text);
    input.value = "";
    var row = document.createElement("div"); row.className = "row bot";
    row.innerHTML = '<img class="avatar" src="/images/cirabot.png" alt=""><div class="bubble"><div data-criterios></div><div data-documental></div><div class="loader"><div class="spinner"></div><span data-paso role="status">Entendiendo tu consulta…</span></div></div>';
    msgs.appendChild(row); msgs.scrollTop = msgs.scrollHeight;
    var burbuja = row.querySelector(".bubble"), en = sid;
    var abajo = function(){ return msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 80; };
    try {
      var r = await CiraCliente.turno({ url: URL_JSON, urlViva: URL_VIVA, mensaje: text, sesion: sid, alAvance: function(a){
        var seguir = abajo();
        if(a.criterios) row.querySelector("[data-criterios]").textContent = a.criterios;
        if(a.documental) row.querySelector("[data-documental]").innerHTML = a.documental;
        row.querySelector("[data-paso]").textContent = "Consultando…";
        if(seguir) msgs.scrollTop = msgs.scrollHeight;
      } });
      if(en !== sid || !row.isConnected) return; // la conversación se reinició: esta respuesta ya no es de aquí
      var alFinal = abajo();
      burbuja.innerHTML = '<div class="meta-tag"></div>' + linkify(r.output);
      burbuja.firstChild.textContent = (r.type || "") + (r.modo === "partes" ? " · primer texto " + r.primeroMs + "ms" : "") + " · " + r.totalMs + "ms";
      addEvalLink(row);
      if(alFinal) row.scrollIntoView({ block: "start" });
      if(isDebugOn()) fetchDebugReport(text);
    } catch(e){
      if(!row.isConnected) return;
      burbuja.textContent = "No pude completar la respuesta (" + e.message + "). ";
      var b = document.createElement("button"); b.type = "button"; b.textContent = "Reintentar"; b.setAttribute("data-reintentar", "");
      b.onclick = function(){ if(!ocupado){ row.previousSibling && row.previousSibling.remove(); row.remove(); sendMsg(text); } };
      burbuja.appendChild(b);
    } finally { ocupado = false; send.disabled = false; }
  }

`);
if (compartidos.some((c) => h.includes(c))) throw new Error('quedó un destino compartido');
for (const m of h.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(m[1]);
fs.writeFileSync(salida, h); console.log('página candidata:', salida, h.length, 'caracteres');
