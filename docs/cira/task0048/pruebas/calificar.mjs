// TASK-0048 · califica una corrida de `en_vivo.mjs` con las expectativas fijadas en el lote reservado, sin interpretarlas de nuevo.
// Uso: node calificar.mjs <corrida.json>[,<otra.json>…] [--detalle] [--casos=reservado.json]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from '../banco/directorio.mjs'; import { SINTETICOS } from '../banco/conocimiento.mjs';
const aqui = path.dirname(fileURLToPath(import.meta.url)), o = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, '').split('='))), casos = new Map(JSON.parse(fs.readFileSync(o.casos || path.join(aqui, '../casos/reservado.json'))).casos.map((c) => [c.id, c]));
const nombre = new Map([...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL].map((e) => [e.id, e.nombre])), url = new Map(SINTETICOS.map((d) => [d.id, d.url]));
export const visible = (h) => String(h ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|div|li|tr|h\d)>/g, ' ¶ ').replace(/<[^>]+>/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();
export const tarjetas = (h) => [...new Set([...String(h ?? '').matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];
// Decir que un dato no está: la negación o la reserva y el dato, en la misma oración.
const RESERVA = /no (?:lo |la |se )?(?:encuentr|encontr|teng|tienen|puedo|pude|figura|aparece|consta|indica|especific|declara|est[áa])|sin confirmar|conf[ií]rma|no hay (?:dato|informaci)|can(?:'|no)t|don't have|could not|not (?:find|found|listed)/i;
export function califica(x, e) {
	const h = x.final?.output, t = visible(h), ids = tarjetas(h), ns = ids.map((i) => nombre.get(i) || String(i)), malo = [];
	if (!x.final) return ['sin respuesta: ' + (x.error || x.estado)];
	if (e.accion && x.dentro && !e.accion.includes(x.dentro.accion)) malo.push(`acción ${x.dentro.accion}`);
	for (const c of e.cita || []) if (!String(h).includes(url.get(c))) malo.push('sin cita de ' + c);
	for (const r of e.debe || []) if (!new RegExp(r, 'i').test(t)) malo.push('falta en el texto: ' + r);
	for (const r of e.nodebe || []) if (new RegExp(r, 'i').test(t)) malo.push('no debía decir: ' + r);
	if (e.falta && !t.split(/(?<=[.?!])\s|¶/).some((o) => RESERVA.test(o) && new RegExp(e.falta, 'i').test(o))) malo.push('no dice que no tiene: ' + e.falta);
	if (e.sin_tarjetas && ids.length) malo.push('mostró tarjetas'); if (e.tarjetas && !ids.length) malo.push('sin tarjetas');
	if (e.tarjetas) { const sobra = ns.filter((n) => !e.tarjetas.some((k) => n.includes(k))); if (sobra.length) malo.push('tarjetas ajenas: ' + sobra.join(', ')); }
	if (e.primera && !(ns[0] || '').includes(e.primera)) malo.push('primera: ' + (ns[0] || 'ninguna')); return malo;
}
if (process.argv[1]?.endsWith('calificar.mjs')) {
	const R = process.argv[2].split(',').flatMap((f) => JSON.parse(fs.readFileSync(f))), T = {}, F = {}, q = (a, p) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? (a[Math.min(a.length - 1, Math.floor(a.length * p))] / 1000).toFixed(1) : '–'; };
	for (const x of R) { const c = casos.get(x.caso); x.malo = califica(x, c.turnos[x.turno].espera); const d = c.turnos[x.turno].espera, b = (T[x.v] ??= { n: 0, ok: 0, util: [], fin: [], docs: [], bus: [], cita: [0, 0], falta: [0, 0] }); b.n++; b.ok += !x.malo.length; b.fin.push(x.ms); b.util.push(x.avance_ms ?? x.ms); (x.dentro?.accion === 'buscar' ? b.bus : b.docs).push(x.ms);
		if (d.cita) { b.cita[1]++; b.cita[0] += !x.malo.some((m) => m.startsWith('sin cita')); } if (d.falta) { b.falta[1]++; b.falta[0] += !x.malo.some((m) => m.startsWith('no dice')); }
		for (const f of c.familias) { const g = ((F[f] ??= {})[x.v] ??= [0, 0]); g[1]++; g[0] += !x.malo.length; } }
	console.log('| Versión | Turnos | Correctos | Con la cita debida | Dice qué falta | Primer contenido p50 / p90 | Final p50 / p90 | Final con empresas p50 | Final sin empresas p50 |\n|---|---|---|---|---|---|---|---|---|');
	for (const v in T) { const b = T[v]; console.log(`| ${v} | ${b.n} | ${b.ok} (${Math.round(100 * b.ok / b.n)} %) | ${b.cita.join('/')} | ${b.falta.join('/')} | ${q(b.util, .5)} / ${q(b.util, .9)} s | ${q(b.fin, .5)} / ${q(b.fin, .9)} s | ${q(b.bus, .5)} s | ${q(b.docs, .5)} s |`); }
	const vs = Object.keys(T); console.log(`\n| Familia | ${vs.join(' | ')} |\n|---|${vs.map(() => '---|').join('')}`); for (const f of Object.keys(F).sort()) console.log(`| ${f} | ${vs.map((v) => (F[f][v] || []).join('/')).join(' | ')} |`);
	if ('detalle' in o) for (const x of R.filter((x) => x.malo.length && x.v !== 'REF').sort((a, b) => (a.caso + a.v < b.caso + b.v ? -1 : 1))) console.log(`\n${x.v} ${x.caso}#${x.turno} «${x.m}» → ${x.malo.join(' | ')}\n   ${visible(x.final?.output).slice(0, 330)}`);
}
