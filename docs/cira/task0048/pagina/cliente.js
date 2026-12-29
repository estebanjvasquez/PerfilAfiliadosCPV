// TASK-0048 · cliente del chat: respuesta por partes, respaldo sin partes y voto que espera a que la búsqueda quede registrada.
// Funciona en el navegador (window.CiraCliente) y en Node, para probarlo sin navegador. No guarda nada ni conoce ninguna credencial.
(function (raiz) {
	"use strict";
	// Respuestas recibidas por sesión. El servicio contesta antes de guardar: con este número sabe si ya tiene el turno anterior o debe esperar un instante.
	// Y sesiones que ya preguntaron algo: la primera pregunta de una sesión recién creada no tiene nada guardado que leer.
	var recibidas = {}, conocidas = {};
	var espera = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

	/**
	 * Lee una respuesta de una línea JSON por evento. Soporta caracteres partidos entre trozos y todo junto en un solo trozo (proxy).
	 * Termina cuando `alEvento` devuelve true: n8n mantiene abierta la conexión mientras guarda el registro y la persona no tiene que
	 * esperar eso. Lo que quede se lee y se descarta, sin cortar la conexión.
	 */
	async function leerEventos(respuesta, alEvento, silencioMs, control) {
		var lector = respuesta.body.getReader(), dec = new TextDecoder(), buf = "", fin = false;
		while (!fin) {
			var reloj, x = await Promise.race([lector.read(), new Promise(function (_, no) { reloj = setTimeout(function () { no(new Error("el servicio dejó de responder")); control.abort(); }, silencioMs); })]).finally(function () { clearTimeout(reloj); });
			buf += x.done ? dec.decode() + "\n" : dec.decode(x.value, { stream: true });
			fin = x.done;
			var i;
			while ((i = buf.indexOf("\n")) >= 0) {
				var l = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
				if (!l) continue;
				var o = JSON.parse(l);
				if (o.type === "error") throw new Error("el servicio no pudo completar la respuesta");
				if (o.type === "item" && alEvento(typeof o.content === "string" ? JSON.parse(o.content) : o.content)) {
					(async function () { try { while (!(await lector.read()).done); } catch (e) { /* la respuesta ya está completa */ } })();
					return;
				}
			}
		}
	}

	/**
	 * Un turno. Devuelve { output, type, primeroMs, totalMs, modo }. `alAvance({ criterios, documental })` puede no llamarse nunca.
	 * El respaldo sin partes se usa solo si la entrada progresiva no existe o el navegador no puede leerla: en cualquier otro fallo la
	 * pregunta pudo haberse procesado, y repetirla sola haría dos búsquedas. Ahí se informa y la persona decide si reintenta.
	 * Única excepción: un 502, 503 o 504 en menos de 1,5 s. Es la puerta de entrada, que no llegó a pasar la pregunta; se envía una vez más.
	 */
	async function turno(o) {
		var pedir = o.fetch || raiz.fetch.bind(raiz), nueva = !conocidas[o.sesion], t0 = Date.now(), control = new AbortController();
		if (o.senal) o.senal.addEventListener("abort", function () { control.abort(); });
		var enviar = function (url) { return pedir(url, { method: "POST", signal: control.signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chatInput: o.mensaje, sessionId: o.sesion, meta: { turno: recibidas[o.sesion] || 0, nueva: nueva } }) }); };
		var insistir = async function (url) { var t = Date.now(), r = await enviar(url); if ([502, 503, 504].indexOf(r.status) < 0 || Date.now() - t > 1500) return r; await espera(300); return enviar(url); };
		conocidas[o.sesion] = true;
		var tope = o.silencioMs || 45000, primero = null, ultimo = null;
		if (o.urlViva && !o.sinPartes && typeof ReadableStream !== "undefined") {
			var r = await insistir(o.urlViva);
			if (r.ok && r.body && r.body.getReader) {
				await leerEventos(r, function (e) {
					if (!e || (e.evento !== "avance" && e.evento !== "final") || ultimo) return;
					if (primero === null) primero = Date.now() - t0;
					if (e.evento === "final") { ultimo = e; return true; } if (o.alAvance) o.alAvance({ criterios: e.criterios || null, documental: e.documental || null });
				}, tope, control);
				if (!ultimo) throw new Error("la respuesta llegó incompleta");
				recibidas[o.sesion] = (recibidas[o.sesion] || 0) + 1;
				return { output: ultimo.output, type: ultimo.type, primeroMs: primero, totalMs: Date.now() - t0, modo: "partes" };
			}
			if (r.ok || [404, 405, 501].indexOf(r.status) < 0) throw new Error("HTTP " + r.status);
		}
		var reloj = setTimeout(function () { control.abort(); }, tope);
		try {
			var j = await insistir(o.url);
			if (!j.ok) throw new Error("HTTP " + j.status);
			var t = await j.text();
			if (!t) throw new Error("la respuesta llegó vacía");
			var d = JSON.parse(t); if (Array.isArray(d)) d = d[0];
			if (!d || typeof d.output !== "string") throw new Error("la respuesta llegó incompleta");
			recibidas[o.sesion] = (recibidas[o.sesion] || 0) + 1;
			return { output: d.output, type: d.type, primeroMs: Date.now() - t0, totalMs: Date.now() - t0, modo: "completa" };
		} finally { clearTimeout(reloj); }
	}

	/** Un voto. Si la búsqueda aún se está registrando, reintenta 4 veces en unos 10 segundos; después lo dice. Nunca da por bueno un voto sin confirmar. */
	async function votar(o) {
		var pedir = o.fetch || raiz.fetch.bind(raiz), pausas = o.pausas || [1000, 2000, 3000, 4000];
		for (var i = 0; ; i++) {
			if (o.vigente && !o.vigente()) return { ok: false, reemplazado: true };
			var r = await pedir(o.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(o.voto) });
			var j = null; try { j = await r.json(); } catch (e) { /* sin cuerpo: se informa abajo */ }
			if (j && j.ok) return j;
			if (!(j && j.pendiente) && r.status !== 202) return { ok: false, error: (j && (j.error || j.message)) || "HTTP " + r.status };
			if (i >= pausas.length) return { ok: false, error: "la búsqueda todavía no quedó registrada; vuelve a votar en un momento" };
			if (o.alEsperar) o.alEsperar(i + 1);
			await espera(pausas[i]);
		}
	}

	var api = { turno: turno, votar: votar };
	if (typeof module !== "undefined" && module.exports) module.exports = api; else raiz.CiraCliente = api;
})(typeof window !== "undefined" ? window : globalThis);
