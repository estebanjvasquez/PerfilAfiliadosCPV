// TASK-0045 · K · funciones añadidas a «Compilar».
const CIUDADES = __CIUDADES__;
const GENERICOS = new Set(['SERVICIO', 'SERVICIOS', 'EMPRESA', 'EMPRESAS', 'EQUIPO', 'EQUIPOS', 'INDUSTRIAL', 'INDUSTRIALES', 'INDUSTRIA', 'MANTENIMIENTO', 'FABRICACION', 'REPARACION', 'VENTA', 'SUMINISTRO', 'POZO', 'POZOS', 'PETROLEO', 'PETROLERO', 'PETROLERA', 'PETROLEROS', 'GAS', 'OTROS', 'GENERAL', 'MATERIALES', 'PRODUCTOS', 'ACCESORIOS', 'PROYECTOS', 'OBRAS', 'TRABAJOS', 'TRATAMIENTO', 'TRATAMIENTOS']);
const _pl = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
// Términos propuestos por el intérprete: sin genéricos sueltos, sin repetidos, con largo razonable y como máximo cinco.
function terminosValidos(xs, actividad) {
	const vistos = new Set([_pl(actividad)]);
	return (Array.isArray(xs) ? xs : []).filter((x) => typeof x === 'string').map((x) => x.replace(/[«»"<>{}%]/g, '').replace(/\s+/g, ' ').trim())
		// Una raíz de hasta cuatro letras coincide con palabras ajenas («mech» en «mechanical»): se usa la palabra en singular.
		.map((x) => { const p = _pl(x); const w = p.length <= 4 && _pl(actividad).split(/[^A-Z0-9]+/).find((y) => y.length > p.length && y.startsWith(p)); return w ? w.toLowerCase().replace(/([^aeiou])es$|s$/, '$1') : x; })
		.filter((x) => { const p = _pl(x); if (p.length < 4 || p.length > 140 || GENERICOS.has(p) || vistos.has(p)) return false; vistos.add(p); return true; }).slice(0, 5);
}
// El intérprete a veces escribe un texto suelto donde va una lista: vale por uno. Descartarlo perdía la exigencia sin avisar.
function textos(v) { return Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v.trim()] : []; }
// Palabras que prueban exactamente lo pedido; admiten siglas de dos o tres letras («PVC», «EPP») porque luego se comparan palabra a palabra.
function exactosValidos(xs, relacion, actividad, otros) {
	// «operadora internacional» con «internacionales» en «otros»: el directorio no puede comprobarlo y ya se avisa; no debe impedir
	// reconocer a las operadoras. Las exigencias con números («API 6A») sí se comprueban y se quedan.
	const deActividad = _pl(actividad);
	const aparte = _pl((Array.isArray(otros) ? otros : []).filter((x) => typeof x === 'string').join(' ')).split(/[^A-Z0-9]+/).filter((w) => w.length > 5 && !deActividad.includes(w.slice(0, 7)));
	const sinAparte = (x) => { const ws = x.split(' '); const r = ws.filter((w) => !aparte.some((a) => _pl(w).length > 5 && _pl(w).slice(0, 7) === a.slice(0, 7))); return r.length && r.length < ws.length && !/\d/.test(x) ? r.join(' ').replace(/\s+(de|con|para|en)$/i, '') : x; };
	// Si lo pedido es solo una palabra general («mantenimiento»), esa palabra es la prueba.
	const soloGeneral = _pl(actividad).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).every((w) => GENERICOS.has(w));
	// «operadoras públicas»: ser operadora no prueba que sea pública. Si alguna palabra lleva el subtipo, solo esas sirven.
	const subtipo = (deActividad.match(/\b(PUBLIC|PRIVAD|MIXT)[AO]S?\b/) || [])[1];
	if (subtipo && Array.isArray(xs) && xs.some((x) => _pl(x).includes(subtipo))) xs = xs.filter((x) => _pl(x).includes(subtipo));
	const vistos = new Set();
	return (Array.isArray(xs) ? xs : []).filter((x) => typeof x === 'string').map((x) => x.replace(/[«»"<>{}%]/g, '').replace(/\s+/g, ' ').trim()).map(sinAparte)
		.map((x) => (relacion ? x.replace(/^(alquiler|renta|arrendamiento|venta|suministro|fabricaci[oó]n|fabricantes?|proveedor(?:es)?) de /i, '') : x))
		// «mantenimiento de compresores»: el objeto es «compresores»; quien además declara mantenimiento va primero.
		.map((x) => { const y = relacion === 'repara' ? x.replace(/^(?:servicios? de )?(?:\S+ y )?(?:mantenimiento|reparaci[oó]n)(?: y \S+)? (?:de|a) (?:la |las |los |el )?/i, '') : x; return GENERICOS.has(_pl(y)) ? x : y; })
		.filter((x) => { const p = _pl(x); if (p.length < 2 || p.length > 60 || GENERICOS.has(p) && !soloGeneral || vistos.has(p)) return false; vistos.add(p); return true; }).slice(0, 6);
}
// Si el intérprete no las da y lo pedido es una sola palabra propia («servicios de topografía»), esa palabra es la prueba.
function exactosPropios(actividad) {
	const w = String(actividad || '').split(/[^\p{L}\p{N}]+/u).filter((x) => x.length >= 4 && !GENERICOS.has(_pl(x)) && !/^(ALQUILER|ARRENDAMIENTO|INSTALACION|TRANSPORTE|PARA|SOBRE)$/.test(_pl(x)));
	return w.length === 1 && w[0].length >= 5 ? [w[0].toLowerCase()] : [];
}
// De esas palabras, las que la búsqueda no cubre ya con otro término; para alquilar, también el nombre de esa actividad.
function frasesExactas(S, query) {
	const ya = [query, ...(S.terminos || [])].map(_pl);
	// La palabra principal siempre se busca: sin ella no se sabría quién ofrece algo más general.
	const ACCIONES = /^(VENTA|ALQUILER|ARRENDAMIENTO|FABRICACION|SUMINISTRO|REPARACION|MANTENIMIENTO|INSTALACION|TRANSPORTE|CONTROL|SISTEMAS?|GESTION|ANALISIS|MATERIAL(ES)?)$/;
	const pal = _pl(S.actividad).replace(/^([A-Z]+ Y )?(VENTA|ALQUILER|ARRENDAMIENTO|FABRICACION|SUMINISTRO|REPARACION|MANTENIMIENTO|INSTALACION|TRANSPORTE)( Y [A-Z]+)? DE (LA |LAS |LOS |EL )?/, '').split(/[^A-Z0-9]+/).find((w) => w.length > 2 && !GENERICOS.has(w) && !ACCIONES.test(w)) || '';
	const sing = pal.replace(/([RLNDZ])ES$|([AEIOU])S$/, '$1$2');
	const base = sing.replace(/(IDAD|URA|OR|ION|IA|O|A|E)$/, '');
	const raizCab = /^TRANSPORTE DE /.test(_pl(S.actividad)) ? 'transporte' : sing.length >= 5 ? (base.length >= 5 ? base : sing) : null;
	const nuevas = (S.exactos || []).filter((x) => { const p = _pl(x); return p.length >= 3 && !ya.some((t) => t === p || t.length >= 4 && !t.includes(' ') && p.includes(t)); }).slice(0, 4);
	if ((S.exactos || []).length && S.relacion === 'alquila' && !ya.some((t) => /^(ALQUILER|ARRENDAMIENTO)/.test(t) && !/ DE /.test(t))) nuevas.push('ARRENDAMIENTO');
	if (raizCab && ![...ya, ...nuevas.map(_pl)].some((t) => !t.includes(' ') && t.length >= 5 && raizCab.startsWith(t))) nuevas.push(raizCab.toLowerCase());
	return nuevas;
}
function distancia1(a, b) {
	if (Math.abs(a.length - b.length) > 1) return false;
	let i = 0, j = 0, d = 0;
	while (i < a.length && j < b.length) {
		if (a[i] === b[j]) { i++; j++; continue; }
		if (++d > 1) return false;
		if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
	}
	return d + (a.length - i) + (b.length - j) <= 1;
}
// Ciudad del catálogo que corresponde a lo escrito: exacta sin artículo, sin la coletilla del estado, o a una letra (única).
function ciudadCatalogo(t) {
	const sinArt = (s) => _pl(s).replace(/^(EL|LA|LOS|LAS) /, '');
	const q = sinArt(_pl(t).split(/\s*[,(]\s*|\s+(?:EDO|ESTADO)\.?\s+/)[0]);
	const ex = CIUDADES.filter((c) => sinArt(c) === q);
	if (ex.length) return ex[0];
	const ap = q.length >= 6 ? CIUDADES.filter((c) => distancia1(sinArt(c), q)) : [];
	return ap.length === 1 ? ap[0] : null;
}
// ¿Dos actividades hablan del mismo objeto? Comparten una raíz no genérica.
function mismoObjeto(a, b) {
	const r = (s) => _pl(s).split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !GENERICOS.has(w)).map((w) => w.slice(0, 5));
	const B = new Set(r(b));
	return r(a).some((w) => B.has(w));
}
