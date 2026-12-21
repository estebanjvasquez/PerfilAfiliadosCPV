// TASK-0043: pruebas sin red ni modelo del contrato compacto.
//   1. Equivalencia: cada escenario del compilador de TASK-0042 se ejecuta en C con la intención canónica
//      (t42-intencion-1) y en O con la misma intención en forma compacta (t43-compacta-1). La acción, la llamada al
//      Worker, el mensaje, las opciones y el estado de la sesión deben ser idénticos.
//   2. Compatibilidad: O acepta también la forma canónica.
//   3. Propias de O: fallo HTTP del intérprete → fallo técnico; respuesta HTTP (choices); contexto compacto de «Estado».
// Uso: node probar_equivalencia.mjs <t42_C.json> <t43_O.json>
import fs from 'node:fs';
const leer = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const C = leer(process.argv[2]);
const O = leer(process.argv[3]);
const codigo = (wf, n) => wf.nodes.find((x) => x.name === n).parameters.jsCode;
function correr(wf, sd, nodo, ctx) {
	const $ = (n) => ({ first: () => ({ json: ctx[n] }) });
	const f = new Function('$', '$input', '$getWorkflowStaticData', `return (async () => {${codigo(wf, nodo)}\n})()`);
	return f($, { first: () => ({ json: ctx.$input }) }, () => sd).then((r) => (Array.isArray(r) ? r[0] : r).json);
}
const base = { tipo: 'busqueda', cambio: 'nueva', actividad: null, relacion: null, sector: null, lugares: [], excluir: [], periodo: { desde: null, hasta: null }, requiere_trabajos_documentados: false, empresa: { nombre: null, rif: null, posicion_tarjeta: null }, quitar: [], preferencias: [], ambiguedad: { hay: false, pregunta: null, opciones: [] }, inferido: [], respuesta: null, voz: { tema: null, enfoque: 'capacidad', intro: null, sugerencias: [] } };
/** Forma canónica completa → forma compacta (omite vacíos y valores por defecto). */
function compactar(it) {
	const o = {};
	for (const k of ['tipo', 'cambio', 'actividad', 'relacion', 'sector', 'respuesta']) if (it[k] != null) o[k] = it[k];
	if (it.lugares?.length) o.lugares = it.lugares.map((l) => [l.texto, l.relacion]);
	if (it.excluir?.length) o.excluir = it.excluir.map((x) => [x.campo, x.valor]);
	if (it.periodo?.desde != null) o.desde = it.periodo.desde;
	if (it.periodo?.hasta != null) o.hasta = it.periodo.hasta;
	if (it.requiere_trabajos_documentados) o.trabajos = true;
	const e = it.empresa || {};
	if (e.nombre) o.empresa = { nombre: e.nombre }; else if (e.rif) o.empresa = { rif: e.rif }; else if (e.posicion_tarjeta != null) o.empresa = { pos: e.posicion_tarjeta };
	for (const k of ['quitar', 'preferencias', 'inferido']) if (it[k]?.length) o[k] = it[k];
	if (it.ambiguedad?.hay) { o.pregunta = it.ambiguedad.pregunta; if (it.ambiguedad.opciones?.length) o.opciones = it.ambiguedad.opciones; }
	const v = it.voz || {};
	if (v.tema && v.tema !== it.actividad) o.tema = v.tema;
	if (v.enfoque === 'experiencia') o.enfoque = 'experiencia';
	if (v.intro) o.intro = v.intro;
	if (v.sugerencias?.length) o.sugerencias = v.sugerencias;
	for (const k of Object.keys(it)) if (!(k in base) && k !== 'version') o[k] = it[k];
	return o;
}
const fila = (id, extra = {}) => ({ id, name: 'E' + id, state_name: 'ZULIA', city_name: 'MARACAIBO', sectores: 'SERVICIOS ASOCIADOS', filtro_evidencia: { experiencia_id: 1 }, ...extra });
// Escenarios de TASK-0042 (mismo orden, la sesión se arrastra).
const pasos = [
	[{ actividad: 'reparación de bombas', relacion: 'repara', voz: { tema: 'reparación de bombas', enfoque: 'capacidad', intro: 'Las bombas requieren mantenimiento.', sugerencias: ['repuestos de bombas'] } }, [fila(1), fila(2), fila(3)]],
	[{ cambio: 'anadir', lugares: [{ texto: 'Zulia', relacion: 'trabajos' }], requiere_trabajos_documentados: true }, [fila(4), fila(5)]],
	[{ tipo: 'ambigua', cambio: 'ninguno', ambiguedad: { hay: true, pregunta: '¿En cuál estado?', opciones: [] } }],
	[{ cambio: 'responde_aclaracion', lugares: [{ texto: 'Falcón', relacion: 'sin_precisar' }] }, [fila(6, { state_name: 'FALCON' }), fila(7)]],
	[{ tipo: 'ficha', cambio: 'ninguno', empresa: { nombre: null, rif: null, posicion_tarjeta: 2 } }],
	[{ tipo: 'ficha', cambio: 'ninguno', empresa: { nombre: null, rif: null, posicion_tarjeta: 5 } }],
	[{ tipo: 'ficha', cambio: 'ninguno' }],
	[{ tipo: 'ficha', cambio: 'ninguno', empresa: { nombre: null, rif: 'J-00000001-0', posicion_tarjeta: null } }],
	[{ cambio: 'nueva', actividad: 'mantenimiento', lugares: [{ texto: 'Anzoátegui', relacion: 'sede' }] }, [fila(8, { state_name: 'ANZOATEGUI' })]],
	[{ cambio: 'sustituir', lugares: [{ texto: 'Monagas', relacion: 'trabajos' }], quitar: ['sede'] }, []],
	[{ cambio: 'nueva', actividad: 'grúas', lugares: [{ texto: 'Barinas', relacion: 'zona_atendida' }] }],
	[{ cambio: 'responde_aclaracion', lugares: [{ texto: 'Barinas', relacion: 'sede' }] }, []],
	[{ cambio: 'nueva', actividad: 'válvulas', excluir: [{ campo: 'actividad', valor: 'reparación' }] }],
	[{ cambio: 'nueva', actividad: 'tanques', excluir: [{ campo: 'sede', valor: 'Distrito Capital' }, { campo: 'sector', valor: 'suplidores' }] }, []],
	[{ cambio: 'nueva', actividad: null, sector: 'OPERADORES' }, []],
	[{ cambio: 'nueva', periodo: { desde: 2024, hasta: 2020 }, actividad: 'x' }],
	[{ cambio: 'nueva', actividad: null }],
	[{ cambio: 'nueva', actividad: 'compresores', campo_inventado: 1 }, [fila(9), fila(10)]],
	[{ cambio: 'mas' }, [fila(11)]],
	[{ tipo: 'institucional', cambio: 'ninguno', respuesta: 'Eso lo gestiona la Cámara.' }],
	[{ tipo: 'saludo', cambio: 'ninguno', respuesta: '¡Hola!' }],
	[{ tipo: 'fuera_de_alcance', cambio: 'ninguno', respuesta: 'Eso queda fuera.' }],
	[{ cambio: 'nueva', actividad: 'perforación', lugares: [{ texto: 'la Faja', relacion: 'trabajos' }], voz: { tema: 'perforación de pozos', enfoque: 'experiencia', intro: null, sugerencias: [] } }, []],
	[{ cambio: 'nueva', actividad: 'inspección', lugares: [{ texto: 'Cabimas', relacion: 'sin_precisar' }] }, []],
	[{ cambio: 'nueva', actividad: 'bombas', lugares: [{ texto: 'Zulia', relacion: 'trabajos' }], periodo: { desde: 2022, hasta: null } }, [fila(20)]],
	[{ tipo: 'ambigua', cambio: 'ninguno', ambiguedad: { hay: true, pregunta: '¿Cuál estado?', opciones: ['Falcón', 'Lara'] } }],
	[{ cambio: 'responde_aclaracion', lugares: [{ texto: 'Falcón', relacion: 'trabajos' }], ambiguedad: { hay: true, pregunta: '¿Añado o sustituyo?', opciones: [] } }, []],
	[{ cambio: 'quitar', quitar: ['periodo'] }, []],
	[{ cambio: 'nueva', actividad: 'tuberías', relacion: 'vende', excluir: [{ campo: 'empresa', valor: 'E20' }] }, []],
	[{ cambio: 'reiniciar', actividad: 'grúas', relacion: 'alquila', lugares: [{ texto: 'Carabobo', relacion: 'sede' }, { texto: 'Lara', relacion: 'sede' }] }, [fila(30, { state_name: 'CARABOBO' })]],
];
let ok = 0, mal = 0;
const ver = (n, cond, det) => { cond ? ok++ : mal++; if (!cond || process.env.VERBOSO) console.log(`${cond ? 'PASS' : 'FAIL'}  ${n}${cond ? '' : '  ' + JSON.stringify(det).slice(0, 600)}`); };
const decision = (c) => JSON.stringify({ accion: c.accion, tool: c.tool, args: c.args, mensaje: c.mensaje, opciones: c.opciones, busqueda: c.busqueda, avisos: c.avisos, voz: c.voz, fallo: c.fallo, rechazados: c.validacion?.rechazados });
const sinT = (sd) => JSON.stringify(sd, (k, v) => (k === 't' ? undefined : v));

