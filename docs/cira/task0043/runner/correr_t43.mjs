// TASK-0043: corredor B / C / O*. Reproduce cada caso (todos sus turnos, en una sesión propia por variante) contra las
// copias aisladas, en orden rotado entre variantes, de a una petición por vez (el estado de C y O vive en los datos
// estáticos de su flujo). Mide desde el cliente el primer fragmento del cuerpo y la respuesta completa. No reintenta.
// Después lee las ejecuciones de n8n: tiempos por nodo, tokens (del nodo de modelo o del uso de la llamada directa,
// con caché y razonamiento cuando el proveedor los da), llamada al Worker y filas.
// La salida cruda (con nombres de empresas) queda FUERA del repo; el evaluador produce el resumen saneado.
// Uso: N8N_BASE_URL=... N8N_API_KEY=... node correr_t43.mjs <estado t42.json> <estado t43.json> <salida.json> <etiqueta>
//        <variantes, p. ej. B,C,O3> <casos.json>... [--solo id1,id2] [--repetir N] [--pausa ms]
import fs from 'node:fs';

const args = process.argv.slice(2);
const opt = (k) => { const i = args.indexOf(k); if (i < 0) return null; const v = args[i + 1]; args.splice(i, 2); return v; };
const solo = opt('--solo');
const repetir = Number(opt('--repetir') || 1);
const pausa = Number(opt('--pausa') || 1200);
const [rutaT42, rutaT43, salida, etiqueta, variantesTxt, ...archivos] = args;
const estado = { ...JSON.parse(fs.readFileSync(rutaT42, 'utf8')), ...JSON.parse(fs.readFileSync(rutaT43, 'utf8')) };
const variantes = variantesTxt.split(',');
for (const v of variantes) if (!estado[v]) throw new Error(`no hay variante ${v}`);
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const casos = archivos.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).casos).filter((c) => !solo || solo.split(',').includes(c.id));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

async function enviar(v, sessionId, mensaje, fallo) {
	const t0 = Date.now();
	let status = 0, cuerpo = null, error = null, primer = null;
	try {
		const r = await fetch(`${base}/webhook/${estado[v].hook}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatInput: mensaje, sessionId, ...(fallo ? { _t42_fallo: fallo } : {}) }), signal: AbortSignal.timeout(180000) });
		status = r.status;
		const lector = r.body.getReader();
		const trozos = [];
		for (;;) {
			const { done, value } = await lector.read();
			if (done) break;
			if (primer === null && value && value.length) primer = Date.now() - t0;
			trozos.push(value);
		}
		const t = Buffer.concat(trozos.map((x) => Buffer.from(x))).toString('utf8');
		try { cuerpo = JSON.parse(t); } catch { cuerpo = { raw: t.slice(0, 2000) }; }
		if (Array.isArray(cuerpo)) cuerpo = cuerpo[0] || {};
	} catch (e) {
		error = String(e.message || e);
	}
	return { status, ms: Date.now() - t0, ms_primer: primer, cuerpo, error, inicio: t0, reintentos: 0 };
}

const turnos = [];
const inicioCorrida = Date.now();
let n = 0;
for (let rep = 0; rep < repetir; rep++) {
	for (const caso of casos) {
		const orden = variantes.map((_, i) => variantes[(i + n) % variantes.length]);
		n++;
		for (const v of orden) {
			let sesion = `t43-${etiqueta}-r${rep}-${v}-${caso.id}`;
			for (let i = 0; i < caso.turnos.length; i++) {
				const t = caso.turnos[i];
				if (t.sesion === 'nueva') sesion += '-nueva';
				const r = await enviar(v, sesion, t.m, t.fallo || null);
				turnos.push({ rep, caso: caso.id, familia: caso.familia, turno: i, motor: v, sesion, mensaje: t.m, fallo: t.fallo || null, ...r });
				process.stdout.write(`${v} ${caso.id}#${i} ${r.status} ${r.ms}ms${r.error ? ' ERROR ' + r.error : ''}\n`);
				await espera(pausa);
			}
		}
	}
}

