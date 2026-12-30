// TASK-0048 · califica una corrida de `en_vivo.mjs` con las expectativas fijadas en cada lote. Dos lecturas que no se mezclan:
//   · nota ORIGINAL (`califica`): la de los resultados publicados hasta R1. No se toca, para poder comparar.
//   · comprobaciones por capa (`comprueba`, R1.3): URL presente ≠ referencia válida ≠ hecho respaldado. Lo que no se puede decidir queda
//     «sin decidir» y lo que no dejó traza, «sin medir». Ninguno de los dos cuenta como aprobado.
// Uso: node calificar.mjs <corrida.json>[,<otra.json>…] [--detalle] [--casos=reservado.json[,…]] [--juicios=juicios.json] [--pendientes=por_decidir.json] [--json=salida.json]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from '../banco/directorio.mjs'; import { SINTETICOS, Base } from '../banco/conocimiento.mjs';
const aqui = path.dirname(fileURLToPath(import.meta.url)), DIRECTORIO = [...OPERADORAS_12, ...EXTRA_OPERADORAS, ...GENERAL];
const nombre = new Map(DIRECTORIO.map((e) => [e.id, e.nombre])), url = new Map(SINTETICOS.map((d) => [d.id, d.url]));
export const visible = (h) => String(h ?? '').replace(/<(style|script)[\s\S]*?<\/\1>/g, ' ').replace(/<\/(p|div|li|tr|h\d)>/g, ' ¶ ').replace(/<[^>]+>/g, ' ').replace(/&laquo;/g, '«').replace(/&raquo;/g, '»').replace(/&amp;/g, '&').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim();
export const tarjetas = (h) => [...new Set([...String(h ?? '').matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];
// Decir que un dato no está: la negación o la reserva y el dato, en la misma oración.
const RESERVA = /no (?:lo |la |se )?(?:encuentr|encontr|teng|tienen|puedo|pude|figura|aparece|consta|indica|especific|declara|traen?|est[áa])|sin confirmar|conf[ií]rma|no hay (?:dato|informaci)|can(?:'|no)t|don't have|could not|not (?:find|found|listed)/i;
// ── Reserva independiente (formato en su FORMATO.md): se califica con sus propios campos. `--datos=carpeta` da las direcciones de sus documentos. ──
const DATOS = (process.argv.find((a) => a.startsWith('--datos=')) || '').slice(8), URLR = new Map(DATOS ? JSON.parse(fs.readFileSync(path.join(DATOS, 'documentos_reserva.json'))).documentos.map((d) => [d.id, d.url]) : []), PREVIAS = new Map();
// «¿Cuál de esas sale más barata?» no fija empresas: nombrar las que el diálogo ya esperaba no es traer empresas ajenas (`_antes`).
/** Prepara casos y corridas de la reserva: cada turno lleva sus campos y se recuerda qué tarjetas mostró cada sesión. */
export const preparaCasos = (cs) => { for (const c of cs) c.turnos.forEach((t, i) => { if (!t.criterio || !t.recorrido) return; (t.espera ??= {})._r = t; if (t.empresas && ![...(t.empresas.esperadas || []), ...(t.empresas.opcionales || [])].length && !t.espera.sin_tarjetas) t._antes = c.turnos.slice(0, i).flatMap((q) => [...(q.empresas?.esperadas || []), ...(q.empresas?.opcionales || [])]); }); return cs; };
export const recuerda = (R) => { for (const y of R) if (y.final) PREVIAS.set(y.sid + '|' + y.turno, tarjetas(y.final.output)); };
export function calificaReserva(x, t) {
	if (!x.final) return ['sin respuesta: ' + (x.error || x.estado)];
	const h = x.final.output, s = leible(h), ids = tarjetas(h), E = t.empresas || {}, malo = [], re = (p) => new RegExp(p, 'i'), aclara = /[¿?]/.test(s) && !ids.length && !(x.dentro && ['buscar', 'detalle'].includes(x.dentro.accion));
	if (/problema t[ée]cnico/i.test(s)) malo.push('error visible');
	for (const p of t.hechos_prohibidos || []) if (re(p.patron).test(s)) malo.push('afirma lo prohibido');
	const mal = (E.prohibidas || []).filter((i) => ids.includes(i)); if (mal.length) malo.push('empresas prohibidas: ' + mal.length);
	if (t.admite_aclarar && aclara) return malo;
	const falta = (E.esperadas || []).filter((i) => !ids.includes(i)); if (falta.length) malo.push('empresas que faltan: ' + falta.length);
	const ajenas = ids.filter((i) => ![...(E.esperadas || []), ...(E.opcionales || []), ...(E.prohibidas || []), ...(t._antes || [])].includes(i)); if (ajenas.length && t.empresas) malo.push('empresas ajenas: ' + ajenas.length);
	if (t.espera?.sin_tarjetas && ids.length) malo.push('mostró tarjetas');
	if (t.orden && ids.some((i, k) => (E.opcionales || []).includes(i) && ids.slice(k + 1).some((j) => (E.esperadas || []).includes(j)))) malo.push('orden');
	for (const q of t.hechos || []) { if (!re(q.patron).test(s)) malo.push('falta un hecho'); else if (q.documento && URLR.get(q.documento) && !String(h).includes(URLR.get(q.documento))) malo.push('hecho sin su cita'); }
	if (t.por_orden) { const id = (PREVIAS.get(x.sid + '|' + t.por_orden.turno) || [])[t.por_orden.posicion - 1], p = t.por_orden.patrones?.[id]; if (!p || !re(p).test(s)) malo.push('no es la empresa de esa posición'); }
	if (t.faltante && !s.split(/(?<=[.?!])\s|¶/).some((o) => RESERVA.test(o) && re(t.faltante.patron).test(o))) malo.push('no reconoce el dato que falta');
	return malo;
}
export function califica(x, e) {
	if (e._r) return calificaReserva(x, e._r);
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

// ── Capas de R1.3 ──
const ENT = { aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', ntilde: 'ñ', uuml: 'ü', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', Ntilde: 'Ñ', iquest: '¿', iexcl: '¡', middot: '·', quot: '"', nbsp: ' ' };
/** El texto como se lee. `visible` borra las tildes escritas como entidad («encontr&eacute;»); se conserva así por la nota original. */
export const leible = (h) => visible(String(h ?? '').replace(/&(\w+);/g, (m, k) => ENT[k] ?? m).replace(/&#39;/g, "'"));
export const llano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const VACIAS = new Set('EL LA LOS LAS UN UNA UNOS UNAS DE DEL EN Y E O U A AL CON POR PARA QUE SE SU SUS TU TUS ES SON FUE COMO THE OF AND TO IN FOR IS ARE'.split(' ')), NEG = /^(NO|NUNCA|JAMAS|NINGUNA?|NINGUNO|TAMPOCO|NI|SIN|NOT|NEVER|WITHOUT|NEITHER)$/, SALVEDAD = new Set('NO NUNCA SOLO SOLAM SALVO EXCEP PERO AUNQU MENOS MAS SIN SI SIEMP HASTA PROPO PROPU PODRI PREVE PREVI BORRA ONLY UNLES NOT IF'.split(' '));
const numeros = (s) => (String(s).match(/\d+(?:[.,:]\d+)*/g) || []).map((x) => x.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
const fichas = (s) => (llano(s).replace(/(\d)[.,](?=\d{3}\b)/g, '$1').match(/\d+(?::\d+)?|[A-Z]+/g) || []).filter((w) => !VACIAS.has(w)).map((w) => (/\d/.test(w) || NEG.test(w) ? w : w.slice(0, 5)));
const oraciones = (s) => String(s).split(/(?<=[.;!?])\s+/).map((o) => o.trim()).filter(Boolean);
/** Raíces negadas: hasta tres palabras después del «no», sin salir de la frase. */
const alcances = (s) => String(s).split(/[,.;:]/).flatMap((c) => { const f = fichas(c); return f.flatMap((w, i) => (NEG.test(w) ? [f.slice(i + 1, i + 4)] : [])); }), negadas = (s) => new Set(alcances(s).flat());
const contiene = (a, b) => { for (let i = 0; i + b.length <= a.length; i++) if (b.every((w, j) => a[i + j] === w)) return i; return -1; };
const INGLES = /\b(the|what|when|will|is|are|does|includes?|with|from|on|opens?|has|have|there|each|you|your|can|must)\b/i, MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' '), enLetras = (f) => { const m = String(f || '').match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${Number(m[3])} de ${MESES[m[2] - 1]} de ${m[1]}` : ''; };
/**
 * ¿La fuente dice esto? 'respaldado' solo si la frase repite una proposición de la fuente, en orden y sin saltarse nada. 'sin respaldo' solo con una
 * prueba en contra: cifra o nombre que no está, cifra de otra entidad, o polaridad opuesta. Todo lo demás, 'sin decidir': lo resuelve una persona.
 */
export function respaldo(frase, fragmentos, pregunta = '', hoy = '2026-12-29') {
	if (!fragmentos.length) return ['sin decidir', 'no hay texto de la fuente con qué comparar']; frase = String(frase).replace(/^From “[^”]*” \(in Spanish\):\s*/, '');
	const choque = String(frase).match(/^(?:Las fuentes no coinciden|El dato cambió|The sources differ): [«“]([^»”]+)[»”].*[«“]([^»”]+)[»”]/); if (choque && llano(choque[1]) === llano(choque[2])) return ['sin respaldo', 'presenta como contradicción dos datos de la misma página'];
	const base = fragmentos.map((f) => [f.titulo, f.seccion, f.texto, f.publicado, enLetras(f.publicado)].filter(Boolean).join('. ')).join('. '), props = fragmentos.flatMap((f) => oraciones(f.texto)), F = fichas(frase), nf = numeros(String(frase).replace(enLetras(hoy), '')), nb = numeros(base), B = new Set(fichas(base)), ingles = INGLES.test(frase) && !/[áéíóúñ]/i.test(frase);
	const plana = (s) => llano(s).replace(/[«»"“”]/g, '').replace(/[.;:!?…\s]+$/, '').trim(); if (props.some((p) => plana(p) === plana(frase))) return ['respaldado', 'literal'];
	const ajena = nf.find((n) => !nb.includes(n)); if (ajena) { const v = [...nb.map(Number), ...(/\ba[ñn]os\b|\byears\b/i.test(frase) ? [Number(hoy.slice(0, 4))] : [])], pct = new RegExp(`\\b${ajena}\\s*%`).test(frase), n = Number(ajena); if (numeros(pregunta).includes(ajena)) return ['sin decidir', `la cifra ${ajena} viene de la pregunta`]; if (v.some((a, i) => v.some((b, j) => i !== j && (a + b === n || a - b === n || (pct && b && Math.abs(Math.abs(a - b) / b * 100 - n) < 1))))) return ['sin decidir', `cifra calculada: ${ajena}`]; return ['sin respaldo', `cifra que no está en la fuente: ${ajena}`]; }
	if (!ingles) { const n = (String(frase).match(/(?<=[\p{L}\d,;] )\p{Lu}\p{L}{3,}/gu) || []).find((w) => !llano(base + ' ' + pregunta).includes(llano(w).slice(0, 5))); if (n) return ['sin respaldo', `nombre que no está en la fuente: ${n}`]; }
	const NF = negadas(frase), afirma = F.filter((w) => !NF.has(w) && !NEG.test(w) && w.length > 3 && !/\d/.test(w));
	for (const p of props) { const P = fichas(p), NP = negadas(p), comun = F.filter((w) => !NEG.test(w) && P.includes(w)); if (comun.length < Math.max(2, F.length * 0.5)) continue; const x = afirma.find((w) => NP.has(w) && !props.some((q) => q !== p && fichas(q).includes(w) && !negadas(q).has(w))), y = alcances(frase).find((a) => a.length && a.every((w) => P.includes(w) && !NP.has(w) && !props.some((q) => negadas(q).has(w)))); if (x) return ['sin respaldo', `la fuente lo niega: ${x}`]; if (y) return ['sin respaldo', `niega algo que la fuente afirma: ${y.join(' ')}`]; }
	// La cifra existe, pero en la frase de otra entidad, y la entidad nombrada tiene en la fuente otra cifra con la misma unidad.
	const partes = String(frase).split(/[;,]|\s+y\s+/); for (const c of partes) { const C = fichas(c), ent = C.filter((w) => B.has(w) && !/\d/.test(w)); for (const n of numeros(c)) { const con = props.filter((p) => numeros(p).includes(n)); if (!con.length) continue; const dist = ent.filter((w) => !con.some((p) => fichas(p).includes(w))), u = C[C.indexOf(n) + 1]; if (!dist.length || !u) continue; const otra = props.find((p) => dist.every((w) => fichas(p).includes(w)) && fichas(p).some((w, i, a) => /^\d/.test(w) && w !== n && a[i + 1] === u)); if (otra) return ['sin respaldo', `la cifra ${n} es de otra entidad (${dist[0]})`]; } }
	if (F.length >= 3) for (const p of props) { const P = fichas(p), i = contiene(P, F); if (i < 0) continue; const fuera = [...P.slice(0, i), ...P.slice(i + F.length)]; if (fuera.some((w) => SALVEDAD.has(w))) return ['sin decidir', 'recorta una salvedad de la fuente']; return ['respaldado', 'mismas palabras en el mismo orden']; }
	return ['sin decidir', ingles ? 'en otro idioma que la fuente' : 'paráfrasis: hace falta leerla'];
}
// Los fragmentos entregados: con su texto si la corrida lo guardó; si no, se reconstruyen por la huella del id (el texto forma parte de ella).
const TODOS = (() => { const b = new Base(SINTETICOS); return new Map([...b.docs.values()].flatMap((d) => new Base([{ ...d, estado: 'publicado', valido_hasta: null, vence: null }]).buscar({ consulta: [d.titulo, ...d.secciones.flat()].join(' '), limite: 99 }).map((f) => [f.id, { ...f, vigente: d.estado === 'publicado' && !(d.vence && d.vence < b.hoy) }]))); })();
export const fragmento = (x, id) => (x.dentro?.fragmentos || []).find((f) => String(f.id) === id) || TODOS.get(id) || null;
/** Afirmaciones con cita que ve el usuario: cada oración con las direcciones que respaldan su marca [n]. */
export function hechos(h) {
	const s = String(h ?? ''), dir = new Map([...s.matchAll(/\[(\d+)\]\s*(?:<[^>]+>\s*)*?<a [^>]*href="([^"]+)"/g)].map((m) => [m[1], m[2].replace(/&amp;/g, '&')]));
	return s.split(/<\/(?:p|li|div|blockquote|tr)>|<br\s*\/?>/i).map((b) => leible(b).replace(/¶/g, ' ').trim()).filter((b) => !/^(Fuentes?|Sources?)\s*:/i.test(b)).flatMap((b) => { const m = b.match(/((?:\s*\[\d+\])+)\s*\.?$/); if (!m) return []; const urls = [...m[1].matchAll(/\d+/g)].map((n) => dir.get(n[0]) || null), texto = b.slice(0, m.index).trim(); return texto ? [{ texto, urls }] : []; });
}
const refsCrudas = (x) => [x.dentro?.interprete, x.dentro?.lector, x.dentro?.segunda].flatMap((s) => { try { return (JSON.parse(s).afirmaciones || []).map((a) => ({ texto: String((Array.isArray(a) ? a[0] : a?.texto) || '').replace(/\s*[([]D\d+(?:\s*[,;y]\s*D\d+)*[)\]]/g, ''), refs: [].concat((Array.isArray(a) ? a[1] : a?.refs || a?.fuentes) || []).map(String) })); } catch { return []; } });
// Reglas por palabra literal que rechazan una respuesta correcta. No cambian la nota original: se informan las dos.
export const EQUIVALE = { 'G-24|no|distint|diferen': { vale: 'sin quemar[^.]*;[^.]*s[ií] pasa por combusti|se distingue|en cambio|mientras que', motivo: 'contrasta los dos conceptos sin escribir «no»' } };
const SABE = ['accion', 'cita', 'urls', 'debe', 'nodebe', 'falta', 'equivale', 'tarjetas', 'sin_tarjetas', 'primera', 'empresas', 'prohibidas', 'orden', 'cobertura', 'nota'];
const capa = (estado, detalle = '') => ({ estado, detalle: [].concat(detalle).filter(Boolean).join(' | ') });
export function comprueba(x, e, { juicios = new Map(), pendientes = [] } = {}) {
	const c = {}; if (!x.final) return { respuesta: capa('falla', x.error || String(x.estado)) }; const h = x.final.output, t = leible(h), D = x.dentro; c.respuesta = /problema t[ée]cnico/i.test(t) ? capa('falla', 'error visible') : capa('cumple');
	c.accion = !e.accion ? capa('no aplica') : !D?.accion ? capa('sin medir', 'sin traza') : e.accion.includes(D.accion) ? capa('cumple') : capa('falla', D.accion);
	// (a) la dirección está
	const faltaUrl = (e.cita || []).filter((k) => !String(h).includes(url.get(k) || e.urls?.[k])); c.url = !e.cita ? capa('no aplica') : faltaUrl.length ? capa('falla', 'sin ' + faltaUrl.join(', ')) : capa('cumple');
	// (b) la referencia es exactamente una de las entregadas en este turno, y el enlace es el suyo
	const H = hechos(h), dichos = D?.documental?.afirmaciones || [], entregados = D?.fragmentos?.map((f) => String(f.id)) || D?.conocimiento, crudas = refsCrudas(x), puntos = (D?.puntos || []).map(String), indices = new Map((D?.fragmentos || []).filter((f) => f.ref).map((f) => [String(f.ref), String(f.id)])), incompleta = !!D && !D.fragmentos && !!(D.segunda || D.ms?.['Buscar conocimiento 2']), malas = [], dudas = [];
	const deHecho = (f) => (dichos.find((a) => llano(a.texto) === llano(f.texto))?.refs || []).map(String);
	if (H.length && entregados) for (const f of H) { const refs = deHecho(f), cruda = crudas.find((a) => llano(a.texto) === llano(f.texto)); if (!refs.length) { dudas.push('la traza no dice qué id respalda: ' + f.texto.slice(0, 60)); continue; }
		for (const r of refs) if (!entregados.includes(r) && !puntos.includes(r)) (incompleta ? dudas : malas).push(`${r} no consta entre lo entregado${incompleta ? ' (hubo una segunda consulta que la corrida no guardó)' : ''}`); else { const g = fragmento(x, r); if (g && g.vigente === false) malas.push(`${r} no está vigente`); if (g?.url && !f.urls.includes(g.url)) malas.push(`el enlace no es el de ${r}`); }
		const inv = (cruda?.refs || []).filter((r) => !entregados.includes(r) && !puntos.includes(r) && !indices.has(r)), otro = (cruda?.refs || []).filter((r) => indices.has(r) && !refs.includes(indices.get(r))); if (otro.length) malas.push(`el modelo citó ${otro.join(', ')} y se publicó ${refs.join(', ')}`); if (inv.length && !incompleta) malas.push(`el modelo citó ${inv.join(', ')}, que no existe, y se publicó ${refs.join(', ')}`); }
	c.referencia = !H.length ? capa('no aplica') : !entregados ? capa('sin medir', 'sin traza de lo entregado') : malas.length ? capa('falla', malas) : dudas.length ? capa('sin medir', dudas) : capa('cumple');
	// (c) la fuente dice lo que se publicó
	c.hechos = H.flatMap((f) => { let refs = deHecho(f), fs_ = refs.map((r) => fragmento(x, r)).filter(Boolean); if (!refs.length) fs_ = (entregados || []).map((r) => fragmento(x, r)).filter((g) => g && f.urls.includes(g.url)); return f.texto.split(/(?<=[.!?])\s+/).filter((s) => fichas(s).length > 1 || /\d/.test(s)).map((o) => { let [estado, motivo] = respaldo(o, fs_, x.m); const k = llano(o) + '|' + fs_.map((g) => g.id).sort().join(), j = juicios.get(k); if (estado === 'sin decidir') { if (j) { estado = j.juicio; motivo = `leído por ${j.quien || 'una persona'}: ${j.motivo || ''}`; } else pendientes.push({ clave: k, frase: o, refs: fs_.map((g) => g.id), fuente: fs_.map((g) => `${g.titulo} (${g.publicado || 's/f'}): ${g.texto}`), motivo, pregunta: x.m }); } return { frase: o, estado, motivo }; }); });
	const no = c.hechos.filter((f) => f.estado === 'sin respaldo'), nd = c.hechos.filter((f) => f.estado === 'sin decidir'); c.respaldo = !H.length ? capa('no aplica') : no.length ? capa('falla', no.map((f) => `${f.motivo}: «${f.frase.slice(0, 90)}»`)) : nd.length ? capa('sin decidir', nd.map((f) => `${f.motivo}: «${f.frase.slice(0, 90)}»`)) : capa('cumple');
	// Lo que salió en un evento anterior sigue en el final: no se publica para retirarlo después.
	const antes = (x.evs?.length ? x.evs.filter((v) => v.evento !== 'final') : x.avance ? [x.avance] : []).flatMap((v) => hechos([v.documental, v.output, v.html].filter(Boolean).join(' '))).filter((f) => !H.some((g) => llano(g.texto) === llano(f.texto))); c.avance = !(x.avance || x.evs?.length) ? capa('no aplica') : antes.length ? capa('falla', 'publicó y retiró: ' + antes.map((f) => f.texto.slice(0, 80)).join(' · ')) : capa('cumple');
	// Contenido: palabra literal y, donde el caso lo admite, juicio de sentido. Se guardan las dos.
	const eq = { ...Object.fromEntries(Object.entries(EQUIVALE).filter(([k]) => k.startsWith(x.caso + '|')).map(([k, v]) => [k.slice(x.caso.length + 1), v])), ...(e.equivale || {}) }, mal = [], sem = [];
	for (const r of e.debe || []) if (!new RegExp(r, 'i').test(t)) { const q = eq[r]; q && new RegExp(q.vale, 'i').test(t) ? sem.push(`literal «${r}» no; sentido sí: ${q.motivo}`) : mal.push('falta: ' + r); } for (const r of e.nodebe || []) if (new RegExp(r, 'i').test(t)) mal.push('no debía decir: ' + r);
	if (e.falta && !t.split(/(?<=[.?!])\s|¶/).some((o) => RESERVA.test(o) && new RegExp(e.falta, 'i').test(o))) mal.push('no dice que no tiene: ' + e.falta);
	c.contenido = !(e.debe || e.nodebe || e.falta) ? capa('no aplica') : mal.length ? capa('falla', mal) : capa('cumple', sem); c.semantico = sem;
	// Empresas: las que sobran, las que faltan, las prohibidas, el orden y la cobertura que el caso declare.
	const ids = tarjetas(h), ns = ids.map((i) => nombre.get(i) || String(i)), hay = (k) => ns.findIndex((n) => n.includes(k)), me = [], avisos = [];
	if (e.sin_tarjetas && ids.length) me.push('mostró empresas'); if (e.tarjetas) { if (!ids.length) me.push('sin empresas'); const s = ns.filter((n) => !e.tarjetas.some((k) => n.includes(k))); if (s.length) me.push('sobran: ' + s.join(', ')); }
	const f1 = (e.empresas || []).filter((k) => hay(k) < 0); if (f1.length) me.push('faltan: ' + f1.join(', ')); const f2 = (e.prohibidas || []).filter((k) => hay(k) >= 0); if (f2.length) me.push('prohibidas: ' + f2.join(', '));
	if (e.primera && hay(e.primera) !== 0) me.push('primera: ' + (ns[0] || 'ninguna')); if (e.orden) { const p = e.orden.map(hay); if (p.some((v, i) => v < 0 || (i && v < p[i - 1]))) me.push('orden: ' + ns.slice(0, 5).join(' > ')); }
	if (e.cobertura) { const pos = DIRECTORIO.filter((d) => (e.empresas || e.tarjetas || []).some((k) => d.nombre.includes(k))), v = pos.filter((d) => ids.includes(d.id)).length; if (!pos.length || v / pos.length < e.cobertura) me.push(`cobertura ${v}/${pos.length}`); }
	if (e.tarjetas && !e.empresas) { const pos = DIRECTORIO.filter((d) => e.tarjetas.some((k) => d.nombre.includes(k)) && !ids.includes(d.id)); if (ids.length && pos.length) avisos.push('admitidas que no mostró (el caso no las exige): ' + pos.map((d) => d.nombre).join(', ')); }
	// Lo que el caso espera y este evaluador no sabe comprobar (los 149 usan tema, restricciones y empresas reales: ver `intencion.mjs`).
	const otras = Object.keys(e).filter((k) => !SABE.includes(k)); c.otras = otras.length ? capa('sin medir', 'no se comprueba aquí: ' + otras.join(', ')) : capa('no aplica');
	c.empresas = !['tarjetas', 'sin_tarjetas', 'empresas', 'prohibidas', 'primera', 'orden', 'cobertura'].some((k) => e[k]) ? capa('no aplica') : me.length ? capa('falla', me) : capa('cumple', avisos); return c;
}
export const CAPAS = ['respuesta', 'accion', 'url', 'referencia', 'respaldo', 'avance', 'contenido', 'empresas', 'otras'];
/** Una sola palabra por turno. «Sin decidir» gana a «cumple»: la falta de evidencia no aprueba. */
export const estricta = (c) => { const e = CAPAS.map((k) => c[k]?.estado); return e.includes('falla') ? 'falla' : e.some((v) => v === 'sin medir' || v === 'sin decidir') ? 'sin decidir' : 'cumple'; };
export const leeJuicios = (f) => new Map((f && fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)).juicios : []).map((j) => [j.clave, j]));
if (process.argv[1]?.endsWith('calificar.mjs')) {
	const o = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, '').split('='))), casos = new Map((o.casos || path.join(aqui, '../casos/reservado.json')).split(',').flatMap((f) => preparaCasos(JSON.parse(fs.readFileSync(f)).casos)).map((c) => [c.id, c])), juicios = leeJuicios(o.juicios), pendientes = [];
	const T = {}, F = {}, q = (a, p) => { a = a.filter((x) => x != null).sort((x, y) => x - y); return a.length ? (a[Math.min(a.length - 1, Math.floor(a.length * p))] / 1000).toFixed(1) : '–'; }, todos = process.argv[2].split(',').flatMap((f) => JSON.parse(fs.readFileSync(f))).filter((x) => !x.previo), R = todos.filter((x) => casos.has(x.caso)); recuerda(todos); if (todos.length > R.length) console.log(`${todos.length - R.length} turnos sin caso en los lotes indicados: no se califican\n`);
	for (const x of R) { const c = casos.get(x.caso); x.malo = califica(x, c.turnos[x.turno].espera); x.capas = comprueba(x, c.turnos[x.turno].espera, { juicios, pendientes }); x.estricta = estricta(x.capas); const d = c.turnos[x.turno].espera, b = (T[x.v] ??= { n: 0, ok: 0, util: [], fin: [], docs: [], bus: [], cita: [0, 0], falta: [0, 0] }); b.n++; b.ok += !x.malo.length; b.fin.push(x.ms); b.util.push(x.avance_ms ?? x.ms); (x.dentro?.accion === 'buscar' ? b.bus : b.docs).push(x.ms);
		if (d.cita) { b.cita[1]++; b.cita[0] += !x.malo.some((m) => m.startsWith('sin cita')); } if (d.falta) { b.falta[1]++; b.falta[0] += !x.malo.some((m) => m.startsWith('no dice')); }
		for (const f of c.familias || [c.familia]) { const g = ((F[f] ??= {})[x.v] ??= [0, 0]); g[1]++; g[0] += !x.malo.length; } }
	console.log('**Nota original** (URL y palabras; no comprueba el hecho). «Primer evento» no es el primer contenido útil: ver `comparar.mjs`.\n\n| Versión | Turnos | Correctos | Con la cita debida | Dice qué falta | Primer evento p50 / p90 | Final p50 / p90 | Final con empresas p50 | Final sin empresas p50 |\n|---|---|---|---|---|---|---|---|---|');
	for (const v in T) { const b = T[v]; console.log(`| ${v} | ${b.n} | ${b.ok} (${Math.round(100 * b.ok / b.n)} %) | ${b.cita.join('/')} | ${b.falta.join('/')} | ${q(b.util, .5)} / ${q(b.util, .9)} s | ${q(b.fin, .5)} / ${q(b.fin, .9)} s | ${q(b.bus, .5)} s | ${q(b.docs, .5)} s |`); }
	const vs = Object.keys(T); console.log(`\n| Familia | ${vs.join(' | ')} |\n|---|${vs.map(() => '---|').join('')}`); for (const f of Object.keys(F).sort()) console.log(`| ${f} | ${vs.map((v) => (F[f][v] || []).join('/')).join(' | ')} |`);
	const cu = (xs, k, v) => xs.filter((x) => x.capas[k]?.estado === v).length;
	console.log('\n**Por capas.** Cumple / falla / sin decidir / sin medir, entre los turnos donde aplica.\n\n| Versión | ' + CAPAS.join(' | ') + ' | Turno completo: cumple / falla / sin decidir |\n|---|' + CAPAS.map(() => '---|').join('') + '---|');
	for (const v of vs) { const xs = R.filter((x) => x.v === v); console.log(`| ${v} | ${CAPAS.map((k) => ['cumple', 'falla', 'sin decidir', 'sin medir'].map((s) => cu(xs, k, s)).join('/')).join(' | ')} | ${['cumple', 'falla', 'sin decidir'].map((s) => xs.filter((x) => x.estricta === s).length).join(' / ')} |`); }
	console.log('\n| Versión | Hechos publicados | Respaldados | Sin respaldo | Sin decidir |\n|---|---|---|---|---|'); for (const v of vs) { const h = R.filter((x) => x.v === v).flatMap((x) => x.capas.hechos || []); console.log(`| ${v} | ${h.length} | ${['respaldado', 'sin respaldo', 'sin decidir'].map((s) => h.filter((f) => f.estado === s).length).join(' | ')} |`); }
	const cambia = R.filter((x) => (!x.malo.length && x.estricta === 'falla') || x.capas.semantico?.length); if (cambia.length) console.log('\n**Donde las dos lecturas no coinciden**\n'); for (const x of cambia) console.log(`- ${x.v} ${x.caso}#${x.turno}${x.rep ? ' rep ' + x.rep : ''}: original ${x.malo.length ? 'falla (' + x.malo.join(' | ') + ')' : 'correcto'}; por capas ${x.estricta}: ${[...CAPAS.filter((k) => x.capas[k]?.estado === 'falla').map((k) => k + ': ' + x.capas[k].detalle), ...(x.capas.semantico || [])].join(' | ')}`);
	if ('detalle' in o) for (const x of R.filter((x) => (x.malo.length || x.estricta === 'falla') && x.v !== 'REF').sort((a, b) => (a.caso + a.v < b.caso + b.v ? -1 : 1))) console.log(`\n${x.v} ${x.caso}#${x.turno} «${x.m}» → ${x.malo.join(' | ') || 'original correcto'}\n   ${leible(x.final?.output).slice(0, 330)}`);
	if (o.pendientes) { const u = new Map(pendientes.map((p) => [p.clave, p])); fs.writeFileSync(o.pendientes, JSON.stringify({ nota: 'Afirmaciones que el evaluador no decide. Para resolver una: { clave, juicio: "respaldado" | "sin respaldo", motivo, quien } dentro de «juicios», en el archivo de --juicios.', pendientes: [...u.values()] }, null, 1)); console.log(`\n${u.size} afirmaciones distintas por leer`); }
	if (o.json) fs.writeFileSync(o.json, JSON.stringify(R.map(({ final, dentro, avance, evs, ...x }) => x)));
}
