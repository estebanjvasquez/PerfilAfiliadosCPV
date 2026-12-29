// TASK-0048 · banco local. Ejecuta un flujo de n8n YA ENSAMBLADO (el JSON exportado o el que arma el constructor) sin n8n y sin red:
// corre los nodos de código tal cual y simula modelo, buscador, configuración, registro y tablas. Sirve para reproducir turnos y
// para poner barreras en las escrituras. No sustituye la prueba en n8n real (`banco/n8n_real.mjs`).
//   const f = new Flujo(wf, servicios); const t = f.turno({ chatInput, sessionId }, { entrada: 'Webhook' });
//   await t.respuesta  → lo que recibe el cliente;  await t.fin → { corridas, errores } cuando acaba también lo posterior a responder.
import { randomUUID } from 'node:crypto';

const AsyncFunction = (async () => {}).constructor;
const compiladas = new Map();
const compila = (args, cuerpo, asincrona) => {
	const k = args.join() + '|' + asincrona + '|' + cuerpo;
	if (!compiladas.has(k)) compiladas.set(k, new (asincrona ? AsyncFunction : Function)(...args, cuerpo));
	return compiladas.get(k);
};
const ARGS = ['$', '$input', '$json', '$getWorkflowStaticData', '$workflow', '$execution', '$runIndex'];

export class Tabla {
	constructor() { this.filas = []; }
	static cumple(f, conds, modo) { const r = conds.map((c) => { const a = f[c.keyName], b = c.keyValue; return { eq: String(a) === String(b), lte: Number(a) <= Number(b), lt: Number(a) < Number(b) }[c.condition]; }); return modo === 'anyCondition' ? r.some(Boolean) : r.every(Boolean); }
}

