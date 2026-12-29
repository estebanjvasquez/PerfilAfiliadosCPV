// TASK-0048 · preguntas sobre las tarjetas ya mostradas: «de esas, ¿cuál está en Cabimas?», «¿cuáles construyen y cuál limpia?», «¿esas siguen
// operando?». Se contestan empresa por empresa con lo que dice cada ficha, no con una tabla comparativa ni con otra búsqueda.
const PLUS = { construye: /\b(CONSTRU[IYC][A-Z]*|BUILD(?:S|ING)?)\b/g, limpia: /\b(LIMPI[AE][A-Z]*|CLEAN(?:S|ING)?)\b/g, recarga: /\b(RECARG[A-Z]+|RELLEN[A-Z]+|REFILL[A-Z]*|RECHARG[A-Z]*)\b/g, transporta: /\b(TRANSPORT[AE][A-Z]*|TRASLAD[AE][A-Z]*)\b/g, inspecciona: /\b(INSPECCION[A-Z]*|INSPECT[A-Z]*)\b/g };
/** Cómo consta cada acción en un catálogo. */
const CONSTA = { vende: 'VENTA|VENDE|SUMINIST|DISTRIB|COMERCIALI|SUPLID|PROCURA', repara: 'REPAR|MANTEN|REHABIL', alquila: 'ALQUIL|ARREND|RENTAL', fabrica: 'FABRIC|MANUFACT', instala: 'INSTAL|MONTAJE', construye: 'CONSTRU', limpia: 'LIMPI', recarga: 'RECARG|RELLEN', transporta: 'TRANSP|TRASLAD', inspecciona: 'INSPEC' };
const RELLENO = /^(CUAL(ES)?|QUIEN(ES)?|QUE|WHICH|ONES?|THEM|THOSE|THESE|THAT|DOES|HAVE|HAS|ALGUN[AO]S?|NINGUN[AO]|ES[AO]S?|EST[AEO]S?|ESTAN|ESTEN|ELL[AO]S|AMBAS|AMBOS|TODAS|DOS|TRES|CUATRO|CINCO|TIENEN?|TENGAN?|HACEN?|HAGAN?|PUEDEN?|PODRIAN?|SIRVEN?|SEDE|UBICAD[AO]S?|QUEDAN?|EMPRESAS?|OFRECEN?|DECLARAN?|DICEN?|TRABAJAN?|SERVICIOS?|MISM[AO]S?|TAMBIEN|ADEMAS|ENTONCES|VOLVI|BUENO|GRACIAS|SOLO|SOLAMENTE|UNICAMENTE|CON|PARA|POR|DEL|LAS|LOS|UNA|UNO|HAY|SON|FROM|WITH|THE|ARE|LOCATED|BASED|CITY|CIUDAD|ESTADO|OPERANDO|OPERAN|SIGUEN|HOY|ACTUALMENTE|PRODUCTOS?|EQUIPOS?|ELLA|TIPO|OTR[AO]S?|DIME|MUESTRAME|QUIERO|VER)$/;
/** Comparar, valorar o medir no es elegir por una condición que conste. */
const NO_ELIGE = /\b(COMPAR|DIFERENC|VERSUS|MEJOR|PEOR|MAS|MENOS|BEST|RECOMIEND|CONVIENE|ELIG|PRIMERA|SEGUNDA|TERCERA|ULTIMA|DATOS|FICHA|PERFIL|CONTACTO|TELEFONO|CORREO|RIF)/;
/** «¿En qué ciudad está?» justo después de hablar de una empresa: es esa, no hace falta preguntar cuál. */
function sobreLaElegida(it, mensaje, st) {
	const m = llanoReq(mensaje); if (it.tipo !== 'ambigua' || !st.elegida || !(st.tarjetas || []).length || m.split(' ').length > 10 || /\b(CUAL(ES)? DE|ELL[AO]S|ES[AO]S|EST[AO]S|OTR[AO]S?|EMPRESAS|QUIEN(ES)?)\b/.test(m)) return false;
	return /\b(DONDE|CIUDAD|ESTADO|SEDE|QUEDA|UBICAD[AO]|DIRECCION|TELEFONO|CORREO|CONTACT[A-Z]*|RIF|WHERE|PHONE|EMAIL|ADDRESS)\b/.test(m);
}
function leerEleccion(it, mensaje, st) {
	const ts = st.tarjetas || []; if (!ts.length || !['ficha', 'ambigua'].includes(it.tipo) || /\[ID \d+\]/.test(mensaje)) return null;
	const e = it.empresa || {}, m = llanoReq(mensaje), varias = Array.isArray(e.posicion_tarjeta) ? e.posicion_tarjeta : null, familias = FAMILIAS.filter((F) => F.campo !== 'alcance_internacional' && [...m.matchAll(F.re)].length);
	const cual = /^((Y|NO|OK|VOLVI|BUENO|ENTONCES|AND|DE (ES[AO]S|EST[AO]S|ELL[AO]S|L[AO]S)( (DOS|TRES|CUATRO|CINCO))?( EMPRESAS)?) )*(CUAL(ES)?|QUIEN(ES)?|ALGUNA|WHICH)\b/.test(m), de = /^(Y )?(SOLO )?(LA|EL|LAS|LOS) (DE|DEL|QUE)\b/.test(m), esas = /\b(ES[AO]S|EST[AO]S|ELL[AO]S)\b/.test(m);
	if (NO_ELIGE.test(m) || !(it.comparar && (cual || de || familias.length) || varias && (cual || esas || familias.length) || it.tipo === 'ambigua' && ts.length > 1 && (cual && esas || de && m.split(' ').length <= 6))) return null;
	const objeto = quitaTildes((st.busqueda || {}).actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ES|S)$/, ''));
	const partes = m.split(/ (?:Y|AND) (?=(?:CUAL|QUIEN|WHICH))/).map((p, i) => {
		let resto = p.replace(/\b(HECHO|HECHAS?|OBRAS?|TRABAJ(OS?|AD[AO]S?)|PROYECTOS?|EJECUTAD[AO]S?|REALIZAD[AO]S?|EXPERIENCIAS?|HAN|HA)\b/g, ' '), accion = false; const pruebas = [], obra = resto !== p;
		for (const [k, re] of Object.entries({ ...ACCIONES, ...PLUS })) if ([...p.matchAll(re)].length) { accion = true; pruebas.push(CONSTA[k]); resto = resto.replace(re, ' '); }
		for (const F of familias) resto = resto.replace(F.re, ' ');
		const lugar = [...ESTADOS, ...CIUDADES].filter((l) => new RegExp(`\\b${l}\\b`).test(resto)).sort((a, b) => b.length - a.length)[0] || null; if (lugar) resto = resto.replace(lugar, ' ');
		const propias = pruebas.length;
		for (const w of resto.split(/[^A-Z0-9]+/)) if (w.length > 2 && !RELLENO.test(w) && !objeto.some((o) => w.startsWith(o))) pruebas.push(w.replace(/(ES|S)$/, '').slice(0, 7));
		return { id: 'e' + (i + 1), pruebas, lugar, obra, conObjeto: accion && pruebas.length === propias };
	}).filter((p) => p.pruebas.length || p.lugar);
	const requisitos = familias.map((F, i) => { const d = [...m.matchAll(F.re)][0], v = d.slice(1).find(Boolean) || d[0].trim(); return { id: 'q' + (i + 1), campo: F.campo, valores: [F.valor(v)], dicho: v.toLowerCase(), modo: 'obligatorio', estricto: false }; });
	if (!partes.length && !requisitos.length) return null;
	const pos = varias || (Array.isArray(it.comparar) ? it.comparar : ts.slice(0, 8).map((_, i) => i + 1));
	return { partes, requisitos, pos };
}
