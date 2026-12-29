// TASK-0048 · textos que salen del dictamen. Compartidos por «Verificar» (mensaje sin resultados, pregunta pendiente) y «Format Cards».
// Responde en inglés a quien escribe en inglés; las fichas quedan como están.
const enIngles = (s) => { const t = ' ' + String(s || '').toLowerCase() + ' '; return !/[áéíóúñ¿¡]/.test(t) && (t.match(/\b(the|who|what|which|companies|company|that|can|does|need|looking|for|with|show|find|supply|repair|only|in|are|any|and)\b/g) || []).length > 1 && !/\b(que|cual|como|para|quien|empresas?|en|con|de|los|las)\b/.test(t); };
const EN = (() => { try { return enIngles($('Pre').first().json.chatInput); } catch (e) { return false; } })();
// [en plural, en singular]
const material = (v) => (/^(PVC|CPVC|PEAD|HDPE|PTFE)$/.test(v) ? v : String(v).toLowerCase());
const NOMBRE_REQ = EN ? {
	titularidad: (r) => { const n = { publica: 'state-owned', privada: 'private', mixta: 'joint ventures' }, v = r.valores.map((x) => n[x]).join(' or '); return ['are ' + v, 'is ' + v]; },
	alcance_internacional: (r) => ({ capital_extranjero: ['are foreign-owned', 'is foreign-owned'], varios_paises: ['operate in several countries', 'operates in several countries'] }[r.valores[0]] || ['are international', 'is international']),
	operacion_actual: () => ['are currently operating in Venezuela', 'is currently operating in Venezuela'],
	cobertura: () => ['cover the whole country', 'covers the whole country'],
	norma: (r) => ['list ' + r.valores.join(' or '), 'lists ' + r.valores.join(' or ')],
	material: (r) => ['work with ' + r.valores.map(material).join(' or '), 'works with ' + r.valores.map(material).join(' or ')],
	capacidad: (r) => ['list a capacity of ' + r.dicho, 'lists a capacity of ' + r.dicho],
	clientela: (r) => ['list work for operators', 'lists work for operators'],
	otro: (r) => ['mention “' + r.dicho + '”', 'mentions “' + r.dicho + '”'],
} : {
	titularidad: (r) => { const n = { publica: 'pública', privada: 'privada', mixta: 'mixta' }, v = r.valores.map((x) => n[x]); return ['son ' + v.map((x) => x + 's').join(' o '), 'es ' + v.join(' o ')]; },
	alcance_internacional: (r) => ({ capital_extranjero: ['son de capital extranjero', 'es de capital extranjero'], varios_paises: ['operan en varios países', 'opera en varios países'] }[r.valores[0]] || ['son internacionales', 'es internacional']),
	operacion_actual: () => ['mantienen operaciones activas en Venezuela', 'mantiene operaciones activas en Venezuela'],
	cobertura: () => ['cubren todo el país', 'cubre todo el país'],
	norma: (r) => ['declaran ' + r.valores.join(' o '), 'declara ' + r.valores.join(' o ')],
	material: (r) => ['lo trabajan en ' + r.valores.map(material).join(' o '), 'lo trabaja en ' + r.valores.map(material).join(' o ')],
	capacidad: (r) => /(PULGADA|PIE)/i.test(r.dicho) ? ['indican ' + r.dicho, 'indica ' + r.dicho] : ['tienen capacidad para ' + (r.tope ? 'hasta ' : '') + r.dicho, 'tiene capacidad para ' + (r.tope ? 'hasta ' : '') + r.dicho],
	clientela: (r) => ['declaran trabajos para ' + r.valores[0], 'declara trabajos para ' + r.valores[0]],
	otro: (r) => ['declaran «' + r.dicho + '»', 'declara «' + r.dicho + '»'],
};
const decirReq = (r, n) => (r.modo === 'exclusion' ? (EN ? 'not: ' : 'no ') : '') + (NOMBRE_REQ[r.campo] || NOMBRE_REQ.otro)(r)[n === 1 ? 1 : 0];
const enumerar = (xs) => xs.join(', ').replace(/, ([^,]*)$/, EN ? ' or $1' : ' ni $1');
// Varias condiciones sueltas se dicen juntas: «cuáles declaran «a», «b» ni «c»».
const decirCuales = (rs, n) => { const si = EN ? (n === 1 ? 'whether it ' : 'which ones ') : n === 1 ? 'si ' : 'cuáles ', sueltas = rs.filter((r) => r.campo === 'otro' && r.modo !== 'exclusion'), resto = rs.filter((r) => !sueltas.includes(r)), decl = EN ? (n === 1 ? 'mentions ' : 'mention ') : n === 1 ? 'declara ' : 'declaran '; return enumerar([...resto.map((r) => si + decirReq(r, n)), ...sueltas.map((r, i) => (i ? '' : si + decl) + (EN ? '“' + r.dicho + '”' : '«' + r.dicho + '»'))]); };
const ACLARAR_INTERNACIONAL = EN ? { pregunta: 'By “international”, do you mean foreign-owned companies or companies operating in several countries?', opciones: ['Foreign-owned', 'Operating in several countries'] } : { pregunta: '¿Por «internacional» te refieres a empresas de capital extranjero o a empresas que operan en varios países?', opciones: ['De capital extranjero', 'Que operan en varios países'] };
const SINGULAR = { titularidad: (v) => ({ publica: 'pública', privada: 'privada', mixta: 'mixta' }[v]) };
const SOLO_HACE = { vende: 'la venta', repara: 'la reparación o el mantenimiento', alquila: 'el alquiler', fabrica: 'la fabricación', instala: 'la instalación' }, SOLO_HACE_EN = { vende: 'sales', repara: 'repair or maintenance', alquila: 'rental', fabrica: 'manufacturing', instala: 'installation' };
/** Por qué quedaron fuera las que contradicen: el motivo concreto, no «indican lo contrario». */
const motivoFuera = (d) => {
	const xs = d.descartadas.filter((x) => x.motivo === 'contradicho'); if (!xs.length) return '';
	const n = xs.length, r = (id) => d.requisitos.find((q) => q.id === id), claves = [...new Set(xs.map((x) => { const e = x.evidencias.find((v) => v.estado === 'contradicho'), q = e && r(e.requisito); return q ? q.id : ''; }))], q = claves.length === 1 ? r(claves[0]) : null;
	if (q && q.campo === 'accion_ajena') return EN ? 'I left out ' + n + ' that only ' + (n === 1 ? 'lists ' : 'list ') + SOLO_HACE_EN[q.valores[0]] + '.' : 'Dejé fuera ' + n + ' que solo ' + (n === 1 ? 'declara ' : 'declaran ') + SOLO_HACE[q.valores[0]] + '.';
	if (q && q.campo === 'capacidad') return EN ? 'I left out ' + n + ' with a different capacity.' : 'Dejé fuera ' + n + (n === 1 ? ' que declara otra capacidad.' : ' que declaran otra capacidad.');
	if (q && q.modo === 'exclusion') return EN ? 'I left out ' + n + ' that ' + (NOMBRE_REQ[q.campo] || NOMBRE_REQ.otro)(q)[n === 1 ? 1 : 0] + '.' : 'Dejé fuera ' + n + ' que ' + (NOMBRE_REQ[q.campo] || NOMBRE_REQ.otro)(q)[n === 1 ? 1 : 0] + '.';
	return EN ? 'I left out ' + n + ' whose profile says otherwise.' : 'Dejé fuera ' + n + (n === 1 ? ' que indica lo contrario.' : ' que indican lo contrario.');
};
/** Ninguna empresa quedó: qué se revisó, qué se pudo leer y qué no. */
function sinConfirmar(d, B) {
	const que = String(B.actividad || (EN ? 'companies' : 'empresa')).toLowerCase(), rs = d.requisitos.filter((r) => r.campo !== 'valoracion'), tit = rs.find((r) => r.campo === 'titularidad' && r.modo !== 'exclusion');
	const n = (k) => d.descartadas.filter((x) => x.motivo === k).length, dicen = n('contradicho'), callan = n('sin_confirmar'), num = (x) => (x === 1 ? 'una' : String(x)), pend = rs.filter((r) => !r.callado);
	const Mayus = (s) => s[0].toUpperCase() + s.slice(1);
	if (EN) return { mensaje: (pend.length ? 'I could not confirm ' + decirCuales(pend) + ' among the profiles I checked (' + que + '). ' : 'I found no company that fits. ') + (callan ? (callan === 1 ? 'The one I found does not say.' : 'The ' + callan + ' I found do not say.') + ' ' : '') + motivoFuera(d), pregunta: callan ? 'Do you want to see ' + (callan === 1 ? 'it' : 'them') + ' and ask directly?' : null, opciones: callan ? ['Yes, show them', 'No, thanks'] : [] };
	// Todas las que había hacen solo lo que el usuario no quiere.
	if (!pend.length) { const a = rs.find((r) => r.campo === 'accion_ajena'); return { mensaje: 'Para ' + que + (a ? ' solo encontré ' + (dicen === 1 ? 'una empresa que declara ' : dicen + ' empresas que declaran ') + SOLO_HACE[a.valores[0]] + ', que no es lo que buscas.' : ' no encontré empresas que cumplan. ' + motivoFuera(d)), pregunta: null, opciones: [] }; }
	let cab = tit && pend.length === 1 ? 'Entre los perfiles revisados no pude confirmar ninguna ' + que.replace(/([^s])s$/, '$1').replace(/^operador$/, 'operadora') + ' ' + tit.valores.map(SINGULAR.titularidad).join(' o ') + '.' : 'Entre los perfiles revisados (' + que + ') no pude confirmar ' + decirCuales(pend) + '.';
	if (dicen && tit) { const vs = [...new Set(d.descartadas.flatMap((x) => x.evidencias.filter((e) => e.campo === 'titularidad' && e.estado === 'contradicho').map((e) => (/PRIVAD/i.test(e.valor) ? 'privada' : /MIXT/i.test(e.valor) ? 'mixta' : 'pública'))))]; cab += vs.length ? ' ' + Mayus(num(dicen)) + ' ' + (dicen === 1 ? 'se identifica' : 'se identifican') + ' como ' + vs.join(' o ') + (dicen > 1 ? 's' : '') : ' ' + Mayus(num(dicen)) + (dicen === 1 ? ' no encaja' : ' no encajan'); } else if (dicen) cab += ' ' + Mayus(num(dicen)) + ' ' + (dicen === 1 ? 'indica' : 'indican') + ' lo contrario';
	const varias = pend.length > 1;
	if (callan) cab += dicen ? ' y ' + (callan === 1 ? 'la otra' : 'las otras ' + callan) + ' no ' + (varias ? '' : 'lo ') + (callan === 1 ? 'indica' : 'indican') + (varias ? ' todo lo que pediste' : '') + '.' : ' ' + (callan === 1 ? 'La que encontré no lo indica' : 'Las ' + callan + ' que encontré no lo indican') + (varias ? ' todo' : '') + ' en su perfil, aunque podría' + (callan === 1 ? '' : 'n') + ' cumplirlo.'; else if (dicen) cab += '.';
	return { mensaje: cab, pregunta: callan ? '¿Quieres ver ' + (callan === 1 ? 'la que no lo indica' : 'las que no lo indican') + ', para confirmarlo con ' + (callan === 1 ? 'ella' : 'ellas') + '?' : null, opciones: callan ? ['Sí, amplía la búsqueda', 'No, gracias'] : [] };
}
