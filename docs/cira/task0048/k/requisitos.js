// TASK-0048 · requisitos (cira-intencion-2). Se inserta en «Compilar» antes de validar la intención. Reconoce cada condición esté donde
// esté (mensaje, actividad, exacto u otros), la separa del objeto buscado y la conserva entre turnos. No depende de que el modelo la
// ponga en la clave prevista: lo que el usuario escribió manda.
const AGENTE = '(?:OPERADOR(?:A|ES|AS)?|EMPRESAS?|COMPANIAS?|CONTRATISTAS?|PROVEEDOR(?:ES|AS?)?|FABRICANTES?|SUPLIDOR(?:ES|AS)?|FIRMAS?|SOCIOS?|AFILIAD[AO]S?|CONSTRUCTORAS?|CONSULTORAS?|OPERATORS?|COMPANIES|COMPANY)';
const SUELTO = '(?:SOLO|SOLAMENTE|UNICAMENTE|EXCLUSIVAMENTE|TAMBIEN|SEAN|SON|ONLY|MENOS|EXCEPTO|NO)';
const quitaTildes = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const enAgente = (raices) => new RegExp(`\\b${AGENTE}(?:\\s+(?:PETROLERAS?|PETROLEROS?|QUE|SEAN|SON|DE|CAPITAL|OIL))*\\s+(${raices})\\b|\\b${SUELTO}\\s+(?:SEAN\\s+)?(?:LAS\\s+|LOS\\s+)?(${raices})\\b(?!\\s+(?:PARA|DE)\\s)|^\\s*(?:Y\\s+)?(?:LAS|LOS)\\s+(${raices})\\s*$`, 'g');
const MATERIALES = 'PVC|CPVC|PEAD|HDPE|PTFE|ACERO INOXIDABLE|STAINLESS STEEL|ACERO AL CARBONO|CARBON STEEL|ACERO GALVANIZADO|FIBRA DE VIDRIO|FIBERGLASS|BRONCE|COBRE|ALUMINIO|TITANIO|HIERRO FUNDIDO|POLIETILENO|POLIPROPILENO';
const FAMILIAS = [
	{ campo: 'titularidad', re: enAgente('PUBLIC[AO]S?|ESTATAL(?:ES)?|DEL ESTADO|STATE-OWNED|PRIVAD[AO]S?|PRIVATE|MIXT[AO]S?'), valor: (d) => (/PRIVA/.test(d) ? 'privada' : /MIXT/.test(d) ? 'mixta' : 'publica'), suelta: /^(LAS |LOS |QUE SEAN |SEAN )?(PUBLIC[AO]S?|ESTATAL(ES)?|PRIVAD[AO]S?|MIXT[AO]S?)$/, limpia: /^(PUBLIC|PRIVAD|MIXT|ESTATAL)/ },
	{ campo: 'alcance_internacional', re: new RegExp(`${enAgente('INTERNACIONAL(?:ES)?|EXTRANJER[AO]S?|MULTINACIONAL(?:ES)?|TRANSNACIONAL(?:ES)?|INTERNATIONAL|FOREIGN|MULTINATIONAL').source}|\\bCAPITAL (EXTRANJERO|FORANEO)\\b|\\bOPERACIONES EN (VARIOS|OTROS) PAISES\\b`, 'g'), valor: (d) => (/EXTRANJ|FORANE|FOREIGN/.test(d) ? 'capital_extranjero' : /PAISES/.test(d) ? 'varios_paises' : 'sin_precisar'), suelta: /^(QUE SEAN |SEAN )?(INTERNACIONAL(ES)?|EXTRANJER[AO]S?|MULTINACIONAL(ES)?|(DE )?CAPITAL EXTRANJERO)\b/, limpia: /^(INTERNACIONAL|EXTRANJER|MULTINACIONAL|TRANSNACIONAL|INTERNATIONAL|FOREIGN|MULTINATIONAL)/ },
	{ campo: 'operacion_actual', re: /\b(?:ESTEN?|ESTAN?|SIGUEN?|SIGAN|SEAN|CONTINUAN|ARE)\s+(?:AUN\s+|TODAVIA\s+|ACTUALMENTE\s+|HOY\s+|CURRENTLY\s+)*(?:OPERANDO|OPERATING|ACTIV[AOE]S?|EN OPERACION|VIGENTES?)\b|\bACTIV[AO]S? (?:HOY|ACTUALMENTE|AHORA)\b|\bOPERANDO (?:HOY|ACTUALMENTE|AHORA|ACTUAL)\b|\b(?:HOY|ACTUALMENTE) (?:OPERAN|ACTIV[AO]S?)\b|\bOPERACION(?:ES)? (?:VIGENTES?|ACTUAL(?:ES)?|ACTIVAS?)\b/g, valor: () => 'hoy', suelta: /^(QUE )?(ESTEN? |ESTAN |SIGAN |SIGUEN )?(OPERANDO|ACTIV[AO]S?|VIGENTES?|CON OPERACION(ES)? (ACTUAL|ACTIVA|VIGENTE)(ES|S)?)\b/, limpia: /^(OPERANDO|ACTUALMENTE|ACTIV[AO]S?|VIGENTES?)$/ },
	{ campo: 'cobertura', re: /\b(?:EN |A |DE |POR )?TODO EL (?:PAIS|TERRITORIO(?: NACIONAL)?)\b|\b(?:COBERTURA|ALCANCE|PRESENCIA|NIVEL) NACIONAL\b|\bNATIONWIDE\b/g, valor: () => 'nacional', suelta: null, limpia: /^$/ },
	{ campo: 'norma', re: /\b(?:ISO|API|ASME|ASTM|OHSAS|COVENIN|NACE|DNV)[\s-]*\d+[A-Z]?\b/g, valor: (d) => d.replace(/[\s-]+/g, ' ').replace(/([A-Z])(\d)/, '$1 $2'), suelta: null, limpia: null, varias: true },
	{ campo: 'material', re: new RegExp(`\\b(?:${MATERIALES})\\b`, 'g'), valor: (d) => ({ 'STAINLESS STEEL': 'ACERO INOXIDABLE', 'CARBON STEEL': 'ACERO AL CARBONO', FIBERGLASS: 'FIBRA DE VIDRIO' }[d] || d), suelta: null, limpia: null, varias: true },
	{ campo: 'capacidad', re: /\b\d[\d.,]*\s*(?:PERSONAS|TRABAJADORES|HP|TONELADAS|TON|TONS|PIES|BARRILES|BPD|PSI|KVA|KW|M3|LITROS|PULGADAS)\b/g, valor: (d) => d, suelta: null, limpia: null, varias: true },
];
function leerRequisitos(it, mensaje) {
	const dicho = quitaTildes(mensaje).replace(/[«»"'¿?¡!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
	const hallados = [];
	// «Somos una empresa internacional»: habla de sí mismo, no de lo que busca.
	const propio = dicho.match(/\b(SOMOS|SOY|REPRESENTAMOS|REPRESENTO|NUESTRA|WE ARE)\b(?:\s+\S+){0,8}/);
	const esPropio = (i) => !!propio && i >= propio.index && i < propio.index + propio[0].length;
	const estricto = /\b(SOLO|SOLAMENTE|UNICAMENTE|EXCLUSIVAMENTE|ONLY|OBLIGATORI[AO]|INDISPENSABLE)\b/.test(dicho);
	// «Solo» afecta a lo que se dice en ESTE mensaje, no a las condiciones anteriores que el modelo repite.
	const enMensaje = (P) => P.split(/[^A-Z0-9]+/).filter((w) => w.length > 3).every((w) => dicho.includes(w.slice(0, 6)));
	const poner = (F, crudo, origen, i) => {
		const valor = F.valor(crudo);
		const niega = i != null && /\b(NO|NI|MENOS|EXCEPTO|SALVO)\s+(?:QUE\s+)?(?:SEAN\s+|ESTEN\s+|SEA\s+)?(?:LAS\s+|LOS\s+)?$/.test(dicho.slice(Math.max(0, i - 24), i)) || i != null && /^(NO|MENOS|EXCEPTO)\b/.test(crudo);
		const previo = hallados.find((r) => r.campo === F.campo);
		if (previo && !F.varias) { if (F.campo === 'titularidad' && !previo.valores.includes(valor)) previo.valores.push(valor); if (F.campo === 'alcance_internacional' && previo.valores[0] === 'sin_precisar') previo.valores = [valor]; return; }
		if (previo && hallados.some((r) => r.campo === F.campo && r.valores[0] === valor)) return;
		hallados.push({ campo: F.campo, valores: [valor], dicho: crudo.replace(new RegExp(`^(?:${AGENTE}|${SUELTO})\\s+`), '').toLowerCase(), origen, modo: niega ? 'exclusion' : F.campo === 'alcance_internacional' && valor === 'sin_precisar' ? 'aclarable' : 'obligatorio', estricto: estricto && origen === 'explicito' || niega || F.campo === 'titularidad' });
	};
	if (it.tipo !== 'busqueda' && it.tipo !== 'ambigua') return { lista: [], dicho, ilegibles: [] };
	for (const F of FAMILIAS) for (const m of dicho.matchAll(F.re)) if (!esPropio(m.index)) { const g = m.slice(1).find(Boolean); poner(F, g || m[0].trim(), 'explicito', g ? m.index + m[0].lastIndexOf(g) : m.index); }
	// Lo que el modelo separó: cada pieza de «otros» se reconoce o se conserva tal cual. La actividad también puede llevar el calificativo.
	const ilegibles = [];
	const piezas = (Array.isArray(it.otros) ? it.otros : []).map((x) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : null)).filter((x) => { if (x === null) ilegibles.push('otros'); return x; });
	for (const p of piezas) {
		const P = quitaTildes(p).replace(/[«»"'¿?¡!.,;:()]/g, ' ').replace(/\s+/g, ' ').trim();
		if (!P || /^(EN |DE )?VENEZUELA$/.test(P)) continue;
		let resto = P;
		for (const F of FAMILIAS) {
			const hs = [...P.matchAll(F.re)].map((m) => [m.slice(1).find(Boolean) || m[0].trim(), m[0]]);
			if (!hs.length && F.suelta) { const m = P.match(F.suelta); if (m) hs.push([m[0], m[0]]); }
			for (const [v, todo] of hs) { poner(F, v, 'interpretado', null); resto = resto.replace(todo, ' '); }
			if (hs.length && F.limpia) resto = resto.split(' ').filter((w) => !F.limpia.test(w)).join(' ');
		}
		const util = resto.split(/[^A-Z0-9]+/).filter((w) => w.length > 3 && !/^(ESTEN?|ESTAN|SEAN|TENGAN?|TENER|CUENTEN?|PARA|CAPACIDAD|CERTIFICAD[AO]S?|CERTIFICACION(ES)?|NORMAS?|CADA|MINIM[AO]|HASTA|PAIS|VENEZUELA|ACTUALMENTE|OPERANDO|SOLO|EMPRESAS?|OPERADOR(ES|AS?)?)$/.test(w));
		if ((resto === P || util.length) && !hallados.some((r) => r.campo === 'otro' && quitaTildes(r.dicho) === P)) hallados.push({ campo: 'otro', valores: [p.trim()], dicho: p.trim(), origen: 'interpretado', modo: 'obligatorio', estricto: estricto && enMensaje(P) });
	}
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
	it.otros = piezas.filter((p) => !FAMILIAS.some((F) => F.limpia && hallados.some((r) => r.campo === F.campo) && (quitaTildes(p).match(F.re) || F.suelta && F.suelta.test(quitaTildes(p)))));
	return { lista: hallados, dicho, ilegibles };
}
/** Requisitos vigentes tras el turno: lo que no se menciona se conserva; retirar exige pedirlo. */
function combinarRequisitos(cambio, previos, leidos, quitar) {
	let r = ['nueva', 'reiniciar'].includes(cambio) ? [] : (previos || []).map((x) => ({ ...x }));
	const suma = /\b(TAMBIEN|ADEMAS|O TAMBIEN|ALSO)\b/.test(leidos.dicho);
	const quita = /\b(YA NO IMPORTA|NO IMPORTA|SIN IMPORTAR|DA IGUAL|QUITA|ELIMINA|OLVIDA)\b/.test(leidos.dicho);
	for (const n of leidos.lista) {
		const F = FAMILIAS.find((x) => x.campo === n.campo), mismo = r.find((x) => x.campo === n.campo && (!F || !F.varias) && n.campo !== 'otro');
		if (quita && r.some((x) => x.campo === n.campo)) { r = r.filter((x) => x.campo !== n.campo); continue; }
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
	const TIT = /^(?:LOS |LAS )?(?:OPERADOR(?:A|ES|AS)? |EMPRESAS? )?(PUBLIC|PRIVAD|MIXT|ESTATAL)[A-Z]*$/;
	S.excluir = S.excluir.filter((x) => {
		const m = x.campo !== 'empresa' && x.campo !== 'sede' && quitaTildes(x.valor).trim().match(TIT);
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
	const T = { titularidad: () => ['empresa publica', 'empresa privada', 'empresa mixta', 'estatal', 'del estado'], alcance_internacional: () => ['capital ', 'otros paises', 'varios paises', 'paises'], operacion_actual: () => ['vigente', 'en curso', 'actualmente', 'en ejecucion', 'hasta ' + anio], cobertura: () => ['todo el pais', 'nivel nacional', 'cobertura nacional'],
		norma: (r) => [r.valores[0], r.valores[0].replace(' ', ''), r.valores[0].replace(' ', '-')], material: (r) => [r.valores[0]], capacidad: (r) => [quitaTildes(r.valores[0]).replace(/^[\d.,]+\s*/, '').replace(/(ES|S)$/, '')] };
	return requisitos.map((r) => ({ id: r.id, textos: (T[r.campo] ? T[r.campo](r) : [quitaTildes(r.valores[0]).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).sort((a, b) => b.length - a.length)[0] || r.valores[0]]).map((t) => quitaTildes(t).toLowerCase()) })).filter((c) => c.textos.every((t) => t.trim().length >= 2));
}
