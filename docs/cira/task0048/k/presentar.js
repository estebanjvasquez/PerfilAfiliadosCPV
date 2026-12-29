// TASK-0048 · textos que salen del dictamen. Compartidos por «Verificar» (mensaje sin resultados, pregunta pendiente) y «Format Cards».
// [en plural, en singular]
const NOMBRE_REQ = {
	titularidad: (r) => { const n = { publica: 'pública', privada: 'privada', mixta: 'mixta' }, v = r.valores.map((x) => n[x]); return ['son ' + v.map((x) => x + 's').join(' o '), 'es ' + v.join(' o ')]; },
	alcance_internacional: (r) => ({ capital_extranjero: ['son de capital extranjero', 'es de capital extranjero'], varios_paises: ['operan en varios países', 'opera en varios países'] }[r.valores[0]] || ['son internacionales', 'es internacional']),
	operacion_actual: () => ['mantienen operaciones activas en Venezuela', 'mantiene operaciones activas en Venezuela'],
	cobertura: () => ['cubren todo el país', 'cubre todo el país'],
	norma: (r) => [`declaran ${r.valores[0]}`, `declara ${r.valores[0]}`],
	material: (r) => { const m = /^(PVC|CPVC|PEAD|HDPE|PTFE)$/.test(r.valores[0]) ? r.valores[0] : String(r.valores[0]).toLowerCase(); return [`lo trabajan en ${m}`, `lo trabaja en ${m}`]; },
	capacidad: (r) => [`tienen capacidad para ${r.dicho}`, `tiene capacidad para ${r.dicho}`],
	otro: (r) => [`declaran «${r.dicho}»`, `declara «${r.dicho}»`],
};
const decirReq = (r, n) => (r.modo === 'exclusion' ? 'no ' : '') + (NOMBRE_REQ[r.campo] || NOMBRE_REQ.otro)(r)[n === 1 ? 1 : 0];
const enumerar = (xs) => xs.join(', ').replace(/, ([^,]*)$/, ' ni $1');
// Varias condiciones sueltas se dicen juntas: «cuáles declaran «a», «b» ni «c»».
const decirCuales = (rs, n) => { const si = n === 1 ? 'si ' : 'cuáles ', sueltas = rs.filter((r) => r.campo === 'otro' && r.modo !== 'exclusion'), resto = rs.filter((r) => !sueltas.includes(r)); return enumerar([...resto.map((r) => si + decirReq(r, n)), ...sueltas.map((r, i) => (i ? '' : si + (n === 1 ? 'declara ' : 'declaran ')) + `«${r.dicho}»`)]); };
const ACLARAR_INTERNACIONAL = { pregunta: '¿Por «internacional» te refieres a empresas de capital extranjero o a empresas que operan en varios países?', opciones: ['De capital extranjero', 'Que operan en varios países'] };
const SINGULAR = { titularidad: (v) => ({ publica: 'pública', privada: 'privada', mixta: 'mixta' }[v]) };
/** Ninguna empresa quedó: qué se revisó, qué se pudo leer y qué no. */
function sinConfirmar(d, B) {
	const que = String(B.actividad || 'empresa').toLowerCase(), rs = d.requisitos, tit = rs.find((r) => r.campo === 'titularidad' && r.modo !== 'exclusion');
	const n = (k) => d.descartadas.filter((x) => x.motivo === k).length, dicen = n('contradicho'), callan = n('sin_confirmar'), num = (x) => (x === 1 ? 'una' : String(x));
	const Mayus = (s) => s[0].toUpperCase() + s.slice(1);
	let cab = tit && rs.length === 1 ? `Entre los perfiles revisados no pude confirmar ninguna ${que.replace(/([^s])s$/, '$1').replace(/^operador$/, 'operadora')} ${tit.valores.map(SINGULAR.titularidad).join(' o ')}.` : `Entre los perfiles revisados (${que}) no pude confirmar ${decirCuales(rs)}.`;
	if (dicen && tit) { const vs = [...new Set(d.descartadas.flatMap((x) => x.evidencias.filter((e) => e.campo === 'titularidad' && e.estado === 'contradicho').map((e) => (/PRIVAD/i.test(e.valor) ? 'privada' : /MIXT/i.test(e.valor) ? 'mixta' : 'pública'))))]; cab += ` ${Mayus(num(dicen))} ${dicen === 1 ? 'se identifica' : 'se identifican'} como ${vs.join(' o ')}${dicen > 1 ? 's' : ''}`; } else if (dicen) cab += ` ${Mayus(num(dicen))} ${dicen === 1 ? 'indica' : 'indican'} lo contrario`;
	if (callan) cab += dicen ? ` y ${callan === 1 ? 'la otra' : 'las otras ' + callan} no ${rs.length > 1 ? '' : 'lo '}${callan === 1 ? 'indica' : 'indican'}${rs.length > 1 ? ' todo lo que pediste' : ''}.` : ` ${callan === 1 ? 'La que encontré no lo indica' : `Las ${callan} que encontré no lo indican`}${rs.length > 1 ? ' todo' : ''} en su perfil; eso no significa que no lo ${callan === 1 ? 'cumpla' : 'cumplan'}.`; else if (dicen) cab += '.';
	return { mensaje: cab, pregunta: callan ? `¿Quieres ver ${callan === 1 ? 'la que no lo indica' : 'las que no lo indican'}, para confirmarlo con ${callan === 1 ? 'ella' : 'ellas'}?` : null, opciones: callan ? ['Sí, amplía la búsqueda', 'No, gracias'] : [] };
}
