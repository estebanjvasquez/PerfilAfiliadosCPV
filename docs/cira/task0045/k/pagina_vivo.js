  // TASK-0045 · texto en vivo: n8n envía una línea JSON por evento. Del intérprete llega su JSON por trozos y aquí se
  // muestra el texto de «respuesta» o «intro» a medida que se escribe; el nodo Respond trae la respuesta final completa.
  var ocupado = false;
  function textoParcial(json){
    var m = json.match(/"(respuesta|intro)"\s*:\s*"/);
    if(!m) return "";
    var s = json.slice(m.index + m[0].length), out = "";
    for(var i = 0; i < s.length; i++){
      if(s[i] === '"') break;
      if(s[i] !== "\\"){ out += s[i]; continue; }
      if(i + 1 >= s.length) break;
      var e = s[++i];
      if(e === "u"){ if(i + 4 >= s.length) break; out += String.fromCharCode(parseInt(s.slice(i + 1, i + 5), 16)); i += 4; }
      else out += e === "n" ? "\n" : e === "t" ? " " : e;
    }
    return out;
  }
  function vivo(s){
    return s.split(/\n+/).filter(Boolean).map(function(l){
      var v = /^\s*[-•*]\s+/.test(l);
      var t = escapeHtml(l.replace(/^\s*[-•*]\s+/, "")).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\*\*/g, "");
      return '<p style="margin:0 0 8px 0' + (v ? ";padding-left:14px" : "") + '">' + (v ? "• " : "") + t + "</p>";
    }).join("");
  }
  async function sendMsg(text){
    if(typeof text !== "string" || !text){ text = input.value.trim(); }
    if(!text || ocupado) return;
    ocupado = true;
    send.disabled = true;
    addUser(text);
    input.value = "";
    var row = document.createElement("div");
    row.className = "row bot";
    row.innerHTML = '<img class="avatar" src="https://pruebas.camarapetrolera.app/images/cirabot.png" alt=""><div class="bubble"><div class="v-texto"></div><div class="loader"><div class="spinner"></div><span class="v-paso">Entendiendo tu consulta…</span></div></div>';
    msgs.appendChild(row);
    msgs.scrollTop = msgs.scrollHeight;
    var burbuja = row.querySelector(".bubble"), caja = row.querySelector(".v-texto"), paso = row.querySelector(".v-paso");
    var t0 = Date.now(), primero = null, crudo = "", final = "", listo = false;
    var seg = function(ms){ return (ms / 1000).toFixed(1).replace(".", ",") + " s"; };
    function evento(o){
      var n = (o.metadata || {}).nodeName;
      if(o.type === "error") throw new Error("el servicio no pudo completar la respuesta");
      if(n === "Respond"){
        if(o.type === "item") final += o.content;
        if(o.type === "end" && !listo){
          listo = true;
          var it = JSON.parse(final);
          if(Array.isArray(it)) it = it[0];
          var abajo = msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight < 80;
          burbuja.innerHTML = '<div class="meta-tag">' + escapeHtml(it.type || "") + (primero ? " · primer texto " + seg(primero) : "") + " · total " + seg(Date.now() - t0) + "</div>" + linkify(it.output || "Sin respuesta.");
          if(abajo) row.scrollIntoView({ block: "start" });
        }
        return;
      }
      if(o.type === "item"){
        crudo += o.content;
        var t = textoParcial(crudo);
        if(t){ if(primero === null) primero = Date.now() - t0; caja.innerHTML = vivo(t); msgs.scrollTop = msgs.scrollHeight; }
      } else if(o.type === "end" && /"tipo"\s*:\s*"(busqueda|orientacion|ficha)"/.test(crudo)) paso.textContent = "Consultando el directorio…";
    }
    try {
      var r = await fetch(WEBHOOK_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatInput: text, sessionId: sid }) });
      if(!r.ok) throw new Error("HTTP " + r.status);
      var lector = r.body.getReader(), dec = new TextDecoder(), buf = "";
      while(true){
        var x = await lector.read();
        buf += x.done ? dec.decode() + "\n" : dec.decode(x.value, { stream: true });
        var i;
        while((i = buf.indexOf("\n")) >= 0){ var l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if(l) evento(JSON.parse(l)); }
        if(x.done) break; // el flujo ya guardó la memoria de la conversación
      }
      if(!listo) throw new Error("la respuesta llegó incompleta");
    } catch(e){
      if(!listo) burbuja.innerHTML = "Hubo un problema de conexión (" + escapeHtml(e.message) + "). Inténtalo de nuevo.";
    } finally {
      ocupado = false;
      send.disabled = false;
    }
  }
