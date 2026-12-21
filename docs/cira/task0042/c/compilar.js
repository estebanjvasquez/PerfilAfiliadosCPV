// TASK-0042 · C · nodo «Compilar»: determinista. Valida la intención del intérprete, la combina con el estado confirmado
// de la sesión y decide UNA acción: buscar, detalle, aclarar, conversar, limitacion o fuera_alcance (o fallo_tecnico si
// la salida del intérprete es inválida). Con aclaración pendiente no hay búsqueda. Los requisitos obligatorios salen
// como «filtros» tipados del Worker (copia aislada) según la matriz de capacidades; nunca como texto o similitud.
const MATRIZ = __MATRIZ__;
__VOZ__

const pre = $('Pre').first().json;
const est = $('Estado').first().json;
const st = est.estado || {};
const raw = String($input.first().json.output ?? $input.first().json.text ?? '');

const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const limpiaLugar = (s) => plano(s).replace(/^(EL |LA |LOS |LAS )?(ESTADO |CIUDAD DE |MUNICIPIO |REGION (DEL |DE )?|ZONA (DEL |DE )?)?(EL |LA )?/, '').trim();
const ESTADOS = new Set(MATRIZ.catalogos.estados);
const ALIAS = MATRIZ.catalogos.alias_estados;
const REGIONES = new Set(MATRIZ.catalogos.regiones);
const SECTORES = MATRIZ.catalogos.sectores;
const clase = (t) => (ESTADOS.has(ALIAS[t] || t) ? 'estado' : REGIONES.has(t) ? 'region' : 'otro');
const nombreEstado = (t) => ALIAS[t] || t;
const sectorValido = (s) => SECTORES.find((x) => plano(x) === plano(s) || plano(x).includes(plano(s)) && plano(s).length >= 6) || null;

const validacion = { rechazados: [], corregidos: [] };
const salida = (o) => [{ json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o } }];
const guardar = (cambios) => {
	const sd = $getWorkflowStaticData('global');
	sd.t42 = sd.t42 || {};
	sd.t42[pre.sessionId] = { ...(sd.t42[pre.sessionId] || {}), ...cambios, t: Date.now() };
};

