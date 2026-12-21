// TASK-0042: pruebas unitarias del compilador determinista de C (sin red ni modelo): intenciones sintéticas y estado.
// Uso: node probar_compilador.mjs <flujo C armado (t42_C.json, fuera del repo)>
import fs from 'node:fs';
const C = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const codigo = (n) => C.nodes.find((x) => x.name === n).parameters.jsCode;
const sd = { t42: {} };
function correr(nodo, ctx) {
	const $ = (n) => ({ first: () => ({ json: ctx[n] }) });
	const f = new Function('$', '$input', '$getWorkflowStaticData', `return (async () => {${codigo(nodo)}\n})()`);
	return f($, { first: () => ({ json: ctx.$input }) }, () => sd).then((r) => (Array.isArray(r) ? r[0] : r).json);
}
const base = { tipo: 'busqueda', cambio: 'nueva', actividad: null, relacion: null, sector: null, lugares: [], excluir: [], periodo: { desde: null, hasta: null }, requiere_trabajos_documentados: false, empresa: { nombre: null, rif: null, posicion_tarjeta: null }, quitar: [], preferencias: [], ambiguedad: { hay: false, pregunta: null, opciones: [] }, inferido: [], respuesta: null, voz: { tema: null, enfoque: 'capacidad', intro: null, sugerencias: [] } };
const sid = 's1';
async function turno(intent, extra = {}) {
	const pre = { sessionId: sid, chatInput: 'x', t0: Date.now() };
	const estado = { estado: sd.t42[sid] || null, t_estado: Date.now() };
	const c = await correr('Compilar', { Pre: pre, Estado: estado, $input: { output: typeof intent === 'string' ? intent : JSON.stringify({ ...base, ...intent }) } });
	if (c.accion === 'buscar' && extra.filas) {
		await correr('Verificar', { Pre: pre, Compilar: c, $input: { data: 'data: ' + JSON.stringify({ result: { content: [{ text: JSON.stringify({ resultados: extra.filas, filtros: {} }) }] } }) } });
	}
	return c;
}
let ok = 0, mal = 0;
const ver = (n, cond, det) => { cond ? ok++ : mal++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${n}${cond ? '' : '  ' + JSON.stringify(det).slice(0, 400)}`); };
const fila = (id, extra = {}) => ({ id, name: 'E' + id, state_name: 'ZULIA', city_name: 'MARACAIBO', sectores: 'SERVICIOS ASOCIADOS', filtro_evidencia: { experiencia_id: 1 }, ...extra });

let c = await turno({ actividad: 'reparación de bombas', relacion: 'repara' }, { filas: [fila(1), fila(2), fila(3)] });
ver('nueva búsqueda sin filtros obligatorios', c.accion === 'buscar' && c.args.query === 'reparacion de bombas' && Object.keys(c.args.filtros).length === 1, c);
c = await turno({ cambio: 'anadir', lugares: [{ texto: 'Zulia', relacion: 'trabajos' }], requiere_trabajos_documentados: true }, { filas: [fila(4), fila(5)] });
ver('añadir trabajos en Zulia conserva la actividad', c.accion === 'buscar' && c.args.query === 'reparacion de bombas' && JSON.stringify(c.args.filtros.experiencia) === '{"estados":["ZULIA"]}', c.args);
c = await turno({ tipo: 'ambigua', cambio: 'ninguno', ambiguedad: { hay: true, pregunta: '¿En cuál estado?', opciones: [] } });
ver('ambigüedad: aclara sin buscar y deja pendiente', c.accion === 'aclarar' && !c.args && sd.t42[sid].pendiente?.pregunta === '¿En cuál estado?', c);
c = await turno({ cambio: 'responde_aclaracion', lugares: [{ texto: 'Falcón', relacion: 'sin_precisar' }] }, { filas: [fila(6, { state_name: 'FALCON' }), fila(7)] });
ver('respuesta a la aclaración sustituye el lugar y conserva «trabajos»', c.accion === 'buscar' && JSON.stringify(c.args.filtros.experiencia) === '{"estados":["FALCON"]}' && c.args.query === 'reparacion de bombas', c.args);
ver('el pendiente se limpia tras buscar', sd.t42[sid].pendiente === null, sd.t42[sid]);
c = await turno({ tipo: 'ficha', cambio: 'ninguno', empresa: { posicion_tarjeta: 2 } });
ver('ficha de la segunda tarjeta', c.accion === 'detalle' && c.args.id === 7, c);
c = await turno({ tipo: 'ficha', cambio: 'ninguno', empresa: { posicion_tarjeta: 5 } });
ver('ficha de una tarjeta inexistente: aclara', c.accion === 'aclarar', c);
c = await turno({ tipo: 'ficha', cambio: 'ninguno' });
ver('ficha sin nombre ni RIF: pide el dato', c.accion === 'aclarar', c);
c = await turno({ cambio: 'nueva', actividad: 'mantenimiento', lugares: [{ texto: 'Anzoátegui', relacion: 'sede' }] }, { filas: [fila(8, { state_name: 'ANZOATEGUI' })] });
ver('sede en estado → sede_estados', c.args?.filtros?.sede_estados?.[0] === 'ANZOATEGUI' && !c.args.filtros.experiencia, c.args);
c = await turno({ cambio: 'sustituir', lugares: [{ texto: 'Monagas', relacion: 'trabajos' }], quitar: ['sede'] }, { filas: [] });
ver('sustituir sede por trabajos', !c.args.filtros.sede_estados && JSON.stringify(c.args.filtros.experiencia) === '{"estados":["MONAGAS"]}', c.args);
c = await turno({ cambio: 'nueva', actividad: 'grúas', lugares: [{ texto: 'Barinas', relacion: 'zona_atendida' }] });
ver('zona atendida → limitación con oferta, sin buscar', c.accion === 'limitacion' && !c.args && sd.t42[sid].pendiente?.opciones?.length === 2, c);
c = await turno({ cambio: 'responde_aclaracion', lugares: [{ texto: 'Barinas', relacion: 'sede' }] }, { filas: [] });
ver('acepta la oferta: sede en Barinas con la actividad previa', c.accion === 'buscar' && c.args.filtros.sede_estados?.[0] === 'BARINAS' && /gruas/.test(c.args.query), c.args);
c = await turno({ cambio: 'nueva', actividad: 'válvulas', excluir: [{ campo: 'actividad', valor: 'reparación' }] });
ver('excluir actividad → limitación', c.accion === 'limitacion', c);
c = await turno({ cambio: 'nueva', actividad: 'tanques', excluir: [{ campo: 'sede', valor: 'Distrito Capital' }, { campo: 'sector', valor: 'suplidores' }] }, { filas: [] });
ver('excluir sede (estado) y sector', c.accion === 'buscar' && c.args.filtros.excluir_sede_estados?.[0] === 'DISTRITO CAPITAL' && c.args.filtros.excluir_sectores?.[0] === 'SUPLIDORES', c.args);
c = await turno({ cambio: 'nueva', actividad: null, sector: 'OPERADORES' }, { filas: [] });
ver('solo sector, sin texto', c.accion === 'buscar' && !c.args.query && c.args.filtros.sectores?.[0] === 'OPERADORES', c.args);
c = await turno({ cambio: 'nueva', periodo: { desde: 2024, hasta: 2020 }, actividad: 'x' });
ver('contradicción de años → aclarar', c.accion === 'aclarar', c);
c = await turno({ cambio: 'nueva', actividad: null });
ver('sin nada que buscar → aclarar', c.accion === 'aclarar', c);
c = await turno({ cambio: 'nueva', actividad: 'compresores', campo_inventado: 1 }, { filas: [fila(9), fila(10)] });
ver('campo desconocido rechazado y registrado', c.validacion.rechazados.includes('campo_inventado') && c.accion === 'buscar', c.validacion);
c = await turno({ cambio: 'mas' }, { filas: [fila(11)] });
ver('pedir más excluye las ya mostradas', JSON.stringify(c.args.filtros.excluir_ids) === '[9,10]', c.args);
c = await turno('esto no es json');
ver('salida malformada del intérprete → fallo técnico', c.accion === 'fallo_tecnico', c);
c = await turno({ tipo: 'institucional', cambio: 'ninguno', respuesta: 'Eso lo gestiona la Cámara.' });
ver('institucional añade el contacto', c.accion === 'conversar' && /perfilafiliados@camarapetrolera\.org/.test(c.mensaje), c);
c = await turno({ cambio: 'nueva', actividad: 'perforación', lugares: [{ texto: 'la Faja', relacion: 'trabajos' }] }, { filas: [] });
ver('región → lugar con sin_ampliar', c.args?.lugar === 'la Faja' && c.args.filtros.sin_ampliar === true, c.args);
c = await turno({ cambio: 'nueva', actividad: 'inspección', lugares: [{ texto: 'Cabimas', relacion: 'sin_precisar' }] }, { filas: [] });
ver('ciudad sin precisar → lugar_cualquiera', c.args?.filtros?.lugar_cualquiera?.[0] === 'CABIMAS', c.args);
c = await turno({ cambio: 'nueva', actividad: 'bombas', lugares: [{ texto: 'Zulia', relacion: 'trabajos' }] }, { filas: [fila(20)] });
c = await turno({ tipo: 'ambigua', cambio: 'ninguno', ambiguedad: { hay: true, pregunta: '¿Cuál estado?', opciones: [] } });
c = await turno({ cambio: 'responde_aclaracion', lugares: [{ texto: 'Falcón', relacion: 'trabajos' }], ambiguedad: { hay: true, pregunta: '¿Añado o sustituyo?', opciones: [] } }, { filas: [] });
ver('como máximo una pregunta seguida: aplica la respuesta como sustitución', c.accion === 'buscar' && JSON.stringify(c.args.filtros.experiencia) === '{"estados":["FALCON"]}', c);
// Sesiones: otra sesión no ve las tarjetas
const otro = await correr('Compilar', { Pre: { sessionId: 's2', chatInput: 'x' }, Estado: { estado: sd.t42.s2 || null }, $input: { output: JSON.stringify({ ...base, tipo: 'ficha', cambio: 'ninguno', empresa: { posicion_tarjeta: 1 } }) } });
ver('otra sesión no abre tarjetas ajenas', otro.accion === 'aclarar', otro);
console.log(`\n${ok} PASS, ${mal} FAIL`);
process.exit(mal ? 1 : 0);