export class Flujo {
	constructor(wf, servicios = {}) {
		this.wf = wf; this.s = servicios; this.estatico = {}; this.tablas = servicios.tablas || new Map();
		this.nodos = new Map(wf.nodes.map((n) => [n.name, n]));
	}
	tabla(id) { if (!this.tablas.has(id)) this.tablas.set(id, new Tabla()); return this.tablas.get(id); }
	turno(body, { entrada = 'Webhook' } = {}) {
		const corridas = {}, errores = [], eventos = []; let responder;
		const respuesta = new Promise((r) => { responder = r; });
		const id = String(this.s.idEjecucion ? this.s.idEjecucion() : randomUUID());
		const ctx = { corridas, errores, eventos, id, vivo: this.nodos.get(entrada).parameters.responseMode === 'streaming', responder, t0: Date.now() };
		const fin = (async () => { await this.correr(entrada, [{ json: { body, headers: {}, query: {} } }], ctx); responder({ sinRespuesta: true }); return ctx; })();
		fin.catch(() => responder({ sinRespuesta: true }));
		return { respuesta, fin, eventos, id };
	}
	ambito(items, ctx) {
		const de = (nombre) => { const x = ctx.corridas[nombre]; if (!x) throw new Error(`Node '${nombre}' hasn't been executed`); return { first: () => x[0], all: () => x, item: x[0], last: () => x[x.length - 1] }; };
		const input = { first: () => items[0], all: () => items, item: items[0], last: () => items[items.length - 1] };
		return [de, input, items[0] && items[0].json, () => this.estatico, { id: this.wf.id || 'local' }, { id: ctx.id }, (ctx.vueltas?.[ctx.actual] || 1) - 1];
	}
	valor(v, items, ctx) {
		if (typeof v === 'string' && v.startsWith('=')) {
			const m = v.slice(1).match(/^\{\{([\s\S]*)\}\}$/);
			if (m) return compila(ARGS, `return (${m[1]});`, false)(...this.ambito(items, ctx));
			return v.slice(1).replace(/\{\{([\s\S]*?)\}\}/g, (_, e) => compila(ARGS, `return (${e});`, false)(...this.ambito(items, ctx)));
		}
		if (Array.isArray(v)) return v.map((x) => this.valor(x, items, ctx));
		if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.valor(x, items, ctx)]));
		return v;
	}
	async correr(nombre, items, ctx) {
		const n = this.nodos.get(nombre), t = Date.now();
		let salidas; (ctx.vueltas ||= {})[nombre] = (ctx.vueltas[nombre] || 0) + 1; ctx.actual = nombre; if (n.executeOnce) items = items.slice(0, 1);
		try {
			salidas = await this.nodo(n, items, ctx);
		} catch (e) {
			ctx.errores.push({ nodo: nombre, error: e.message });
			if (n.onError !== 'continueRegularOutput') throw Object.assign(e, { nodo: nombre });
			salidas = [[{ json: { error: { message: e.message } } }]];
		}
		if (n.alwaysOutputData && !salidas[0]?.length) salidas[0] = [{ json: {} }];
		ctx.corridas[nombre] = salidas.find((s) => s?.length) || [];
		(ctx.tiempos ||= []).push([nombre, Date.now() - t]);
		const con = (this.wf.connections[nombre] || {}).main || [];
		for (let i = 0; i < con.length; i++) {
			if (!salidas[i]?.length) continue;
			// Orden v1 de n8n: por rama, de arriba abajo y de izquierda a derecha según la posición en el lienzo.
			const destinos = [...(con[i] || [])].sort((a, b) => { const p = this.nodos.get(a.node).position, q = this.nodos.get(b.node).position; return p[1] - q[1] || p[0] - q[0]; });
			for (const d of destinos) await this.correr(d.node, salidas[i], ctx);
		}
	}
	async nodo(n, items, ctx) {
		const p = n.parameters, tipo = n.type.replace(/^.*\./, '');
		if (tipo === 'webhook') return [items];
		if (tipo === 'code') {
			// Nodos que juntan varios pasos: el banco anota lo que devolvió cada paso, para poder comprobarlo.
			const f = compila(ARGS, p.jsCode.replace('}, _n = {};', '}, _n = ($execution._pasos = {});'), true), amb = this.ambito(items, ctx);
			let r;
			if (p.mode === 'runOnceForEachItem') { r = []; for (const it of items) r.push(await f(...this.ambito([it], ctx))); } else r = await f(...amb);
			for (const [k, v] of Object.entries(amb[5]._pasos || {})) if (k !== n.name) ctx.corridas[k] = v;
			r = Array.isArray(r) ? r : r ? [r] : [];
			return [JSON.parse(JSON.stringify(r.map((x) => (x && x.json !== undefined ? { json: x.json } : { json: x }))))];
		}
		if (tipo === 'wait') { await new Promise((ok) => setTimeout(ok, this.s.sinPausas ? 0 : p.amount * 1000)); return [items]; }
		if (tipo === 'if') {
			const c = p.conditions.conditions[0], a = this.valor(c.leftValue, items, ctx), b = this.valor(c.rightValue, items, ctx);
			const ok = c.operator.operation === 'true' ? !!a && a !== 'false' : c.operator.operation === 'equals' ? Number(a) === Number(b) : (() => { throw new Error('operador no simulado ' + c.operator.operation); })();
			return ok ? [items, []] : [[], items];
		}
		if (tipo === 'httpRequest') {
			const uno = async (it) => {
				const url = this.valor(p.url, [it], ctx), cuerpo = p.jsonBody ? JSON.parse(this.valor(p.jsonBody, [it], ctx)) : null;
				const servicio = this.s[new URL(url).pathname];
				if (!servicio) throw new Error('sin servicio simulado para ' + new URL(url).pathname);
				const intentos = n.retryOnFail ? n.maxTries || 3 : 1;
				for (let k = 1; ; k++) {
					try { const r = await servicio(cuerpo, { nodo: n.name, ctx, timeout: Number(this.valor(p.options?.timeout ?? 300000, [it], ctx)), url }); return { json: p.options?.response?.response?.responseFormat === 'text' ? { data: typeof r === 'string' ? r : JSON.stringify(r) } : r }; } catch (e) { if (k >= intentos) { if (n.onError === 'continueRegularOutput') { ctx.errores.push({ nodo: n.name, error: e.message }); return { json: { error: { message: e.message } } }; } throw e; } }
				}
			};
			// Varios elementos en un nodo HTTP: n8n los envía juntos.
			return [await Promise.all(items.map(uno))];
		}
		if (tipo === 'dataTable') {
			const t = this.tabla(p.dataTableId.value);
			if (this.s.antesDeTabla) await this.s.antesDeTabla({ nodo: n.name, ctx });
			const conds = this.valor(p.filters.conditions, items, ctx);
			const halladas = t.filas.filter((f) => Tabla.cumple(f, conds, p.matchType));
			if (p.operation === 'get') return [halladas.slice(0, p.limit || 50).map((f) => ({ json: { ...f } }))];
			if (p.operation === 'deleteRows') { t.filas = t.filas.filter((f) => !halladas.includes(f)); return [halladas.map((f) => ({ json: f }))]; }
			const v = this.valor(p.columns.value, items, ctx);
			if (p.operation === 'upsert') { if (halladas.length) halladas.forEach((f) => Object.assign(f, v)); else t.filas.push({ ...v }); return [[{ json: { ...v } }]]; }
			throw new Error('operación de tabla no simulada ' + p.operation);
		}
		if (tipo === 'respondToWebhook') {
			const cuerpo = this.valor(p.responseBody, items, ctx);
			const ev = { nodo: n.name, t: Date.now() - ctx.t0, cuerpo: typeof cuerpo === 'string' ? cuerpo : JSON.parse(JSON.stringify(cuerpo)) };
			if (ctx.vivo && p.options?.enableStreaming) { ctx.eventos.push(ev); if (this.s.alTransmitir) this.s.alTransmitir(ev, ctx); }
			if (!ctx.vivo && !ctx.respondio) { ctx.respondio = true; ctx.responder(ev.cuerpo); }
			return [items];
		}
		if (tipo === 'executeWorkflow') { if (this.s.subflujo) await this.s.subflujo(items, ctx); return [items]; }
		throw new Error('nodo no simulado: ' + n.type);
	}
}

/** Respuesta del modelo en el formato de chat/completions. */
export const delModelo = (o) => ({ choices: [{ message: { content: typeof o === 'string' ? o : JSON.stringify(o) } }], usage: { prompt_tokens: 0, completion_tokens: 0 }, model: 'simulado' });
/** Respuesta del buscador en el formato MCP. */
export const delBuscador = (o) => 'event: message\ndata: ' + JSON.stringify({ jsonrpc: '2.0', id: 1, result: { content: [{ type: 'text', text: JSON.stringify(o) }] } }) + '\n\n';