// 1. Leer y validar la intención (esquema t42-intencion-1).
let it = null;
try {
	const s = raw.replace(/```(?:json)?/gi, '').trim();
	it = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
} catch (e) {
	it = null;
}
if (!it || typeof it !== 'object') {
	return salida({ accion: 'fallo_tecnico', fallo: 'interpretacion_malformada', mensaje: 'Tuve un problema técnico al interpretar tu mensaje y no hice ninguna búsqueda. ¿Puedes escribirlo de nuevo?', intent: null });
}
const CLAVES = ['version', 'tipo', 'cambio', 'actividad', 'relacion', 'sector', 'lugares', 'excluir', 'periodo', 'requiere_trabajos_documentados', 'empresa', 'quitar', 'preferencias', 'ambiguedad', 'inferido', 'respuesta', 'voz'];
for (const k of Object.keys(it)) if (!CLAVES.includes(k)) { validacion.rechazados.push(k); delete it[k]; }
const ENUM = {
	tipo: ['busqueda', 'ficha', 'institucional', 'saludo', 'fuera_de_alcance', 'ambigua'],
	cambio: ['nueva', 'anadir', 'sustituir', 'quitar', 'corregir', 'reiniciar', 'mas', 'responde_aclaracion', 'ninguno'],
	relacion: ['fabrica', 'vende', 'alquila', 'repara', 'transporta', 'instala', 'ofrece', 'ha_ejecutado'],
};
for (const [k, vals] of Object.entries(ENUM)) if (it[k] != null && !vals.includes(it[k])) { validacion.rechazados.push(`${k}=${it[k]}`); it[k] = null; }
if (!it.tipo) return salida({ accion: 'fallo_tecnico', fallo: 'interpretacion_malformada', mensaje: 'Tuve un problema técnico al interpretar tu mensaje y no hice ninguna búsqueda. ¿Puedes escribirlo de nuevo?', intent: it });
const str = (v) => (typeof v === 'string' && v.trim() && v.trim().toLowerCase() !== 'null' ? v.trim() : null);
const anioOk = (v) => (Number.isInteger(v) && v >= 1900 && v <= 2100 ? v : null);
const REL_LUGAR = ['sede', 'trabajos', 'zona_atendida', 'sin_precisar'];
const I = {
	actividad: str(it.actividad),
	relacion: it.relacion && it.relacion !== 'ofrece' ? it.relacion : null,
	sector: null,
	lugares: (Array.isArray(it.lugares) ? it.lugares : []).filter((l) => l && str(l.texto)).map((l) => ({ texto: str(l.texto), relacion: REL_LUGAR.includes(l.relacion) ? l.relacion : 'sin_precisar' })),
	excluir: (Array.isArray(it.excluir) ? it.excluir : []).filter((x) => x && str(x.valor) && ['sector', 'sede', 'empresa', 'actividad'].includes(x.campo)).map((x) => ({ campo: x.campo, valor: str(x.valor) })),
	periodo: { desde: anioOk(it.periodo && it.periodo.desde), hasta: anioOk(it.periodo && it.periodo.hasta) },
	trabajos: it.requiere_trabajos_documentados === true,
};
if (str(it.sector)) {
	I.sector = sectorValido(it.sector);
	if (!I.sector) { validacion.corregidos.push(`sector desconocido «${it.sector}» → actividad`); I.actividad = I.actividad || str(it.sector); }
}
const quitar = Array.isArray(it.quitar) ? it.quitar.filter((x) => typeof x === 'string') : [];
const emp = it.empresa || {};
const amb = it.ambiguedad || {};

// Respuestas de texto: conversar, saludo y fuera de alcance no tocan la búsqueda vigente.
const CONTACTO = 'Sitio web: https://camarapetrolera.org/ · Correo: perfilafiliados@camarapetrolera.org · Teléfono: +58 212 7941222';
if (it.tipo === 'institucional' || it.tipo === 'saludo') {
	let m = str(it.respuesta) || (it.tipo === 'saludo' ? '¡Hola! Soy CIRA. ¿Qué empresa, servicio o producto de la industria buscas?' : 'Ese tema lo gestiona directamente la Cámara Petrolera de Venezuela.');
	if (it.tipo === 'institucional' && !/perfilafiliados@camarapetrolera\.org/.test(m)) m += ' ' + CONTACTO;
	guardar({ pendiente: null });
	return salida({ accion: 'conversar', mensaje: m, intent: it });
}
if (it.tipo === 'fuera_de_alcance') {
	guardar({ pendiente: null });
	return salida({ accion: 'fuera_alcance', mensaje: str(it.respuesta) || 'Eso queda fuera de lo que puedo ayudarte. Puedo buscar empresas afiliadas a la Cámara Petrolera por servicio, producto, sector o lugar.', intent: it });
}

// 2. Combinar con el estado confirmado.
const vacia = { actividad: null, relacion: null, sector: null, lugares: [], excluir: [], periodo: { desde: null, hasta: null }, trabajos: false };
const base = st.pendiente && it.cambio === 'responde_aclaracion' && st.pendiente.base ? st.pendiente.base : st.busqueda || vacia;
const cambio = it.cambio || (st.busqueda ? 'anadir' : 'nueva');
let S = JSON.parse(JSON.stringify(base));
const unirLugares = (a, b) => [...a, ...b].filter((l, i, xs) => xs.findIndex((y) => plano(y.texto) === plano(l.texto) && y.relacion === l.relacion) === i);
if (cambio === 'nueva' || cambio === 'reiniciar' || !st.busqueda && cambio !== 'responde_aclaracion') {
	S = JSON.parse(JSON.stringify(I));
} else if (cambio === 'anadir') {
	S.actividad = I.actividad || S.actividad;
	S.relacion = I.relacion || S.relacion;
	S.sector = I.sector || S.sector;
	S.lugares = unirLugares(S.lugares, I.lugares);
	S.excluir = [...S.excluir, ...I.excluir];
	S.periodo = { desde: I.periodo.desde ?? S.periodo.desde, hasta: I.periodo.hasta ?? S.periodo.hasta };
	S.trabajos = S.trabajos || I.trabajos;
} else if (['sustituir', 'corregir', 'responde_aclaracion'].includes(cambio)) {
	if (I.actividad) S.actividad = I.actividad;
	if (I.relacion) S.relacion = I.relacion;
	if (I.sector) S.sector = I.sector;
	for (const L of I.lugares) {
		if (L.relacion === 'sin_precisar' && S.lugares.length) {
			// «en Falcón» tras «trabajos en Zulia»: sustituye el último lugar y conserva su relación.
			const ult = S.lugares[S.lugares.length - 1];
			S.lugares = S.lugares.slice(0, -1).concat([{ texto: L.texto, relacion: ult.relacion }]);
		} else {
			S.lugares = S.lugares.filter((x) => x.relacion !== L.relacion).concat([L]);
		}
	}
	if (I.excluir.length) S.excluir = [...S.excluir.filter((x) => !I.excluir.some((y) => y.campo === x.campo)), ...I.excluir];
	if (I.periodo.desde || I.periodo.hasta) S.periodo = { desde: I.periodo.desde, hasta: I.periodo.hasta };
	if (I.trabajos) S.trabajos = true;
} else if (cambio === 'quitar') {
	// también aplica a lo que trae la intención junto con «quitar»
}
for (const q of quitar) {
	if (q === 'actividad') S.actividad = null;
	else if (q === 'relacion') S.relacion = null;
	else if (q === 'sector') S.sector = null;
	else if (q === 'lugares') S.lugares = [];
	else if (['sede', 'trabajos', 'zona_atendida'].includes(q)) S.lugares = S.lugares.filter((l) => l.relacion !== q && !(q !== 'zona_atendida' && l.relacion === 'sin_precisar'));
	else if (q === 'excluir') S.excluir = [];
	else if (q === 'periodo') S.periodo = { desde: null, hasta: null };
	else if (q === 'requiere_trabajos_documentados') S.trabajos = false;
}
if (cambio === 'quitar' && I.lugares.length === 0 && quitar.length === 0) validacion.corregidos.push('quitar sin campos');

// 3. Acción.
// 3a. Ficha de una empresa.
if (it.tipo === 'ficha') {
	const tarjetas = st.tarjetas || [];
	const pos = Number.isInteger(emp.posicion_tarjeta) ? emp.posicion_tarjeta : null;
	if (pos) {
		if (!tarjetas.length) return pedir('¿De cuál empresa quieres los datos? Dime su nombre o su RIF.', [], S);
		if (pos < 1 || pos > tarjetas.length) return pedir(`Te mostré ${tarjetas.length} ${tarjetas.length === 1 ? 'empresa' : 'empresas'}. ¿Cuál quieres ver?`, tarjetas.slice(0, 4).map((t) => t.nombre), S);
		const t = tarjetas[pos - 1];
		return salida({ accion: 'detalle', tool: 'get_empresa', args: { id: t.id }, queryIntent: 'COMPANY', humanSummary: t.nombre, params: { query: t.nombre }, voz: vozDelAgente(null), busqueda: st.busqueda || null, intent: it });
	}
	const rif = str(emp.rif);
	if (rif && /^[JGVE][\s-]?\d/i.test(rif)) return salida({ accion: 'detalle', tool: 'get_empresa', args: { rif }, queryIntent: 'RIF', humanSummary: rif, params: { query: rif }, voz: vozDelAgente(null), busqueda: st.busqueda || null, intent: it, pide: { rif } });
	const nombre = str(emp.nombre);
	if (nombre) return salida({ accion: 'detalle', tool: 'get_empresa', args: { nombre }, queryIntent: 'COMPANY', humanSummary: nombre, params: { query: nombre }, voz: vozDelAgente(null), busqueda: st.busqueda || null, intent: it, pide: { nombre } });
	return pedir(str(amb.pregunta) || '¿De qué empresa quieres los datos? Dime su nombre o su RIF.', [], S);
}

function pedir(pregunta, opciones, baseS) {
	guardar({ pendiente: { pregunta, opciones: opciones || [], base: baseS } });
	return salida({ accion: 'aclarar', mensaje: pregunta, opciones: opciones || [], intent: it, busqueda: baseS });
}

// 3b. Ambigüedad declarada por el intérprete: una pregunta, cero búsquedas. Como máximo UNA pregunta seguida: si el
// usuario ya contestó la pendiente con contenido, se aplica su respuesta (como sustitución) y no se pregunta otra vez.
const contesto = st.pendiente && cambio === 'responde_aclaracion' && (I.actividad || I.lugares.length || I.sector || I.excluir.length || I.periodo.desde || I.periodo.hasta);
if (contesto && (it.tipo === 'ambigua' || amb.hay === true)) validacion.corregidos.push('segunda pregunta seguida descartada');
if (!contesto && (it.tipo === 'ambigua' || amb.hay === true)) {
	return pedir(str(amb.pregunta) || str(it.respuesta) || '¿Qué tipo de empresa, servicio o producto buscas?', Array.isArray(amb.opciones) ? amb.opciones.filter(str).slice(0, 4) : [], S);
}

// 3c. Contradicciones.
const contradic = [];
if (S.periodo.desde && S.periodo.hasta && S.periodo.desde > S.periodo.hasta) contradic.push('el año inicial es posterior al final');
if (S.sector && S.excluir.some((x) => x.campo === 'sector' && sectorValido(x.valor) === S.sector)) contradic.push(`pides y excluyes el sector ${S.sector}`);
for (const l of S.lugares) if (l.relacion === 'sede' && S.excluir.some((x) => x.campo === 'sede' && limpiaLugar(x.valor) === limpiaLugar(l.texto))) contradic.push(`pides y excluyes la sede en ${l.texto}`);
if (contradic.length) return pedir(`Hay una contradicción: ${contradic.join('; ')}. ¿Cuál de las dos condiciones dejo?`, [], { ...S });

// 3d. Pedir más: la misma búsqueda sin las empresas ya mostradas.
let excluirIds = [];
if (cambio === 'mas') {
	if (!st.busqueda) return pedir('¿Más de qué búsqueda? Dime qué empresas o servicio buscas.', [], vacia);
	excluirIds = (st.mostrados || []).slice(0, 500);
}

// 3e. Compilar con la matriz. Lo que no tiene soporte es una limitación explícita, con oferta.
const filtros = { sin_ampliar: true };
const exp = {};
let lugarParam = null;
const avisos = [];
const limit = [];
const add = (k, v) => { filtros[k] = [...(filtros[k] || []), v].filter((x, i, xs) => xs.indexOf(x) === i); };
for (const l of S.lugares) {
	const t = limpiaLugar(l.texto);
	const c = clase(t);
	if (l.relacion === 'zona_atendida') { limit.push({ tipo: 'zona', lugar: l }); continue; }
	if (c === 'region') {
		if (lugarParam) { limit.push({ tipo: 'dos_regiones', lugar: l }); continue; }
		lugarParam = l.texto;
		avisos.push(l.relacion === 'sede' ? `En la región ${l.texto}, sin ampliar a otras zonas.` : `Con trabajos documentados o sede en la región ${l.texto}, sin ampliar a otras zonas.`);
	} else if (l.relacion === 'sede') {
		c === 'estado' ? add('sede_estados', nombreEstado(t)) : add('sede_ciudades', t);
		avisos.push(`Solo empresas con sede en ${l.texto}.`);
	} else if (l.relacion === 'trabajos') {
		if (c === 'estado') exp.estados = [...(exp.estados || []), nombreEstado(t)];
		else exp.textos = [...(exp.textos || []), l.texto];
		avisos.push(`Solo empresas con trabajos documentados en ${l.texto}.`);
	} else {
		add('lugar_cualquiera', c === 'estado' ? nombreEstado(t) : t);
		avisos.push(`Solo empresas con sede o trabajos documentados en ${l.texto}.`);
	}
}
if (S.periodo.desde) exp.desde = S.periodo.desde;
if (S.periodo.hasta) exp.hasta = S.periodo.hasta;
if (S.trabajos && !exp.estados && !exp.textos && !exp.desde && !exp.hasta) exp.desde = 1900;
if (Object.keys(exp).length) {
	filtros.experiencia = exp;
	if (exp.desde && exp.desde > 1900 || exp.hasta) avisos.push(`Trabajos documentados ${exp.desde && exp.desde > 1900 ? 'desde ' + exp.desde : ''}${exp.hasta ? ' hasta ' + exp.hasta : ''}.`.replace('  ', ' '));
	else if (S.trabajos && !exp.estados && !exp.textos) avisos.push('Solo empresas con trabajos documentados.');
}
if (S.sector) { add('sectores', S.sector); avisos.push(`Solo del sector ${S.sector}.`); }
for (const x of S.excluir) {
	if (x.campo === 'sector') {
		const s = sectorValido(x.valor);
		if (s) { add('excluir_sectores', s); avisos.push(`Sin empresas del sector ${s}.`); } else limit.push({ tipo: 'excluir', x });
	} else if (x.campo === 'sede') {
		const t = limpiaLugar(x.valor);
		if (clase(t) === 'estado') { add('excluir_sede_estados', nombreEstado(t)); avisos.push(`Sin empresas con sede en ${x.valor}.`); } else limit.push({ tipo: 'excluir', x });
	} else if (x.campo === 'empresa') {
		const t = (st.tarjetas || []).find((c) => plano(c.nombre).includes(plano(x.valor)));
		if (t) excluirIds.push(t.id); else limit.push({ tipo: 'excluir', x });
	} else limit.push({ tipo: 'excluir', x });
}
if (excluirIds.length) filtros.excluir_ids = [...new Set(excluirIds)];

if (limit.length) {
	const z = limit.find((l) => l.tipo === 'zona');
	if (z) {
		const resto = { ...S, lugares: S.lugares.filter((l) => l !== z.lugar) };
		const ops = [`Con sede en ${z.lugar.texto}`, `Con trabajos documentados en ${z.lugar.texto}`];
		guardar({ pendiente: { pregunta: 'oferta', opciones: ops, base: resto } });
		return salida({ accion: 'limitacion', mensaje: `El directorio no registra las zonas que atiende cada empresa, así que no puedo filtrar por «atender ${z.lugar.texto}» sin inventarlo. ¿Te sirve buscar empresas con sede allí o con trabajos documentados allí?`, opciones: ops, intent: it, busqueda: resto });
	}
	const x = limit[0];
	const desc = x.tipo === 'dos_regiones' ? `dos regiones a la vez (${x.lugar.texto})` : x.x.campo === 'actividad' ? `excluir una actividad («${x.x.valor}»)` : `excluir «${x.x.valor}»`;
	const resto = { ...S, excluir: S.excluir.filter((e) => e !== x.x), lugares: x.lugar ? S.lugares.filter((l) => l !== x.lugar) : S.lugares };
	const ops = ['Sí, busca sin esa condición', 'No, gracias'];
	guardar({ pendiente: { pregunta: 'oferta', opciones: ops, base: resto } });
	return salida({ accion: 'limitacion', mensaje: `No puedo ${desc} con los datos del directorio sin arriesgarme a mostrarte empresas equivocadas. ¿Quieres que busque sin esa condición?`, opciones: ops, intent: it, busqueda: resto });
}

// 3f. Sin nada que buscar: preguntar.
const acotaFiltro = Object.keys(filtros).some((k) => k !== 'sin_ampliar' && k !== 'excluir_ids');
if (!S.actividad && !acotaFiltro && !lugarParam) return pedir(str(amb.pregunta) || '¿Qué tipo de empresa, servicio o producto buscas?', [], S);

// 3g. Buscar.
let query = S.actividad;
if (query && S.relacion && MATRIZ.catalogos.relacion_a_texto[S.relacion]) {
	const [prefijo, raiz] = MATRIZ.catalogos.relacion_a_texto[S.relacion];
	if (!new RegExp(raiz, 'i').test(plano(query).toLowerCase())) query = `${prefijo} ${query}`;
}
const args = { queryIntent: query ? 'SERVICE' : S.sector ? 'SECTOR' : 'CITY', explain: true, filtros };
if (query) {
	const llano = query.normalize('NFD').replace(/[̀-ͯ]/g, '');
	args.query = llano;
	if (llano !== query) args.resolvedPhrases = [query];
}
if (lugarParam) args.lugar = lugarParam;
if (S.relacion && query) avisos.push(`«${({ fabrica: 'Fabricar', vende: 'Vender', alquila: 'Alquilar', repara: 'Reparar o mantener', transporta: 'Transportar', instala: 'Instalar', ha_ejecutado: 'Haberlo ejecutado' })[S.relacion]}» se busca en lo que declara cada empresa.`);
if (cambio === 'mas') avisos.unshift('Más empresas de la misma búsqueda, sin repetir las que ya te mostré.');
const resumen = [query || (S.sector ? `sector ${S.sector}` : null), ...S.lugares.map((l) => (l.relacion === 'sede' ? `sede en ${l.texto}` : l.relacion === 'trabajos' ? `trabajos en ${l.texto}` : l.texto))].filter(Boolean).join(' · ');
return salida({ accion: 'buscar', tool: 'search_empresas', args, queryIntent: args.queryIntent, humanSummary: resumen || 'Búsqueda de empresas', params: { query: query || resumen }, voz: vozDelAgente({ tool: 'search_empresas', ...(it.voz || {}) }), avisos, busqueda: S, cambio, intent: it });