for (const forma of ['compacta', 'canonica']) {
	const sdC = { t42: {} }, sdO = { t42: {} };
	let i = 0;
	for (const [intent, filas] of pasos) {
		i++;
		const canon = { version: 't42-intencion-1', ...base, ...intent };
		// Convención del contrato compacto: «tema» omitido = actividad (el intérprete real siempre lo llena en búsquedas).
		if (canon.tipo === 'busqueda' && canon.actividad && !canon.voz.tema) canon.voz = { ...canon.voz, tema: canon.actividad };
		const salidas = [];
		for (const [wf, sd, entrada] of [[C, sdC, JSON.stringify(canon)], [O, sdO, JSON.stringify(forma === 'compacta' ? compactar(canon) : canon)]]) {
			const pre = { sessionId: 's1', chatInput: 'x', t0: Date.now() };
			const est = { estado: sd.t42.s1 || null, t_estado: Date.now() };
			const c = await correr(wf, sd, 'Compilar', { Pre: pre, Estado: est, $input: wf === O && forma === 'compacta' ? { choices: [{ message: { content: entrada } }] } : { output: entrada } });
			if ((c.accion === 'buscar' || c.accion === 'detalle') && filas) await correr(wf, sd, 'Verificar', { Pre: pre, Compilar: c, $input: { data: 'data: ' + JSON.stringify({ result: { content: [{ text: JSON.stringify({ resultados: filas, filtros: {} }) }] } }) } });
			salidas.push(c);
		}
		ver(`[${forma}] paso ${i} (${intent.tipo || 'busqueda'}/${intent.cambio || 'nueva'}): misma decisión`, decision(salidas[0]) === decision(salidas[1]), { C: decision(salidas[0]), O: decision(salidas[1]) });
		ver(`[${forma}] paso ${i}: mismo estado de sesión`, sinT(sdC) === sinT(sdO), { C: sinT(sdC), O: sinT(sdO) });
	}
}

