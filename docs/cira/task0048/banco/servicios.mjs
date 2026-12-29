// TASK-0048 · servicios simulados del banco: modelo (guion por mensaje), buscador, configuración, registro y votos en memoria.
import { buscar, ficha } from './directorio.mjs';
import { delModelo, delBuscador } from './ejecutor.mjs';

/** Un guion describe la salida completa. Con dos lecturas a la vez, cada una devuelve solo su parte: el lector, lo documental; el intérprete, lo demás y qué dato se pregunta. */
const porLectura = (c, r) => {
	if (!r || typeof r !== 'object' || r.choices) return r;
	const sis = String(c.messages[0].content), { afirmaciones, falta, consultar, ...resto } = r;
	if (sis.startsWith('LECTOR DOCUMENTAL')) return { ...(afirmaciones ? { afirmaciones } : {}), ...(falta ? { falta } : {}) };
	return !sis.startsWith('Eres el intérprete') || /- afirmaciones:/.test(sis) || !(afirmaciones || falta || consultar) ? r : { ...resto, consultar: consultar || falta || ['esa información'] };
};
/** Registro y votos con las mismas reglas que el Worker de referencia (86d8a46, src/search-feedback.ts). */
export class Registro {
	constructor() { this.filas = new Map(); this.votos = []; }
	insertar(b) {
		const id = b.id ?? this.filas.size + 1;
		if (this.filas.has(id)) throw Object.assign(new Error('duplicate key value violates unique constraint "cira_search_log_pkey"'), { status: 500 });
		this.filas.set(id, structuredClone(b)); return { ok: true, id };
	}
	votar(v) {
		const f = this.filas.get(v.search_log_id);
		if (!f) return { status: 404, ok: false, error: 'búsqueda no encontrada' };
		if (v.empresa_id && !f.result_empresa_ids.includes(v.empresa_id)) return { status: 422, ok: false, error: 'la empresa no está en los resultados de esa búsqueda' };
		this.votos.push(v); return { status: 200, ok: true };
	}
	/** CiraEvaluationService::claimableLog de 4ded44a. */
	evaluable(log, sid) { const f = this.filas.get(log); return !!f && f.session_ref === sid; }
}

/** Lo mismo que hace el Worker con `comprobar`: textos de experiencias que mencionan la condición. No decide nada. */
const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const comprobar = (cs, e) => Object.fromEntries(cs.map((c) => [c.id, e.exps.filter(([d]) => c.textos.some((t) => llano(d).includes(t))).map(([texto, fecha]) => ({ fuente: 'experiencia', texto, fecha }))]).filter(([, v]) => v.length));

export function servicios({ modelo, empresas, fuentes = [], registro = new Registro(), barreras = {}, tablas = new Map(), extra = {}, documentos = () => [] }) {
	const llamadas = [];
	const espera = async (n) => { if (barreras[n]) await barreras[n]; };
	let ejecucion = 1000;
	const consultas = [];
	const mcp = async (c) => {
		llamadas.push(c.params); await espera('buscador');
		const { name, arguments: a } = c.params;
		const r = name === 'get_empresa' ? ficha(a, empresas) : buscar(a, empresas);
		// El mismo contrato que valida el buscador real (COMPROBAR_SCHEMA): fuera de él, la llamada falla.
		if (a.tema_proyecto && !(a.tema_proyecto.length >= 1 && a.tema_proyecto.length <= 12 && a.tema_proyecto.every((t) => t.trim().length >= 3 && t.trim().length <= 80))) throw new Error('tema_proyecto fuera de contrato: ' + JSON.stringify(a.tema_proyecto).slice(0, 200));
		if (a.comprobar && !(a.comprobar.length <= 12 && a.comprobar.every((c) => /^r\d{1,2}$/.test(c.id) && c.textos.length >= 1 && c.textos.length <= 8 && c.textos.every((t) => t.trim().length >= 2 && t.length <= 80)))) throw new Error('comprobar fuera de contrato: ' + JSON.stringify(a.comprobar).slice(0, 200));
		if (a.comprobar) for (const x of r.resultados || (r.id ? [r] : [])) x.comprobado = comprobar(a.comprobar, empresas.find((e) => String(e.id) === String(x.id)));
		return delBuscador(r);
	};
	return {
		llamadas, registro, tablas, consultas, idEjecucion: () => ++ejecucion,
		'/v1/chat/completions': async (c) => { llamadas.push({ name: 'modelo', cuerpo: c }); await espera('modelo'); const r = porLectura(c, modelo(c)); return r && r.choices ? r : delModelo(r); },
		'/mcp': mcp,
		'/cira-config/reglas': async () => ({ texto: '', conocimiento: { version: 'sintetica', fuentes } }),
		// Sin documentos por omisión: «vacío», que no es lo mismo que un fallo.
		'/cira-conocimiento/buscar': async (c) => { llamadas.push({ name: 'conocimiento', cuerpo: c }); return { fragmentos: documentos(c) }; },
		'/cira-conocimiento/consulta': async (c) => { consultas.push(c); return { ok: true }; },
		'/search-log': async (b) => { await espera('registro'); return registro.insertar(b); },
		antesDeTabla: async ({ nodo }) => { await espera(nodo); },
		...extra,
	};
}
export const texto = (r) => String(r?.output ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&aacute;/g, 'á').replace(/&eacute;/g, 'é').replace(/&iacute;/g, 'í').replace(/&oacute;/g, 'ó').replace(/&uacute;/g, 'ú').replace(/&ntilde;/g, 'ñ').replace(/&iquest;/g, '¿').replace(/&amp;/g, '&').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
export const tarjetas = (r) => [...new Set([...String(r?.output ?? '').matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];
export const registroDe = (r) => Number((String(r?.output ?? '').match(/data-log="(\d+)"/) || [])[1] || 0);
