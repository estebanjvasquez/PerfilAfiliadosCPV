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