async function api(p) {
	for (let k = 0; k < 4; k++) {
		const r = await fetch(`${base}/api/v1${p}`, { headers: { 'X-N8N-API-KEY': process.env.N8N_API_KEY } });
		if (r.ok) return r.json();
		await espera(2000);
	}
	throw new Error(`${p} falló`);
}
const sacar = (rd, nodo, i = 0) => rd[nodo]?.[i]?.data?.main?.[0]?.[0]?.json;
for (const v of variantes) {
	const id = estado[v].id;
	const ejec = [];
	let cursor = null;
	do {
		const pag = await api(`/executions?workflowId=${id}&includeData=true&limit=25${cursor ? '&cursor=' + cursor : ''}`);
		for (const e of pag.data) if (new Date(e.startedAt).getTime() >= inicioCorrida - 5000) ejec.push(e);
		cursor = pag.nextCursor;
		if (pag.data.length && new Date(pag.data[pag.data.length - 1].startedAt).getTime() < inicioCorrida - 5000) cursor = null;
	} while (cursor);
	for (const e of ejec) {
		const rd = e.data?.resultData?.runData || {};
		const wh = sacar(rd, rd.Webhook ? 'Webhook' : 'Webhook1');
		const body = wh?.body || {};
		const t = turnos.find((x) => x.motor === v && x.sesion === body.sessionId && x.mensaje === body.chatInput && !x.ejecucion);
		if (!t) continue;
		const tokens = { prompt: 0, completion: 0, total: 0, cache: null, razonamiento: null, llamadas: 0 };
		for (const [nombre, corridas] of Object.entries(rd)) {
			if (!/Chat Model/i.test(nombre)) continue;
			for (const c of corridas) {
				const tu = c.data?.ai_languageModel?.[0]?.[0]?.json?.tokenUsage || c.data?.ai_languageModel?.[0]?.[0]?.json?.tokenUsageEstimate;
				tokens.llamadas++;
				if (tu) { tokens.prompt += tu.promptTokens || 0; tokens.completion += tu.completionTokens || 0; tokens.total += tu.totalTokens || 0; }
			}
		}
		const u = sacar(rd, 'Intérprete')?.usage;
		if (u) {
			tokens.llamadas++;
			tokens.prompt += u.prompt_tokens || 0; tokens.completion += u.completion_tokens || 0; tokens.total += u.total_tokens || 0;
			tokens.cache = (u.prompt_tokens_details || {}).cached_tokens ?? null;
			tokens.razonamiento = (u.completion_tokens_details || {}).reasoning_tokens ?? null;
		}
		const nodos = Object.fromEntries(Object.entries(rd).map(([k, x]) => [k, x.reduce((a, c) => a + (c.executionTime || 0), 0)]));
		const parse = sacar(rd, 'Parse Intent JSON3');
		const unwrap = sacar(rd, 'Unwrap MCP Result');
		t.ejecucion = {
			id: e.id, estado: e.status, ms: new Date(e.stoppedAt) - new Date(e.startedAt), tokens, nodos,
			error: e.data?.resultData?.error?.message || null,
			parse: parse ? { isSearchReady: parse.isSearchReady, tool: parse.tool, params: parse.params, queryIntent: parse.queryIntent } : null,
			filas: unwrap ? { ids: (unwrap.rows || []).map((r) => Number(r.id)), toolError: unwrap.toolError || null, lugar: unwrap.lugar || null } : null,
			mcp: rd['Call MCP Empresas'] || rd['Call MCP'] ? true : false,
		};
	}
}
fs.writeFileSync(salida, JSON.stringify({ etiqueta, variantes, versiones: Object.fromEntries(variantes.map((v) => [v, estado[v].version])), inicio: inicioCorrida, fin: Date.now(), turnos }, null, 1));
console.log(`\n${turnos.length} turnos; con ejecución: ${turnos.filter((t) => t.ejecucion).length}`);
