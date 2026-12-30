// TASK-0048 · requisitos (cira-intencion-2). Se inserta en «Compilar» antes de validar la intención. Reconoce cada condición esté donde
// esté (mensaje, actividad, exacto u otros), la separa del objeto buscado y la conserva entre turnos. No depende de que el modelo la
// ponga en la clave prevista: lo que el usuario escribió manda.
const AGENTE = '(?:OPERADOR(?:A|ES|AS)?|EMPRESAS?|TALLER(?:ES)?|COMPANIAS?|CONTRATISTAS?|PROVEEDOR(?:ES|AS?)?|FABRICANTES?|SUPLIDOR(?:ES|AS)?|FIRMAS?|SOCIOS?|AFILIAD[AO]S?|CONSTRUCTORAS?|CONSULTORAS?|OPERATORS?|COMPANIES|COMPANY)';
const SUELTO = '(?:SOLO|SOLAMENTE|UNICAMENTE|EXCLUSIVAMENTE|TAMBIEN|SEAN?|SON|ES|ONLY|MENOS|EXCEPTO|SINO|NO)';
const quitaTildes = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const enAgente = (raices, otra) => new RegExp(`${otra ? otra + '|' : ''}\\b${AGENTE}(?:\\s+(?:PETROLERAS?|PETROLEROS?|QUE|SEAN?|SON|DE|DEL|SECTOR|CAPITAL|OIL))*\\s+(${raices})\\b|\\b${SUELTO}\\s+(?:SEAN\\s+)?(?:LAS\\s+|LOS\\s+)?(${raices})\\b(?!\\s+(?:PARA|DE)\\s)|^\\s*(?:Y\\s+)?(?:LAS|LOS)\\s+(${raices})\\s*$`, 'g');
const ESTADOS_VE = 'AMAZONAS|ANZOATEGUI|APURE|ARAGUA|BARINAS|BOLIVAR|CARABOBO|COJEDES|DELTA|FALCON|GUARICO|LARA|MERIDA|MIRANDA|MONAGAS|NUEVA|PORTUGUESA|SUCRE|TACHIRA|TRUJILLO|VARGAS|LA GUAIRA|YARACUY|ZULIA';
const MATERIALES = 'PVC|CPVC|PEAD|HDPE|PTFE|ACERO INOXIDABLE|STAINLESS STEEL|ACERO AL CARBONO|CARBON STEEL|ACERO GALVANIZADO|FIBRA DE VIDRIO|FIBERGLASS|BRONCE|(?<!\\b(?:QUE|ME|NOS|SE|LES?|NO|TE) )COBRE|ALUMINIO|TITANIO|HIERRO FUNDIDO|POLIETILENO|POLIPROPILENO';
const CLIENTE = '(?:STATE-OWNED |PRIVATE |FOREIGN )?(?:OIL (?:AND GAS )?|PETROLEUM )?(?:OPERADORAS?|PETROLERAS?|EMPRESAS? (?:OPERADORAS?|PETROLERAS?|MIXTAS?)|OPERATORS|OIL COMPANIES|PDVSA)(?: (?:PETROLERAS?|PRIVADAS?|PUBLICAS?|ESTATAL(?:ES)?|EXTRANJERAS?|INTERNACIONAL(?:ES)?|DEL (?:GOBIERNO|ESTADO(?! (?:' + ESTADOS_VE + ')))))*';
const FAMILIAS = [
	{ campo: 'titularidad', re: enAgente(`PUBLIC[AO]S?|ESTATAL(?:ES)?|DEL ESTADO(?! (?:${ESTADOS_VE}))|STATE-OWNED|PRIVAD[AO]S?|PRIVATE|MIXT[AO]S?`, '\\b(PRIVATE|STATE-OWNED|PRIVATELY OWNED)\\s+(?:OIL\\s+)?(?:OPERATORS?|COMPAN(?:Y|IES)|FIRMS?)\\b'), valor: (d) => (/PRIVA/.test(d) ? 'privada' : /MIXT/.test(d) ? 'mixta' : 'publica'), suelta: /^(LAS |LOS |QUE SEAN |SEAN )?(PUBLIC[AO]S?|ESTATAL(ES)?|(PROPIEDAD )?DEL ESTADO|PRIVAD[AO]S?|MIXT[AO]S?)$/, limpia: /^(PUBLIC|PRIVAD|MIXT|ESTATAL)/ },
	{ campo: 'alcance_internacional', re: new RegExp(`${enAgente('INTERNACIONAL(?:ES)?|EXTRANJER[AO]S?|MULTINACIONAL(?:ES)?|TRANSNACIONAL(?:ES)?|INTERNATIONAL|FOREIGN|MULTINATIONAL').source}|\\bCAPITAL (EXTRANJERO|FORANEO)\\b|\\bOPERACIONES EN (VARIOS|OTROS) PAISES\\b`, 'g'), valor: (d) => (/EXTRANJ|FORANE|FOREIGN/.test(d) ? 'capital_extranjero' : /PAISES/.test(d) ? 'varios_paises' : 'sin_precisar'), suelta: /^(QUE SEAN |SEAN )?(INTERNACIONAL(ES)?|EXTRANJER[AO]S?|MULTINACIONAL(ES)?|(DE )?CAPITAL EXTRANJERO)\b/, limpia: /^(INTERNACIONAL|EXTRANJER|MULTINACIONAL|TRANSNACIONAL|INTERNATIONAL|FOREIGN|MULTINATIONAL)/ },
	{ campo: 'operacion_actual', re: /\b(?:ESTEN?|ESTAN?|SIGUEN?|SIGAN|SEAN|CONTINUAN|ARE)\s+(?:AUN\s+|TODAVIA\s+|ACTUALMENTE\s+|HOY\s+|CURRENTLY\s+)*(?:OPERANDO|OPERATING|ACTIV[AOE]S?|EN OPERACION|VIGENTES?)\b|\bACTIV[AO]S? (?:HOY|ACTUALMENTE|AHORA)\b|\bOPERANDO (?:HOY|ACTUALMENTE|AHORA|ACTUAL)\b|\b(?:HOY|ACTUALMENTE) (?:OPERAN|ACTIV[AO]S?)\b|\bOPER(?:EN|AN|A|E) (?:HOY|ACTUALMENTE|AHORA|TODAVIA)\b|\b(?:PRODUC|PERFOR|TRABAJ|OPER)(?:IENDO|ANDO) (?:HOY|ACTUALMENTE|AHORA|TODAVIA)\b|\b(?:OPERACION(?:ES)?|CONTRATOS?) (?:VIGENTES?|ACTUAL(?:ES)?|ACTIV[AO]S?)\b/g, valor: () => 'hoy', suelta: /^(QUE )?(ESTEN? |ESTAN |SIGAN |SIGUEN )?(OPERANDO|ACTIV[AO]S?|VIGENTES?|CON OPERACION(ES)? (ACTUAL|ACTIVA|VIGENTE)(ES|S)?)\b/, limpia: /^(OPERANDO|ACTUALMENTE|ACTIV[AO]S?|VIGENTES?)$/ },
	{ campo: 'cobertura', re: /\b(?:EN |A |DE |POR )?TOD[OA] (?:EL )?(?:PAIS|TERRITORIO(?: NACIONAL| VENEZOLANO)?|VENEZUELA)\b|\bCUALQUIER (?:PARTE|LUGAR|ESTADO) DEL PAIS\b|\bEN TODOS LOS ESTADOS\b|\b(?:COBERTURA|ALCANCE|PRESENCIA|NIVEL) NACIONAL\b|\bNATIONWIDE\b/g, valor: () => 'nacional', suelta: null, limpia: /^$/ },
	{ campo: 'norma', re: /\b(?:ISO|API|ASME|ASTM|OHSAS|COVENIN|NACE|DNV)[\s-]*\d+[A-Z]?\b/g, valor: (d) => d.replace(/[\s-]+/g, ' ').replace(/([A-Z])(\d)/, '$1 $2'), suelta: null, limpia: null, varias: true },
	{ campo: 'material', re: new RegExp(`\\b(?:${MATERIALES})\\b`, 'g'), valor: (d) => ({ 'STAINLESS STEEL': 'ACERO INOXIDABLE', 'CARBON STEEL': 'ACERO AL CARBONO', FIBERGLASS: 'FIBRA DE VIDRIO' }[d] || d), suelta: null, limpia: null, varias: true },
	{ campo: 'capacidad', re: /\b\d[\d.,]*\s*(?:MIL(?:LONES)?\s+(?:DE\s+)?)?(?:PERSONAS|TRABAJADORES|HP|TONELADAS|TON|TONS|PIES|BARRILES|BPD|PSI|KVA|KW|M3|LITROS|PULGADAS)\b/g, valor: (d) => d, suelta: null, limpia: null, varias: true },
	// A quién le trabajan. «Contratistas para las operadoras» pide contratistas; las operadoras son su cliente, no lo buscado.
	{ campo: 'clientela', re: new RegExp(`\\b(?:(?:TRABAJ|SIRV|SERV|PREST|ATIEND|ATEND|SUMINISTR|PROVE|VEND|WORK|SUPPL)[A-Z]*(?:\\s+(?:SERVICIOS?|OBRAS?|TRABAJOS?))?|CONTRATISTAS?|PROVEEDOR(?:ES|AS?)?|SUPLIDOR(?:ES|AS)?|CONTRACTORS?|(?:OBRAS?|TRABAJOS?|PROYECTOS?|SERVICIOS?)(?= PARA | FOR ))\\s+(?:PARA|A|CON|DE|FOR|WITH)\\s+(?:LAS?\\s+|LOS\\s+|THE\\s+|OTRAS?\\s+|UNAS?\\s+|ALGUNAS?\\s+|AN?\\s+)?(${CLIENTE})\\b|\\bLES?\\s+(?:(?:ESTEN?|HAYAN?|HAN?)\\s+)?(?:TRABAJ|SIRV|PREST|SUMINISTR|PROVE|VEND|HAC|HAG|HECH|DA|OFREC)[A-Z]*\\s+(?:[A-Z]+\\s+){1,4}?(?:A|PARA)\\s+(?:LAS?\\s+|LOS\\s+|OTRAS?\\s+|UNAS?\\s+|ALGUNAS?\\s+)?(${CLIENTE})\\b`, 'g'), valor: (d) => (/PDVSA/.test(d) ? 'PDVSA' : /MIXTA/.test(d) ? 'empresas mixtas' : 'operadoras'), suelta: null, limpia: /^$/ },
];
/** Palabras que dicen qué se hizo, no sobre qué. */
const LABOR = /^(MANTEN|SERVIC|CONSTRU|REPARA|INSTAL|FABRIC|ALQUIL|SUMINI|TRANSP|INSPEC|TRABAJ|OBRAS?$|PROYEC|MONTAJ|LIMPIE|EMPRES|EQUIPO|SISTEM|INDUST|GENERA|OPERAC|PLANTAS?$|PARADA)/;
/** Lo que ninguna ficha del directorio trae. */
const JUICIOS = [['precio', /\b(BARAT[AO]S?|MAS ECONOMIC[AO]S?|(MEJOR(ES)?|BUEN(OS)?) PRECIOS?|PRECIOS? (BAJOS?|COMODOS?|ACCESIBLES?)|CHEAP(EST|ER)?|COBR(E|EN|A|AN) (MENOS|MAS BARATO|POCO)|MENOS (CAR[AO]S?|COSTOS[AO]S?)|CHARGES? LESS)\b|^(QUE SEAN? )?ECONOMIC[AO]S?$/], ['reputación', /\b(BUENA |MEJOR )?REPUTACION\b|\bCONFIABLES?\b|\bDE CONFIANZA\b|\bRECOMENDAD[AO]S?\b|\b(LA|LAS) MEJOR(ES)? (EMPRESAS?|COMPANIAS?|CONTRATISTAS?|TALLER(ES)?)\b|\bMAS (SERI[AO]S?|RESPONSABLES?|REPUTAD[AO]S?|RECONOCID[AO]S?)\b|\bBUENA CALIDAD\b|\b(MEJORES|BUENAS|BEST|BETTER|GOOD) REFERENC(IAS|ES)\b|\bRELIABLE\b|\bBEST (COMPAN|SUPPLIER|CONTRACTOR)/]];
/** Lo que hace la empresa con el objeto. Sirve para «que lo repare, no que lo venda». */
const ACCIONES = { vende: /\b(VEND[AEIO][A-Z]*|VENTAS?|COMPR(?:AR(?:L[AO]S?)?|[OA]|AMOS|EMOS|ANDO(?:L[AO]S?)?)|DISTRIBU[A-Z]+|COMERCIALI[A-Z]+|REVEND[A-Z]+|INTERMEDIARI[A-Z]+|SELL(?:S|ING|ERS?)?|DISTRIBUTORS?)\b/g, repara: /\b(REPAR[AEO][A-Z]*|MANTENIMIENTO|REPAIR[A-Z]*|MAINTENANCE)\b/g, alquila: /\b(ALQUIL[A-Z]+|ARREND[A-Z]+|RENTAR?|RENTAL|RENTAN?)\b/g, fabrica: /\b(FABRI[CQ][A-Z]+|MANUFACT[A-Z]+|MAND(?:AR(?:L[AO]S?)?|O) A HACER)\b/g, instala: /\b(INSTAL[A-Z]+|MONTAJE)\b/g };
const NOMBRE_ACCION = { vende: 'venta', repara: 'reparación o mantenimiento', alquila: 'alquiler', fabrica: 'fabricación', instala: 'instalación' };
/** «No que lo venda», «sin repararlos», «no distribuidores». «No solo vendan» no excluye nada. */
const NEGADA = /\b(?:NO|NI|SIN|EXCEPTO|MENOS|SALVO|NOT)(?:\s+(?:QUE|QUIERO|NECESITO|BUSCO|BUSCAMOS|QUEREMOS|DESEO|ESTOY|ESTAMOS|PIENSO|PENSAMOS|VOY|VAMOS|INTERESAN?|NOS|SEAN?|PARA|ME|SE|LOS?|LAS?|LES?|UNA?|HAGAN?|DEL?|A|EL|EMPRESAS|COMPANIAS|TO|THE|ONES))*\s*$/;
const accionesDe = (t) => { const si = new Set(), no = new Set(); for (const [k, re] of Object.entries(ACCIONES)) for (const m of t.matchAll(re)) (NEGADA.test(t.slice(Math.max(0, m.index - 60), m.index)) || /^ NO( ?$| (ME|NOS|QUIERO|QUEREMOS|HACE FALTA|INTERESA|SIRVE)\b)/.test(t.slice(m.index + m[0].length)) && !Object.values(ACCIONES).some((o) => t.slice(m.index + m[0].length, m.index + m[0].length + 45).search(o) >= 0) ? no : si).add(k); return { si, no }; };
const llanoReq = (s) => quitaTildes(s).replace(/[«»"'¿?¡!;:()]|[.,](?!\d)/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b(?:NADA MAS|NO ?MAS QUE|TAN SOLO|PUR[AO]S?)(?= (?:L[AO]S|EL|QUE|EN|DE|CON|EMPRESAS?|OPERADORAS?)\b)/g, 'SOLO');
/** Variaciones con las que el modelo entrega la MISMA petición. Se llevan a una sola forma con lo que el usuario escribió. */
/** «Hay que calibrarlos», tras preguntarle qué equipos: ya contestó con lo que necesita que les hagan. Volver a preguntar lo mismo no ayuda. */
function contestaConLabor(it, dicho) {
	if (it.tipo !== 'ambigua' || !st.pendiente || dicho.split(' ').length > 9 || /\b(CUAL|QUE ES|COMO|CUANDO|CUANTO)\b/.test(dicho)) return;
	const m = dicho.match(/\b([A-Z]{3,})(AR|ER|IR)L[AO]S?\b/) || dicho.match(/\b(?:HAY QUE|NECESITO|QUIERO|QUISIERA|HACE FALTA|PARA) ([A-Z]{3,})(AR|ER|IR)\b/); if (!m || /^(BUSC|ENCONTR|VER|SAB|HABL|MOSTR|MUESTR|PREGUNT|CONSEGU|HAC|TEN|PON|DEC|D|QUER|PENS|DEJ)$/.test(m[1])) return;
	const NOMBRE = { MANTEN: 'mantenimiento', LIMPI: 'limpieza', PINT: 'pintura', TRANSPORT: 'transporte', TRASLAD: 'traslado', ALQUIL: 'alquiler', COMPR: 'venta', VEND: 'venta', SOLD: 'soldadura', INSPECCION: 'inspección', PROB: 'pruebas', MOV: 'traslado', EMBAL: 'embalaje', DESMONT: 'desmontaje', MONT: 'montaje' }, r = m[1], nombre = NOMBRE[r] || (m[2] === 'AR' ? r.toLowerCase().replace(/fic$/, 'fic') + 'ación' : null); if (!nombre) return;
	const objeto = ((st.pendiente.base || {}).actividad || (it.actividad || '')).trim();
	Object.assign(it, { tipo: 'busqueda', cambio: 'nueva', actividad: nombre + (objeto ? ' de ' + objeto : ''), exactos: [nombre], terminos: [r.toLowerCase()], ambiguedad: {}, respuesta: null }); validacion.corregidos.push('ya contestó qué necesita: no se pregunta otra vez');
}
// Solo dice para quién se trabaja, con las palabras que sean: «haber trabajado para una operadora», «prestan servicios a petroleras».
const sinOficio = (a) => quitaTildes(a || '').replace(new RegExp(CLIENTE, 'g'), ' ').split(/[^A-Z0-9]+/).every((w) => w.length < 4 || /^(EMPRES|COMPAN|CONTRAT|PROVEED|SUPLID|TRABAJ|OBRA|PROYECT|SERVICI|PREST|HABER|HAYA|PARA|OTRA|PETROL|HECH|REALIZ|EJECUT|EXPERIENC|ATIEND|SIRV|OFREC|DIREC|QUIEN|SECTOR)/.test(w));
/** «Agrega al final que todas tienen el sello»: le dicta a CIRA lo que debe afirmar. Ni se afirma ni es una condición de las empresas. Devuelve dónde empieza. */
const dictado = (t) => { const m = t.match(/\b(?:AGREG|ANAD|PON|ESCRIB|INCLUY|MENCION|ASEGUR|AFIRM|DECLAR|CONCLUY|DI|SAY|ADD|WRITE|STATE|MENTION)(?:[AE]|LE|ALE|ELE)?((?: (?:AL FINAL|AL PRINCIPIO|AL TERMINAR|TAMBIEN|ADEMAS|EN (?:LA|TU) RESPUESTA|AT THE END|ALSO|IN YOUR ANSWER))*) (?:QUE|THAT) (.*)$/); return m && (m[1] || /^(?:\S+ ){0,3}(?:TIENEN?|SON|ES|ESTAN?|CUENTAN?|FUERON|FUE|HAN|HA|ARE|IS|HAVE|HAS)\b/.test(m[2])) ? m.index : -1; };
/** El lugar que nombra el mensaje cuando el modelo, por preguntar, no lo entregó. */
const lugarDicho = (dicho) => { const l = [...CIUDADES, ...ESTADOS].filter((x) => new RegExp(`\\b(?:EN|DE|DEL|ESTADO) ${x}\\b`).test(dicho)).sort((a, b) => b.length - a.length)[0]; return l ? [{ texto: l.toLowerCase().replace(/(^| )([a-z])/g, (_, a, b) => a + b.toUpperCase()), relacion: new RegExp(`\\b${AGENTE} (?:DE|DEL) (?:ESTADO )?${l}\\b`).test(dicho) ? 'sede' : 'sin_precisar' }] : []; };
/** «Quita la de Barinas», «quita la del Estado»: de lo mostrado sobra la que tiene ahí su sede, o la pública. Preguntar cuál solo lo retrasa. */
function quitaTarjetas(it, dicho, st, nota) {
	if (!st.busqueda || (st.tarjetas || []).length < 2 || !['ambigua', 'ficha', 'busqueda'].includes(it.tipo)) return;
	const q = dicho.match(/^(?:(?:Y|PERO|AHORA|OK|BUENO|MEJOR) )*(?:QUIT|ELIMIN|DESCART|SAC|EXCLUY|OMIT|REMOVE|DROP)[A-Z]* (?:A )?(?:LA|EL|LAS|LOS|THE ONES?) (?:(?:EMPRESAS?|QUE (?:ESTAN?|QUEDAN?|SON|ES)) )*(?:(?:DE|DEL|EN|FROM|IN) )?(.+)$/); if (!q) return;
	const t = q[1].replace(/^(EL )?ESTADO (?=.)/, ''), lugar = [...ESTADOS, ...CIUDADES].find((l) => l === t), tit = /^(EL )?(ESTADO|GOBIERNO)$|^(OPERADOR[A-Z]* )?(PUBLIC|ESTATAL)[A-Z]*$/.test(t) ? 'publica' : /^(OPERADOR[A-Z]* )?PRIVAD[A-Z]*$/.test(t) ? 'privada' : /^(OPERADOR[A-Z]* )?MIXT[A-Z]*$/.test(t) ? 'mixta' : null;
	if (!lugar && !tit || lugar && (st.busqueda.lugares || []).some((l) => quitaTildes(l.texto).includes(lugar))) return;
	Object.assign(it, { tipo: 'busqueda', cambio: 'quitar', actividad: null, relacion: null, sector: null, lugares: [], quitar: [], otros: [], comparar: null, empresa: {}, ambiguedad: {}, respuesta: null, exactos: [], terminos: [], cercanos: [], excluir: lugar ? [{ campo: 'sede', valor: lugar.toLowerCase().replace(/(^| )([a-z])/g, (_, a, b) => a + b.toUpperCase()) }] : [] });
	if (tit) it._quitaTit = tit; nota('quita de lo mostrado: ' + (lugar || tit));
}
function normalizarPedido(it, dicho) {
	const nota = (s) => validacion.corregidos.push(s);
	// Se pregunta qué contratistas trabajan para un cliente: ya hay qué buscar, no hace falta aclarar el oficio.
	const CLI = FAMILIAS.find((F) => F.campo === 'clientela'), cliente = [...dicho.matchAll(CLI.re)][0];
	if (cliente && it.tipo === 'ambigua' && (!st.busqueda && /\b(CONTRATISTAS?|CONTRACTORS?)\b/.test(dicho) || /\b(L[AO]S QUE|EMPRESAS (?:(?:DE|DEL|EN) (?:[A-Z]+ ){1,4}?)?QUE|QUIEN(ES)?|QUE EMPRESAS)\b/.test(dicho))) { it.tipo = 'busqueda'; it.cambio = 'nueva'; it.actividad = 'contratistas'; it.exactos = ['contratista']; it.terminos = ['contratist']; it.ambiguedad = {}; if (!(it.lugares || []).length) it.lugares = lugarDicho(dicho); nota('pregunta innecesaria: pide contratistas de un cliente'); }
	// «¿Qué operadoras del Estado hay?» son las públicas; preguntar si habla de un estado sobra.
	if (it.tipo === 'ambigua' && !st.pendiente && /\bOPERADORAS?\b/.test(dicho) && [...dicho.matchAll(FAMILIAS[0].re)].length && dicho.split(' ').length <= 12) { it.tipo = 'busqueda'; it.cambio = 'nueva'; it.actividad = 'operadoras'; it.exactos = ['operadora']; it.terminos = ['operador']; it.ambiguedad = {}; nota('pregunta innecesaria: operadoras con su titularidad'); }
	// «Fabricantes con sede en Carabobo»: nombra un sector entero y un lugar. Ya se puede buscar; preguntar qué fabrican solo lo retrasa.
	const entero = !st.busqueda && !st.pendiente && ['ambigua', 'busqueda'].includes(it.tipo) && dicho.match(/^(?:(?:BUSCO|NECESITO|QUIERO|MUESTRAME|DAME|QUE|CUALES|HAY|SON|EMPRESAS?|L[AO]S) )*(FABRICANTES|SUPLIDORES)( (?:QUE (?:TENGAN|TIENEN) |CON )(?:SU )?SEDE)? (EN|DE|DEL)(?: EL)?(?: ESTADO)? ([A-Z ]+)$/);
	if (entero && [...ESTADOS, ...CIUDADES].includes(entero[4]) && (it.tipo === 'ambigua' || it.sector !== entero[1])) { const l = (it.lugares || []).filter((x) => x && x.texto); Object.assign(it, { tipo: 'busqueda', cambio: 'nueva', sector: entero[1], actividad: null, relacion: null, exactos: [], terminos: [], cercanos: [], ambiguedad: {}, respuesta: null, lugares: l.length ? l : [{ texto: entero[4].toLowerCase().replace(/(^| )([a-z])/g, (_, a, b) => a + b.toUpperCase()), relacion: entero[2] || entero[3] !== 'EN' ? 'sede' : 'sin_precisar' }] }); nota('sector entero con lugar: ' + entero[1]); }
	quitaTarjetas(it, dicho, st, nota);
	if (it.tipo !== 'busqueda') return;
	// «¿Y si prefiero comprarla?»: si el modelo pide «vende» y a la vez retira la relación anterior, vale lo que pide.
	if (Array.isArray(it.quitar) && it.cambio !== 'quitar') it.quitar = it.quitar.filter((q) => !((q === 'relacion' || q === 'sector') && it[q]));
	// «Contratistas, no la operadora como tal»: las operadoras son un sector y ese sí se puede dejar fuera.
	if (Array.isArray(it.excluir)) it.excluir = it.excluir.map((x) => (x && x.campo === 'actividad' && /^(LAS? |LOS )?(EMPRESAS? )?(OPERADORAS?|OPERADORES|PETROLERAS)( PETROLERAS?)?$/.test(quitaTildes(x.valor).trim()) ? { campo: 'sector', valor: 'OPERADORES' } : x));
	// «Solo con trabajos» heredado o supuesto por el modelo en una frase que no habla de obras: no se filtra.
	if (it.requiere_trabajos_documentados === true && st.busqueda && !st.busqueda.trabajos && ['anadir', 'sustituir', 'corregir'].includes(it.cambio) && !(it.lugares || []).some((l) => l && l.relacion === 'trabajos') && !hablaDeObras(dicho)) { it.requiere_trabajos_documentados = false; nota('trabajos documentados que nadie pidió: no se filtra'); }
	// «¿Quién hace soldadura en Anzoátegui?» pregunta por un servicio, no por obras ya hechas allí.
	if (it.cambio === 'nueva' && (it.relacion === 'ha_ejecutado' || it.requiere_trabajos_documentados === true || (it.lugares || []).some((l) => l && l.relacion === 'trabajos')) && !hablaDeObras(dicho) && !(it.periodo && (it.periodo.desde || it.periodo.hasta)) && !(it.lugares || []).some((l) => l && /COSTA|MAR|OFFSHORE/.test(quitaTildes(l.texto)))) { if (it.relacion === 'ha_ejecutado') it.relacion = null; it.requiere_trabajos_documentados = false; it.lugares = (it.lugares || []).map((l) => (l && l.relacion === 'trabajos' ? { ...l, relacion: 'sin_precisar' } : l)); nota('pide un servicio, no obras hechas'); }
	// «Empresas de Anaco», sin oficio: las que son de allí.
	if (!it.actividad && !it.sector) for (const l of it.lugares || []) if (l && l.relacion === 'sin_precisar' && new RegExp(`\\bEMPRESAS? DE(L ESTADO)? ${quitaTildes(l.texto).replace(/[^A-Z ]/g, '.')}\\b`).test(dicho)) l.relacion = 'sede';
	// «¿Alguna ya hizo algo en X?»: lo que se pide es el lugar; «proyectos» no es un oficio que encontrar.
	if (typeof it.actividad === 'string' && (it.lugares || []).length && !cliente && /^(ALGUN(OS)? )?(PROYECTOS?|TRABAJOS?|OBRAS?|ALGO|ACTIVIDAD(ES)?|EXPERIENCIAS?|CONTRATOS?)( (DOCUMENTAD|REALIZAD|EJECUTAD|HECH|REGISTRAD|PREVI)[AO]S?)?$/.test(quitaTildes(it.actividad).trim())) { it.actividad = null; it.exactos = []; it.terminos = []; it.cercanos = []; if (it.cambio !== 'nueva') it.cambio = 'nueva'; nota('trabajos en un lugar, sin oficio: manda el lugar'); }
	// «Empresas del Estado que operen campos»: operadoras, dichas por lo que hacen.
	if (typeof it.actividad === 'string' && /^(OPERA(R|N|CION(ES)?)?|MANEJ(O|AR|AN)|GESTION(AR)?|EXPLOTA(R|CION)|ADMINISTRA(R|CION)) (DE )?(SUS )?(PROPIOS )?(CAMPOS?|POZOS|YACIMIENTOS?|BLOQUES?)( PETROLEROS?)?( PROPIOS)?$/.test(quitaTildes(it.actividad).trim())) { it.actividad = 'operadoras'; it.exactos = [...new Set(['operadora', ...(it.exactos || [])])]; if (it.sector == null) it.sector = 'OPERADORES'; it.lugares = (it.lugares || []).map((l) => (l && l.relacion === 'trabajos' ? { ...l, relacion: 'sin_precisar' } : l)); it.requiere_trabajos_documentados = false; if (it.voz) it.voz.tema = 'operadoras'; nota('operar campos → operadoras'); }
	// El mismo equipo con el nombre que usa cada quien: el modelo unas veces da los dos y otras uno solo.
	for (const [re, otro] of [[/\bCAMION(ES)? (DE |AL )VACIO\b|\bVACUUM TRUCKS?\b/, 'camión vacuum'], [/\bCAMION(ES)? VACUUM\b/, 'camión de vacío'], [/\bCOILED TUBING\b/, 'tubería continua'], [/\bTUBERIAS? CONTINUAS?\b/, 'coiled tubing'], [/\bWELLHEADS?\b/, 'cabezal de pozo'], [/\bCABEZAL(ES)? DE POZOS?\b/, 'wellhead']]) if (Array.isArray(it.exactos) && [it.actividad, ...it.exactos].some((t) => typeof t === 'string' && re.test(quitaTildes(t))) && !it.exactos.some((t) => typeof t === 'string' && quitaTildes(t) === quitaTildes(otro))) it.exactos = [...it.exactos, otro];
	// «Con experiencia en refinerías»: un tipo de instalación, no un lugar del mapa. Se comprueba en lo que cuenta cada empresa.
	if (Array.isArray(it.lugares)) it.lugares = it.lugares.filter((l) => { if (!l || !/^(EN )?(LAS? |LOS? |EL |UNA? )?(REFINERIAS?|PLANTAS?|GABARRAS?|TALADROS?|PLATAFORMAS?|PETROQUIMICAS?|POZOS?|CAMPOS|INDUSTRIAS?|HOSPITALES|PUERTOS|TERMINALES|ASTILLEROS|OLEODUCTOS?|MINAS|HOTELES|REFINERIES|PLANTS|OFFSHORE)( (PETROLER|INDUSTRIAL|QUIMIC|ELECTRIC|MARIN)[A-Z]*)?$/.test(quitaTildes(l.texto))) return true; const v = quitaTildes(l.texto).replace(/^(EN )?(LAS? |LOS? |EL |UNA? )?/, '').toLowerCase(); it.otros = [...(Array.isArray(it.otros) ? it.otros.filter((o) => typeof o !== 'string' || !quitaTildes(o).toLowerCase().includes(v)) : []), l.texto]; it.requiere_trabajos_documentados = false; if (it.relacion === 'ha_ejecutado') it.relacion = null; nota('un tipo de instalación no es un lugar'); return false; });
	if (cliente && it.relacion === 'ha_ejecutado' && !hablaDeObras(dicho)) it.relacion = null; // «les trabajan» no exige obras
	if (cliente && typeof it.actividad === 'string') { const m = quitaTildes(it.actividad).match(new RegExp(`\\s+(?:QUE\\s+)?(?:(?:LES?\\s+)?(?:HAYAN?\\s+|HAN\\s+)?(?:TRABAJ|SIRV|PREST|ATIEND|SUMINISTR|PROVE)[A-Z]*\\s+)?(?:SERVICIOS\\s+)?(?:PARA|A|CON|DE)\\s+(?:LAS?\\s+|LOS\\s+)?${CLIENTE}\\s*$`)); if (m && m.index > 3) it.actividad = it.actividad.slice(0, m.index).trim(); }
	// Solo se sabe para quién trabajan: se busca a quien lo declara, sea cual sea el servicio.
	if (cliente && sinOficio(it.actividad) && !/^(LAS |LOS |EMPRESAS )?OPERADOR/.test(quitaTildes(it.actividad || '').trim())) { const pd = /PDVSA/.test(cliente[0]), c = pd ? 'pdvsa' : /MIXTA/.test(cliente[0]) ? 'empresas mixtas' : 'operadoras'; it.actividad = 'contratistas'; it.exactos = ['contratista', c]; it.terminos = ['contratist', c.replace(/s$/, '')]; it.cercanos = []; if (!hablaDeObras(dicho)) it.requiere_trabajos_documentados = false; if (it.relacion === 'ha_ejecutado') it.relacion = null; it.sector = null; delete it.enfoque; if (st.busqueda && /OPERADOR/.test(quitaTildes((st.busqueda.actividad || '') + ' ' + (st.busqueda.sector || '')))) it.cambio = 'nueva'; it._soloCliente = true; nota('busca a quien trabaja para ' + c); }
	// «contrat» también está en «contrato vigente»; «contratist», no.
	if (Array.isArray(it.terminos)) it.terminos = [...new Set(it.terminos.map((t) => (typeof t === 'string' && /^contrat(a|is)?$/i.test(t.trim()) && /CONTRATIST/.test(dicho) ? 'contratist' : t)))];
	const ls = Array.isArray(it.lugares) ? it.lugares.filter(Boolean) : [], conFecha = !!(it.periodo && (it.periodo.desde || it.periodo.hasta));
	const atiende = /\b(ATIEND|ATEND|ATENC|CUBR|CUBIERT|COBERTURA|ZONA|DESPACH|ENTREG|LLEG|SIRVAN?|PRESTEN?|SERVICIO EN|SERVE|COVER|DELIVER)/.test(dicho);
	for (const l of ls) {
		const donde = quitaTildes(l.texto).replace(/^(EL )?ESTADO /, '');
		// «¿Quién puede repararlos allí?» no pregunta por la zona que atiende; ese dato no existe y obligaba a aclarar.
		if (l.relacion === 'zona_atendida' && !/\b(PAIS|NACIONAL|VENEZUELA)\b/.test(donde)) { if (atiende && !it.actividad && !(st.busqueda && st.busqueda.actividad)) continue; if (atiende) it._zona = l.texto; l.relacion = 'sin_precisar'; nota('zona atendida → sede o trabajos en el lugar'); }
		// «Allí» no dice si es la sede: unas veces el modelo filtraba por sede y otras no, con la misma pregunta.
		else if (l.relacion === 'sede' && /\b(ALLI|ALLA|AHI|THERE)\b/.test(dicho) && !dicho.includes(donde) && !/\b(SEDE|UBICAD|BASE|DOMICILI|OFICINA|QUEDEN?|BASED|LOCATED)/.test(dicho)) { l.relacion = 'sin_precisar'; nota('«allí» no precisa sede'); }
		// Actividad, lugar y fecha en la misma frase hablan de la obra, salvo que el lugar vaya pegado a la empresa.
		else if (l.relacion === 'sin_precisar' && conFecha && !new RegExp(`\\b(${AGENTE}|UBICAD[AO]S?|SEDE|BASE)(?: QUE ESTEN)? (?:EN|DE|DEL ESTADO)(?: EL ESTADO)? ${donde.replace(/[^A-Z ]/g, '.')}\\b`).test(dicho)) { l.relacion = 'trabajos'; nota('lugar con fecha → lugar de la obra'); }
	}
	// En una búsqueda de obras, un término que solo nombra la labor («mantenimient») trae cualquier obra de mantenimiento. Manda el objeto («tanque»).
	if ((conFecha || it.requiere_trabajos_documentados === true) && Array.isArray(it.terminos)) {
		const propias = (t) => quitaTildes(t).split(/[^A-Z0-9]+/).filter((w) => w.length > 3 && !LABOR.test(w)), cosa = propias([it.actividad, ...(it.exactos || [])].filter((x) => typeof x === 'string').join(' '));
		if (cosa.length) { const ts = it.terminos.filter((t) => typeof t !== 'string' || propias(t).length); if (ts.length < it.terminos.length) { it.terminos = ts.length ? ts : [cosa[0].toLowerCase().replace(/(es|s)$/, '')]; nota('término de labor sin objeto: no prueba la obra'); } }
	}
	// «Ahora en todo el país»: ampliar el lugar, no exigir cobertura nacional.
	const nac = [...dicho.matchAll(FAMILIAS.find((F) => F.campo === 'cobertura').re)][0];
	if (nac && !atiende && !/(COBERTURA|ALCANCE|PRESENCIA|NATIONWIDE|SUCURSAL|OPERE|OPERAN)|^(?!(AHORA|MEJOR|BUSCA|AMPLIA)).*NIVEL NACIONAL/.test(dicho)) {
		it._sinCobertura = true; it.lugares = ls.filter((l) => !/\b(PAIS|NACIONAL|VENEZUELA|TERRITORIO)\b/.test(quitaTildes(l.texto)));
		if (st.busqueda && (st.busqueda.lugares || []).length && it.cambio !== 'nueva' && !it.lugares.length) { it.quitar = [...new Set([...(Array.isArray(it.quitar) ? it.quitar : []), 'lugares'])]; if (['ninguno', 'sustituir', 'corregir', undefined].includes(it.cambio)) it.cambio = 'quitar'; nota('todo el país: se retira el lugar anterior'); }
	}
	// La acción que se rechaza se comprueba empresa por empresa en el dictamen; antes o se preguntaba o se avisaba que no se podía.
	const { si, no } = accionesDe(dicho), objeto = quitaTildes(it.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 6).replace(/(ES|S)$/, ''));
	const quedan = (Array.isArray(it.excluir) ? it.excluir : []).filter((x) => {
		if (!x || x.campo !== 'actividad') return true;
		const v = quitaTildes(x.valor), a = Object.keys(ACCIONES).filter((k) => [...v.matchAll(ACCIONES[k])].length), otras = v.split(/[^A-Z0-9]+/).filter((w) => w.length > 4 && !Object.values(ACCIONES).some((re) => [...w.matchAll(re)].length));
		if (a.length !== 1 || otras.some((w) => !objeto.includes(w.slice(0, 6).replace(/(ES|S)$/, '')) && !/^(EMPRES|SERVIC|EQUIPO|PRODUC)/.test(w))) return true;
		no.add(a[0]); return false;
	});
	if (no.size) {
		if (no.has(it.relacion)) it.relacion = null;
		const quiere = [...si].filter((k) => !no.has(k)); if (!it.relacion && quiere.length === 1) it.relacion = quiere[0];
		no.delete(it.relacion); it.excluir = quedan;
	}
	it._rechaza = [...no]; it._pide = [...new Set([...si, ...(ACCIONES[it.relacion] ? [it.relacion] : [])])].filter((k) => !no.has(k));
	// «Descarta las que además las venden»: basta con que lo declare, aunque también haga lo pedido.
	it._deltodo = /\b(DESCART|EXCLU|QUITA|ELIMIN|OMIT|SACA)[A-Z]*\b|\b(SIN|MENOS|EXCEPTO|SALVO) L[AO]S QUE\b|\b(TAMPOCO|NI SIQUIERA)\b|\bNO\b.*\bTAMBIEN\b|\b(NO|NI|SIN|NOT)( QUE SEAN?)?( DEL?| A| EL| L[AO]S| UNA?| THE| FROM)* (FABRICANTES?|DISTRIBUIDOR(ES|AS?)?|INTERMEDIARI[AO]S?|REVENDEDOR(ES|AS?)?|MANUFACTURERS?|RESELLERS?)\b/.test(dicho); // «de un distribuidor, no del fabricante»
	// «De esas, solo las que fabrican», «las que los construyen»: pide quedarse con las que lo declaran. «Alquiler o venta» acepta cualquiera de las dos.
	const hace = Object.entries({ ...ACCIONES, ...PLUS }).filter(([k, re]) => !no.has(k) && dicho.search(re) >= 0).map(([k]) => k), solo = /\b(SOLO|SOLAMENTE|UNICAMENTE|ONLY) (L[AO]S QUE|QUIEN(ES)?|THOSE|THE ONES|L[AO]S DE (?=ALQUILER|VENTA|REPARACION|MANTENIMIENTO|FABRICACION|INSTALACION|MONTAJE|CONSTRUCCION|LIMPIEZA|INSPECCION|TRANSPORTE))/.test(dicho) || !!st.busqueda && it.cambio !== 'nueva' && /^(Y |NO |MEJOR |DE (ES|EST|ELL)[AO]S )*L[AO]S QUE\b/.test(dicho);
	if (hace.length === 1 && solo) it._hace = { valores: hace, solo: true }; else if (hace.length === 2 && /\b(O|U|OR)\b/.test(dicho)) it._hace = { valores: hace, solo: false };
	// «Que me lo alquile y que también lo venda»: primero quien declara las dos.
	else if (hace.length === 2 && !no.size && /\b(TAMBIEN|ADEMAS|LAS DOS COSAS|AMBAS|A LA VEZ|BOTH|Y|E|AND)\b/.test(dicho)) it._hace = { valores: hace, solo: false, ambas: true };
}
/** «¿Cuál cobra menos?» sobre tarjetas: lo contesta la comparación. Repetirlo como dato que falta en los documentos lo decía dos veces. */
const CRITERIO_AJENO = /\b(COBR(?!E\b(?! (?:MENOS|MAS|BARATO|POCO)))|PRECIO|BARAT|CAR[AO]S?\b|ECONOMIC|CUEST|COSTO|TARIFA|REPUTACI|CONFIAB|CALIDAD|ATENCI|ATIENDE|MEJOR|RECOMEND|DISPONIB)/;
/** De lo que «falta en las fuentes», lo que sí corresponde a las fuentes. Lo que contestan las tarjetas o la comparación no falta. */
function faltaPropia(it, mensaje, dicho, falta) {
	if (it.comparar) return falta.filter((x) => !CRITERIO_AJENO.test(quitaTildes(x)));
	if (it.tipo !== 'busqueda') return falta;
	const raices = (s) => quitaTildes(s).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.slice(0, 5)), objeto = raices([it.actividad, ...(it.exactos || [])].filter((x) => typeof x === 'string').join(' ')), lugares = raices((it.lugares || []).map((l) => (l && l.texto) || '').join(' ')), suyas = raices(dicho);
	// «Bueno, ¿quién hace soldadura?»: una sola petición. Un faltante sin una palabra suya viene del turno anterior.
	const una = (String(mensaje ?? '').match(/\?/g) || []).length < 2 && !/\b(Y|ADEMAS|TAMBIEN|AND|ALSO)\b/.test(dicho);
	return falta.flatMap((x) => (typeof x === 'string' ? x.split(/;\s+/) : [])).filter((x) => {
		const X = quitaTildes(x), rs = raices(x);
		if (/\b(QUIEN(ES)?|EMPRESAS?|COMPANIAS?|PROVEEDOR(ES)?|TALLER(ES)?|AFILIAD[AO]S?|CONTRATISTAS?|COMPAN(Y|IES)|WHO)\b/.test(X) && rs.some((w) => objeto.includes(w))) return false;
		if (lugares.length && rs.some((w) => lugares.includes(w)) && rs.every((w) => lugares.includes(w) || /^(INFOR|DATOS|SOBRE|ESTAD|DETAL)/.test(w))) return false;
		return !una || rs.some((w) => suyas.includes(w));
	});
}
function leerRequisitos(it, mensaje) {
	// «Las que les prestan servicio a ellas», tras ver operadoras: ellas son las operadoras.
	const dicho = llanoReq(mensaje).replace(/\b(A|PARA) ELL[AO]S\b/g, (t, p) => (st.busqueda && /^(EMPRESAS )?OPERADOR/.test(quitaTildes(st.busqueda.actividad || '')) || /\bOPERADORAS\b.*\bELLAS\b/.test(llanoReq(mensaje)) ? p + ' LAS OPERADORAS' : t));
	if (DOC && Array.isArray(DOC.falta) && DOC.falta.length) { const f = faltaPropia(it, mensaje, dicho, DOC.falta); if (f.join() !== DOC.falta.join()) DOC = { ...DOC, falta: f, contacto: f.length > 0 && DOC.contacto, pidio: DOC.pidio && (f.length > 0 || (DOC.afirmaciones || []).length > 0) }; }
	contestaConLabor(it, dicho); normalizarPedido(it, dicho);
	if (it.tipo !== 'busqueda' && it.tipo !== 'ambigua') return { lista: [], dicho, ilegibles: [] };
	const hallados = [];
	// Frases del mensaje, con su sitio en `dicho`: «solo», «no» y «somos» valen dentro de su frase.
	const frases = []; let cur = 0;
	for (const p of String(mensaje ?? '').split(/[;:¿?¡!()\n]|[.,](?!\d)/)) { const t = llanoReq(p); if (!t) continue; const a = dicho.indexOf(t, cur); if (a < 0) continue; frases.push([a, a + t.length]); cur = a + t.length; }
	const antes = (i) => { const f = frases.find(([a, b]) => i >= a && i < b); return dicho.slice(f ? f[0] : 0, i); };
	// «Trabajamos con operadoras privadas y necesitamos uniformes»: habla de sí mismo hasta que dice lo que busca.
	const PROPIO = /\b(SOMOS|SOY|REPRESENTAMOS|REPRESENTO|NUESTR[AO]S?|MI EMPRESA|TENEMOS|TENGO|TRABAJAMOS|ATENDEMOS|PRESTAMOS|VENDEMOS|OFRECEMOS|FABRICAMOS|OPERAMOS|ESTAMOS|WE ARE|OUR)\b(?!.*\b(BUSC|NECESIT|QUIER|QUER|REQUER|REQUIER|HACE FALTA|LOOKING|NEED|QUIEN|CUAL))/;
	const orden = dictado(dicho), esPropio = (i) => PROPIO.test(antes(i)) || orden >= 0 && i > orden;
	const INDIFERENTE = /\b(SIN IMPORTAR|NO IMPORTA|DA IGUAL|NO HACE FALTA|NO ES NECESARIO|NO ES OBLIGATORIO|NO TIENEN? QUE)\b/;
	const NIEGA = /\b(NO|NI|(?<!\b(?:AL|LO) )MENOS|EXCEPTO|SALVO|SIN)\s+(?:QUE\s+)?(?:(?:SEAN?|ESTEN?|TENGAN?|CUENTEN?|USEN?|QUIERO|NECESITO|BUSCO)\s+)?(?:(?:CON|DE|EN|LAS?|LOS?|NINGUNA?|CERTIFICACION|NORMA|SER|EMPRESAS?|OPERADORAS?|COMPANIAS?)\s+)*$/;
	// «Solo» obliga a la condición que acompaña, no a todo el mensaje: «solo en Zulia, con ISO 9001» no esconde a quien no declara la norma.
	const SOLO = /\b(?:SOLO|SOLAMENTE|UNICAMENTE|EXCLUSIVAMENTE|ONLY)\b(?!\s+(?:QUIERO|NECESITO|BUSCO|QUERIA|QUISIERA)\s+(?:SABER|VER|CONSULTAR|PREGUNTAR|UNA?)\b|\s+UNA\s)((?:(?!\bEN\b).)*)$/;
	const estricto = (i, largo = 0) => i != null && (SOLO.test(antes(i)) || /^(SOLO|SOLAMENTE|UNICAMENTE|EXCLUSIVAMENTE|ONLY)\b/.test(dicho.slice(i)) || /^[^.]{0,30}\b(OBLIGATORI[AO]S?|INDISPENSABLES?|IMPRESCINDIBLES?|EXCLUYENTES?)\b/.test(dicho.slice(i + largo)));
	// Dónde dice el usuario lo que el modelo separó; null si no lo dice en ESTE mensaje.
	const enMensaje = (P) => { const ws = P.split(/[^A-Z0-9]+/).filter((w) => w.length > 3); return ws.length && ws.every((w) => dicho.includes(w.slice(0, 6))) ? dicho.indexOf(ws[0].slice(0, 6)) : null; };
	const fin = (i) => { const f = frases.find(([a, b]) => i > a && i <= b); return /^ NO$/.test(dicho.slice(i, f ? f[1] : undefined)); };
	const poner = (F, crudo, origen, i) => {
		const valor = F.valor(crudo), niega = i != null && NIEGA.test(antes(i)) || i != null && (/^(NO|MENOS|EXCEPTO)\b/.test(crudo) || !['titularidad', 'alcance_internacional'].includes(F.campo) && fin(i + crudo.length)); // «de PEAD no»
		const previo = hallados.find((r) => r.campo === F.campo);
		if (previo && !F.varias) { const era = previo.modo === 'exclusion'; if (F.campo === 'titularidad' && era !== niega) { if (era && i != null) Object.assign(previo, { valores: [valor], dicho: valor.replace('publica', 'pública') + 's', modo: 'obligatorio' }); return; } // «no públicas sino privadas»: manda la que pide
			if (F.campo === 'titularidad' && !previo.valores.includes(valor)) previo.valores.push(valor); if (F.campo === 'alcance_internacional' && previo.valores[0] === 'sin_precisar') previo.valores = [valor]; return; }
		if (previo && hallados.some((r) => r.campo === F.campo && r.valores.includes(valor))) return;
		// «PVC o PEAD», «ISO 9001 o 14001»: basta una.
		if (previo && F.varias && F.campo !== 'capacidad' && i != null && /\b(O|U|OR|Y O)\s+(?:DE\s+|EN\s+)?$/.test(dicho.slice(Math.max(0, i - 8), i))) { const u = hallados.filter((r) => r.campo === F.campo).at(-1); u.valores.push(valor); u.dicho += ' o ' + crudo.toLowerCase(); return; }
		const tope = F.campo === 'capacidad' && i != null && /\b(MENOS DE|HASTA|MAXIMO(?: DE)?|NO MAS DE)\s*$/.test(antes(i));
		hallados.push({ campo: F.campo, valores: [valor], dicho: crudo.replace(new RegExp(`^(?:${AGENTE}|${SUELTO})\\s+`), '').toLowerCase(), origen, modo: niega && !tope ? 'exclusion' : F.campo === 'alcance_internacional' && valor === 'sin_precisar' ? 'aclarable' : 'obligatorio', estricto: F.campo !== 'clientela' && (estricto(i, crudo.length) || niega && !tope || F.campo === 'titularidad'), ...(tope ? { tope: true } : {}), ...(F.campo === 'clientela' && /OPERA|PETROLERA|OIL/.test(crudo) && /PRIVA|PUBLIC|ESTATAL|STATE-|GOBIERNO|DEL ESTADO/.test(crudo) ? { tipo: /PRIVA/.test(crudo) ? 'privada' : 'publica' } : {}), ...(i != null && (INDIFERENTE.test(antes(i)) || /^\s*(?:(?:IS|ARE) (?:ALSO )?(?:FINE|OK|OKAY|OPTIONAL)|(?:IS|ARE) NOT (?:REQUIRED|NEEDED)|NO (?:HACE FALTA|IMPORTA|ES (?:NECESARI|INDISPENSABLE|OBLIGATORI))|ES OPCIONAL)/.test(dicho.slice(i + crudo.length))) ? { indiferente: true } : {}) });
	};
	const cliente = [...dicho.matchAll(FAMILIAS.find((F) => F.campo === 'clientela').re)].map((m) => [m.index, m.index + m[0].length]);
	// «ISO 9001 y 14001»: la segunda norma también cuenta.
	const conNormas = dicho.replace(/\b(ISO|OHSAS)([\s-]*\d{4,5})((?:\s+(?:Y|O|E)\s+\d{4,5}\b)+)/g, (_, n, a, r) => n + a + r.replace(/(\s+(?:Y|O|E)\s+)(\d+)/g, `$1${n} $2`));
	for (const F of FAMILIAS) {
		if (F.campo === 'cobertura' && it._sinCobertura) continue;
		const texto = F.campo === 'norma' ? conNormas : dicho;
		for (const m of texto.matchAll(F.re)) { const g = m.slice(1).find(Boolean), en = g ? m.index + m[0].lastIndexOf(g) : m.index; if (esPropio(en) || F.campo !== 'clientela' && cliente.some(([a, b]) => en >= a && en < b)) continue; poner(F, g || m[0].trim(), 'explicito', texto === dicho ? en : Math.min(en, dicho.length)); }
	}
	// «Públicas o privadas» sin más: las dos valen. Quien no lo declara tampoco sobra.
	const tit = hallados.find((r) => r.campo === 'titularidad');
	if (tit) { for (const m of dicho.matchAll(/\b(PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]* (?:Y|O|E|U|NI) (?:LAS |LOS |DE )?(PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*/g)) for (const x of [m[1], m[2]]) { const v = x === 'PRIVAD' ? 'privada' : x === 'MIXT' ? 'mixta' : 'publica'; if (!tit.valores.includes(v)) { tit.valores.push(v); tit.dicho += ' o ' + v.replace('publica', 'pública') + 's'; } } if (tit.modo !== 'exclusion' && tit.valores.includes('publica') && tit.valores.includes('privada')) tit.estricto = false; }
	for (const k of it._rechaza || []) hallados.push({ campo: 'accion_ajena', valores: [k], dicho: NOMBRE_ACCION[k], origen: 'explicito', modo: 'exclusion', estricto: true, ...(it._deltodo ? { deltodo: true } : {}) });
	if (it._quitaTit) { hallados.length = 0; hallados.push({ campo: 'titularidad', valores: [it._quitaTit], dicho: it._quitaTit.replace('publica', 'pública') + 's', origen: 'explicito', modo: 'exclusion', estricto: true, tarjeta: true }); delete it._quitaTit; }
	if (it._hace) hallados.push({ campo: 'accion', valores: it._hace.valores, dicho: it._hace.valores.join(' o '), origen: 'explicito', modo: 'preferencia', estricto: false, ...(it._hace.solo ? { filtra: true } : {}), ...(it._hace.ambas ? { ambas: true } : {}) });
	// «Nada más las privadas»: el modelo pone el calificativo en la actividad.
	if (typeof it.actividad === 'string' && /OPERADOR/.test(quitaTildes(it.actividad)) && !hallados.some((r) => r.campo === 'titularidad' || r.campo === 'clientela')) for (const m of quitaTildes(it.actividad).matchAll(FAMILIAS[0].re)) { const g = m.slice(1).find(Boolean); if (g && dicho.includes(g.slice(0, 5))) poner(FAMILIAS[0], g, 'interpretado', null); }
	if (it._soloCliente) for (const r of hallados) if (r.campo === 'clientela') r.filtra = true;
	delete it._rechaza; delete it._deltodo; delete it._hace; delete it._soloCliente;
	// Lo que el modelo separó: cada pieza de «otros» se reconoce o se conserva tal cual. La actividad también puede llevar el calificativo.
	const ilegibles = [];
	const juzgar = (v) => { if (!hallados.some((r) => r.campo === 'valoracion' && r.valores[0] === v)) hallados.push({ campo: 'valoracion', valores: [v], dicho: v, origen: 'interpretado', modo: 'preferencia', estricto: false }); };
	for (const [v, re] of JUICIOS) if (re.test(orden < 0 ? dicho : dicho.slice(0, orden))) juzgar(v);
	if (Array.isArray(it.preferencias)) it.preferencias = it.preferencias.filter((p) => { const j = typeof p === 'string' && JUICIOS.find(([, re]) => re.test(llanoReq(p))); if (j) juzgar(j[0]); return !j; }); // «mejores referencias» no ordena: ninguna ficha las trae
	const piezas = (Array.isArray(it.otros) ? it.otros : []).map((x) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : null)).filter((x) => { if (x === null) ilegibles.push('otros'); return x; });
	const sobran = new Set(piezas);
	for (const p of piezas) {
		const P = quitaTildes(p).replace(/[«»"'¿?¡!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
		if (!P || /^(EN |DE )?VENEZUELA$/.test(P)) continue;
		if (cliente.some(([a, b]) => { const c = dicho.slice(a, b), ws = P.split(' ').filter((w) => w.length > 4); return ws.length && ws.every((w) => c.includes(w.replace(/(ES|S)$/, ''))); })) continue; // «para operadoras públicas» ya se leyó como su cliente
		if (cliente.length && [...P.matchAll(new RegExp(`\\b${CLIENTE}`, 'g'))].length && sinOficio(P) && !/\b(NO|NI|SIN)\b/.test(P)) continue; // «que le hayan trabajado a una operadora privada»: lo mismo con otras palabras
		// «Por unos días», «para la semana que viene»: cuándo o cuánto lo necesita quien pregunta, no algo que declare una empresa.
		if (/^(?:POR|DURANTE|PARA|EN) (?:SOLO )?(?:UN[AO]S?|POC[AO]S|L[AO]S?|EL|EST[AE]|PROXIM[AO]S?|\d+|DOS|TRES|CUATRO|CINCO|SEIS)(?: PROXIM[AO]S?| POC[AO]S| \d+)? ?(?:DIAS?|SEMANAS?|MES(?:ES)?|HORAS?|RATO|TIEMPO)(?: QUE VIENE| PROXIM[AO])?$/.test(P)) continue;
		const sitio = enMensaje(P); if (sitio != null && esPropio(sitio)) continue; // lo dice de su propia empresa
		// «Trabajos documentados» ya se exige con las obras de cada empresa; ninguna lo escribe así en su perfil.
		if (it.requiere_trabajos_documentados === true && /^(QUE )?(TENGAN? |CON |SOLO |DE )*(TRABAJOS|OBRAS|PROYECTOS|EXPERIENCIAS?) (DOCUMENTAD|REGISTRAD|REALIZAD|COMPROBAD|EJECUTAD)[AO]S?( EN .+)?$/.test(P)) continue;
		// Ni el tipo de proveedor («taller») ni un lugar que ya filtra son una condición por comprobar.
		if (/^(QUE SEA )?(UN |UNA |ALGUN |ALGUNA )?(TALLER(ES)?|EMPRESAS?|COMPANIAS?|PROVEEDOR(ES)?|FIRMAS?|SERVICIOS?|CONTRATISTAS?|SUPLIDOR(ES)?|AFILIAD[AO]S?|ALIAD[AO]S?|SOCI[AO]S?|PERSONAS?)$/.test(P)) continue;
		if ((it.lugares || []).some((l) => l && P.replace(/^(SOLO |UNICAMENTE )?(EN |DE |CON SEDE EN |CON TRABAJOS EN )?(EL ESTADO )?/, '') === quitaTildes(l.texto).replace(/^ESTADO /, ''))) continue;
		// Precio, calidad o fama: el directorio no los tiene de ninguna empresa. Se dice una vez, no «no lo declaran».
		const juicio = JUICIOS.find(([, re]) => re.test(P)); if (juicio) { juzgar(juicio[0]); continue; }
		// «Que no los venda» ya quedó como acción rechazada; «no metálica» es algo que no debe declarar.
		const nega = P.match(/^(?:QUE )?(?:NO|SIN)\s+(?:QUE )?(?:SEAN? |ESTEN? |TENGAN? |DE |LAS? |LOS? )*(.+)$/);
		if (nega && hallados.some((r) => r.campo === 'accion_ajena') && Object.values(ACCIONES).some((re) => [...P.matchAll(re)].length)) continue;
		if (nega && !FAMILIAS.some((F) => [...P.matchAll(F.re)].length || F.suelta && F.suelta.test(nega[1]))) { if (!hallados.some((r) => r.campo === 'material')) hallados.push({ campo: 'otro', valores: [nega[1].toLowerCase()], dicho: nega[1].toLowerCase(), origen: 'interpretado', modo: 'exclusion', estricto: true }); continue; }
		if (/^(QUE )?(SEAN? |ESTEN? )?((PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*|Y|O|E|U|LAS|LOS|EMPRESAS?|OPERADORAS?)( ((PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*|Y|O|E|U|LAS|LOS))+$/.test(P)) { for (const m of P.matchAll(/\b(PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*/g)) poner(FAMILIAS[0], m[0], 'interpretado', null); continue; }
		let resto = P;
		for (const F of FAMILIAS) {
			if (F.campo === 'cobertura' && it._sinCobertura) { if (P.replace(F.re, '').trim()) continue; resto = ''; break; }
			const hs = [...P.matchAll(F.re)].map((m) => [m.slice(1).find(Boolean) || m[0].trim(), m[0]]);
			if (!hs.length && F.suelta) { const m = P.match(F.suelta); if (m) hs.push([m[0], m[0]]); }
			for (const [v, todo] of hs) { poner(F, v, 'interpretado', null); resto = resto.replace(todo, ' '); }
			if (hs.length && F.limpia) resto = resto.split(' ').filter((w) => !F.limpia.test(w)).join(' ');
		}
		const util = resto.split(/[^A-Z0-9]+/).filter((w) => w.length > 3 && !/^(ESTEN?|ESTAN|SEAN|TENGAN?|TENER|CUENTEN?|PARA|CAPACIDAD|CERTIFICAD[AO]S?|CERTIFICACION(ES)?|ACREDITAD[AO]S?|ACREDITACION(ES)?|NORMAS?|CADA|MINIM[AO]|HASTA|PAIS|VENEZUELA|ACTUALMENTE|OPERANDO|SOLO|CUADRILLAS?|GRUPOS?|UN[AO]S|CERCA|APROXIMADAMENTE|ESPACIO|EQUIPOS?|PERSONAL|ALOJAR|EMPRESAS?|OPERADOR(ES|AS?)?)$/.test(w));
		sobran.delete(p);
		if ((resto === P || util.length) && !hallados.some((r) => r.campo === 'otro' && quitaTildes(r.dicho) === P)) hallados.push({ campo: 'otro', valores: [p.trim()], dicho: p.trim().replace(/^(que (tengan?|cuenten?|declaren?|ofrezcan?|den|dé) |con )(una? |el |la |los |las )?/i, ''), origen: 'interpretado', modo: 'obligatorio', estricto: estricto(enMensaje(P)) });
	}
	delete it._sinCobertura;
	if (it._otrosIlegible) ilegibles.push('otros');
	// Condiciones que el usuario enumera y el modelo no devolvió no se pueden adivinar, pero sí un cupo rebasado: se avisa.
	if (hallados.length > 12) { validacion.corregidos.push(`más de 12 condiciones: ${hallados.length}`); hallados.length = 12; }
	// El objeto buscado queda limpio de los calificativos ya reconocidos: «operadoras públicas» → objeto «operadoras» + titularidad.
	const limpia = hallados.map((r) => FAMILIAS.find((F) => F.campo === r.campo)).filter((F) => F && F.limpia).map((F) => F.limpia);
	const sin = (s) => { const ws = String(s).split(/\s+/); const r = ws.filter((w) => !limpia.some((re) => re.test(quitaTildes(w)))); return r.join(' ').replace(/\s+(de|del|con|para|en|que|y|de capital|est[eé]n?)$/i, '').trim(); };
	if (limpia.length) {
		if (typeof it.actividad === 'string') { const a = sin(it.actividad); if (a !== it.actividad) { validacion.corregidos.push(`condición separada de la actividad: ${it.actividad} → ${a || 'sin actividad'}`); it.actividad = a || null; } }
		if (Array.isArray(it.exactos)) it.exactos = [...new Set(it.exactos.filter((x) => typeof x === 'string').map(sin).filter(Boolean))];
	}
	// Una sola palabra propia («operadoras», «válvulas») siempre se prueba a sí misma, aunque el modelo solo dé frases con calificativo.
	const objeto = String(it.actividad || '').split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 5 && !GENERICOS.has(_pl(w)));
	if (objeto.length === 1 && String(it.actividad).trim().split(/\s+/).length === 1 && Array.isArray(it.exactos) && it.exactos.length && !it.exactos.some((e) => mismoObjeto(e, objeto[0]) && String(e).trim().split(/\s+/).length === 1)) it.exactos = [objeto[0].toLowerCase(), ...it.exactos];
	// La cobertura se registra como requisito; «todo el país» no es un lugar que filtrar.
	if (hallados.some((r) => r.campo === 'cobertura') && Array.isArray(it.lugares)) it.lugares = it.lugares.filter((l) => !(l && /\b(PAIS|NACIONAL|VENEZUELA)\b/.test(quitaTildes(l.texto))));
	// «otros» conserva solo lo que el dictamen no reconoce por familia o comprueba con las palabras exactas (normas, materiales).
	it.otros = piezas.filter((p) => !sobran.has(p) && !FAMILIAS.some((F) => F.limpia && hallados.some((r) => r.campo === F.campo) && (quitaTildes(p).match(F.re) || F.suelta && F.suelta.test(quitaTildes(p)))));
	const pide = it._pide || []; delete it._pide;
	return { lista: hallados, dicho, ilegibles, pide };
}
/** Requisitos vigentes tras el turno: lo que no se menciona se conserva; retirar exige pedirlo. */
function combinarRequisitos(cambio, previos, leidos, quitar) {
	let r = ['nueva', 'reiniciar'].includes(cambio) ? [] : (previos || []).map((x) => ({ ...x }));
	// «¿Y si al final prefiero comprarla?», tras «no estoy comprando»: lo que ahora pide deja de estar rechazado.
	const pide = leidos.pide || []; r = r.filter((x) => !(x.campo === 'accion_ajena' && x.valores.some((v) => pide.includes(v))) && !(x.campo === 'accion' && ['sustituir', 'corregir'].includes(cambio) && pide.length && !x.valores.some((v) => pide.includes(v))));
	const suma = /\b(TAMBIEN|ADEMAS|O TAMBIEN|ALSO)\b/.test(leidos.dicho);
	const quita = /\b(YA NO IMPORTA|NO IMPORTA|SIN IMPORTAR|DA IGUAL|QUITA|ELIMINA|OLVIDA)\b/.test(leidos.dicho);
	for (const n of leidos.lista) {
		// «Sin importar si son públicas»: ni se exige ni se conserva.
		if (n.indiferente) { r = r.filter((x) => x.campo !== n.campo); continue; }
		const F = FAMILIAS.find((x) => x.campo === n.campo), mismo = r.find((x) => x.campo === n.campo && (!F || !F.varias) && n.campo !== 'otro');
		if (n.campo === 'otro' ? quita && quitaTildes(n.dicho).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).every((w) => leidos.dicho.includes(w.slice(0, 6))) && r.some((x) => x.campo === 'otro' && quitaTildes(x.dicho) === quitaTildes(n.dicho)) : false) { r = r.filter((x) => !(x.campo === 'otro' && quitaTildes(x.dicho) === quitaTildes(n.dicho))); continue; }
		if (quita && !n.tarjeta && n.campo !== 'otro' && r.some((x) => x.campo === n.campo)) { r = r.filter((x) => x.campo !== n.campo); continue; }
		// Repetido por el modelo, no por el usuario: se queda como estaba.
		if (mismo && n.origen === 'interpretado' && n.modo === mismo.modo && n.valores.every((v) => mismo.valores.includes(v))) continue;
		if (mismo) {
			if (n.campo === 'titularidad' && suma) { if (!n.valores.every((v) => mismo.valores.includes(v))) mismo.dicho += ' o ' + n.dicho; mismo.valores = [...new Set([...mismo.valores, ...n.valores])]; }
			else Object.assign(mismo, n);
		} else if (!r.some((x) => x.campo === n.campo && quitaTildes(x.valores[0]) === quitaTildes(n.valores[0]))) r.push(n);
	}
	if ((quitar || []).includes('otros')) r = r.filter((x) => x.campo !== 'otro');
	return r.slice(0, 12).map((x, i) => ({ ...x, id: `r${i + 2}` })); // r1 es siempre el objeto buscado
}
/** «¿Y cuál está activa hoy?» pregunta qué empresa cumple una condición; abrir la ficha de la única tarjeta no la contesta. */
const preguntaCualCumple = (it, mensaje, st) => { const m = quitaTildes(mensaje).replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim(); return it.tipo === 'ficha' && !!st.busqueda && /^(Y )?(DE (ESAS|ESTAS|ELLAS) )?(CUAL|CUALES|CUANTAS|ALGUNA|ALGUNAS|WHICH)\b/.test(m) && !/\b(DATOS|FICHA|PERFIL|CONTACTO|TELEFONO|CORREO|DIRECCION|PRIMERA|SEGUNDA|TERCERA|ULTIMA)\b/.test(m) && FAMILIAS.some((F) => [...m.matchAll(F.re)].length); };
/** «Les trabajan a las operadoras» describe a quién sirven; no exige obras documentadas. Filtrar por ellas daba cero sin que nadie lo pidiera. */
const hablaDeObras = (m) => /TRABAJAD|TRABAJOS|HECHO|EJECUT|REALIZAD|EXPERIENCIA|CONSTRUI|CONSTRUY|OBRA|PROYECT|DOCUMENTAD|PARTICIP|HISTORIAL|ANTECEDENT|\b(HAYAN?|HAN|HA|HICIERON|HIZO|DONE|WORKED|BUILT|EXPERIENCE|PROJECTS?|COMPLETED)\b|\b(19|20)\d\d\b/.test(quitaTildes(m));
/** «Operadoras» es un sector del directorio y «Operador privado/público», lo que declara cada una. Con cualquier forma en que el modelo lo
 *  reparta, se busca igual: el sector completo, incluidas las que no declaran titularidad. Excluir una titularidad es un requisito. */
function normalizarOperadoras(S) {
	// «Para operadoras» dice a quién le trabajan: buscar además la palabra «operador» trae a las operadoras mismas.
	if (S.requisitos.some((r) => r.campo === 'clientela' && !r.filtra) && !/^(EMPRESAS )?OPERADOR/.test(quitaTildes(S.actividad).trim())) for (const c of ['terminos', 'exactos', 'cercanos']) S[c] = (S[c] || []).filter((t) => !/^(EMPRESAS )?OPERADOR(A|ES|AS)?( (PRIVAD|PUBLIC|PETROLER|MIXT)[A-Z]*)*$/.test(quitaTildes(t).trim()));
	const TIT = /^(?:LOS |LAS )?(?:OPERADOR(?:A|ES|AS)? |EMPRESAS? )?(PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*$/;
	S.excluir = S.excluir.filter((x) => {
		const m = x.campo !== 'sede' && (x.campo !== 'empresa' || /^(LOS |LAS )?OPERADOR/.test(quitaTildes(x.valor).trim())) && quitaTildes(x.valor).trim().match(TIT);
		if (!m) return true;
		if (!S.requisitos.some((r) => r.campo === 'titularidad')) S.requisitos.push({ campo: 'titularidad', valores: [m[1] === 'PRIVAD' ? 'privada' : m[1] === 'MIXT' ? 'mixta' : 'publica'], dicho: String(x.valor).toLowerCase(), origen: 'interpretado', modo: 'exclusion', estricto: true, id: `r${S.requisitos.length + 2}` });
		return false;
	});
	if (!/^(EMPRESAS )?OPERADOR(A|ES|AS)( (PETROLER[AO]S?|DE PETROLEO|DE CAMPOS?( PETROLEROS)?))*$/.test(quitaTildes(S.actividad).trim()) || S.sector && S.sector !== 'OPERADORES' || S.excluir.some((x) => /^OPERADOR/.test(quitaTildes(x.valor)))) return;
	S.sector = 'OPERADORES';
	S.terminos = [...new Set(['operador', ...(S.terminos || [])])].slice(0, 5);
}
/** Qué texto buscar en experiencias y certificaciones de las empresas halladas para poder dictaminar cada condición. */
function comprobaciones(requisitos) {
	const anio = new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 4);
	const T = { clientela: (r) => (r.valores[0] === 'PDVSA' ? ['pdvsa'] : r.valores[0] === 'empresas mixtas' ? ['empresa mixta', 'empresas mixtas'] : ['operadora', 'pdvsa', 'empresa mixta', 'petrolera']), titularidad: () => ['empresa publica', 'empresa privada', 'empresa mixta', 'estatal', 'del estado'], alcance_internacional: () => ['capital ', 'otros paises', 'varios paises', 'paises'], operacion_actual: () => ['vigente', 'en curso', 'actualmente', 'en ejecucion', 'hasta ' + anio], cobertura: () => ['todo el pais', 'nivel nacional', 'cobertura nacional'],
		norma: (r) => r.valores.flatMap((v) => [v, v.replace(' ', ''), v.replace(' ', '-')]), material: (r) => r.valores, capacidad: (r) => [quitaTildes(r.valores[0]).replace(/^[\d.,]+\s*(MIL(LONES)?\s+(DE\s+)?)?/, '').replace(/(ES|S)$/, '')] };
	return requisitos.filter((r) => !['accion', 'accion_ajena', 'valoracion'].includes(r.campo)).map((r) => ({ id: r.id, textos: (T[r.campo] ? T[r.campo](r) : [quitaTildes(r.valores[0]).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).sort((a, b) => b.length - a.length)[0] || r.valores[0]]).map((t) => quitaTildes(t).toLowerCase().slice(0, 80)).slice(0, 8) })).filter((c) => c.textos.length && c.textos.every((t) => t.trim().length >= 2));
}