// Propias de O.
const sd = { t42: {} };
const pre = { sessionId: 's9', chatInput: 'x', t0: Date.now() };
let c = await correr(O, sd, 'Compilar', { Pre: pre, Estado: { estado: null, t_estado: Date.now() }, $input: { error: { message: 'Request failed with status code 429' } } });
ver('fallo HTTP del intérprete → fallo técnico, sin buscar', c.accion === 'fallo_tecnico' && c.fallo === 'interprete_error' && !c.args, c);
c = await correr(O, sd, 'Compilar', { Pre: pre, Estado: { estado: null, t_estado: Date.now() }, $input: { choices: [{ message: { content: 'no es json' } }] } });
ver('respuesta HTTP malformada → fallo técnico', c.accion === 'fallo_tecnico' && c.fallo === 'interpretacion_malformada', c);
c = await correr(O, sd, 'Compilar', { Pre: pre, Estado: { estado: null, t_estado: Date.now() }, $input: { choices: [{ message: { content: '{"cambio":"nueva","actividad":"bombas"}' } }] } });
ver('sin «tipo» → fallo técnico (como C)', c.accion === 'fallo_tecnico', c);
c = await correr(O, sd, 'Compilar', { Pre: pre, Estado: { estado: null, t_estado: Date.now() }, $input: { choices: [{ message: { content: '{"tipo":"busqueda","cambio":"nueva","actividad":"bombas"}' } }] } });
ver('«tema» omitido = actividad', c.voz?.tema === 'bombas' && c.accion === 'buscar', c.voz);
// Contexto compacto
const st = { busqueda: { actividad: 'bombas', relacion: 'repara', sector: null, lugares: [{ texto: 'Zulia', relacion: 'trabajos' }], excluir: [], periodo: { desde: 2022, hasta: null }, trabajos: false }, tarjetas: [{ id: 1, nombre: 'EMPRESA UNO, C.A.' }, { id: 2, nombre: 'EMPRESA DOS' }], pendiente: null };
const sdE = { t42: { s5: { ...st, t: Date.now() } } };
const e = await correr(O, sdE, 'Estado', { Pre: { sessionId: 's5', chatInput: 'la segunda' }, 'CIRA Config Reglas': { texto: '' } });
ver('contexto compacto: sin vacíos, tuplas y tarjetas en orden', e.entrada === 'ESTADO: {"vigente":{"actividad":"bombas","relacion":"repara","lugares":[["Zulia","trabajos"]],"periodo":{"desde":2022}},"tarjetas":["EMPRESA UNO, C.A.","EMPRESA DOS"]}\nMENSAJE: la segunda', e.entrada);
const e2 = await correr(O, { t42: {} }, 'Estado', { Pre: { sessionId: 'nueva', chatInput: 'hola' }, 'CIRA Config Reglas': {} });
ver('sesión nueva: solo el mensaje', e2.entrada === 'MENSAJE: hola', e2.entrada);
const e3 = await correr(O, sdE, 'Estado', { Pre: { sessionId: 'otra', chatInput: 'la segunda' }, 'CIRA Config Reglas': {} });
ver('otra sesión no ve el estado ajeno', e3.entrada === 'MENSAJE: la segunda' && e3.estado === null, e3);
console.log(`\n${ok} PASS, ${mal} FAIL`);
process.exit(mal ? 1 : 0);
