// TASK-0045/0046 · K · orientación para quien ofrece o invierte. Lo legal, fiscal y de sanciones sale solo de las fuentes
// vigentes del panel, nunca de la memoria del modelo: una línea con una cifra que no esté en ellas o en el mensaje se elimina.
const FUENTES = est.fuentes || [];
const PUNTOS = new Map(FUENTES.flatMap((f) => f.puntos.map((p) => [p.id, { ...p, fuente: f }])));
const cifras = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map((x) => x.replace(/[.,]/g, ''));
const citar = (fs, porFuente = 6) => {
	const unicas = [...new Set(fs)];
	const borrador = unicas.some((f) => f.estado !== 'aprobada');
	const fechas = unicas.map((f) => f.consultada).filter(Boolean).sort();
	const enlaces = unicas.flatMap((f) => f.enlaces.slice(0, porFuente));
	return { fuentes: enlaces.filter((e, i) => enlaces.findIndex((x) => x.url === e.url) === i).slice(0, 6), aviso: unicas.length ? `${fechas.length ? 'Información consultada el ' + fechas[0].split('-').reverse().join('/') + '. ' : ''}${borrador ? 'BORRADOR pendiente de revisión por la Cámara. ' : ''}Es orientación general y no sustituye la asesoría legal.` : null };
};
function sinCifrasAjenas(texto, puntos) {
	const conocidas = new Set(cifras([...puntos.map((p) => PUNTOS.get(p).texto), ...puntos.map((p) => PUNTOS.get(p).fuente.titulo), pre.chatInput, '+58 212 7941222'].join(' ')));
	const malas = [];
	const lineas = String(texto).split('\n').filter((l) => { const a = cifras(l).filter((x) => !conocidas.has(x)); malas.push(...a); return !a.length; });
	if (malas.length) validacion.corregidos.push(`cifras sin fuente: ${malas.join(', ')}`);
	return lineas.join('\n').trim();
}
if (it.tipo === 'orientacion') {
	const rol = it.rol === 'proveedor' ? 'proveedor' : 'inversionista';
	const previa = st.orientacion && st.orientacion.rol === rol ? st.orientacion : null;
	const oferta = str(it.oferta) || (previa && previa.oferta) || null;
	const listo = (o, extra) => {
		// Una pregunta sobre leyes en medio de una búsqueda no la borra: «¿y en Monagas?» la sigue ajustando.
		guardar({ pendiente: null, perfil: { rol, oferta }, orientacion: { rol, oferta, aliados: [], lugares: I.lugares, pregunta: o.pregunta || null, ...(extra || {}) } });
		return salida({ accion: 'orientacion', rol, intent: it, sugerencias: [], fuentes: [], aviso: null, ...o });
	};
	if (rol === 'inversionista' && it.abierta === true) {
		const conResumen = FUENTES.filter((f) => f.ambito === 'inversion' && f.resumen).sort((a, b) => a.id - b.id);
		const mensaje = ['¡Hola! Bienvenidos al sector petrolero venezolano. Soy **CIRA**, asistente de la Cámara Petrolera de Venezuela.', conResumen.map((f) => f.resumen).join(' '),
			'Estas son las formas de entrar en las que puedo orientarles:', '- **Exploración y producción:** participar directamente en un proyecto.', '- **Socio local:** aliarse con una empresa venezolana ya establecida.', '- **Servicios especializados** para pozos e instalaciones.', '- **Equipos y tecnología** para la industria.', '- **Ingeniería, construcción y mantenimiento.**',
			'Cuando sepa qué buscan, puedo identificar empresas afiliadas que encajen.'].filter(Boolean).join('\n');
		return listo({ mensaje, ...citar(conResumen, 1), contacto: true, pregunta: '¿Les interesa participar directamente en un proyecto de producción, buscar un socio local o introducir sus productos y servicios en Venezuela?', sugerencias: ['Participar en un proyecto de producción', 'Buscar un socio local', 'Ofrecer productos o servicios'] });
	}
	if (it.paso === 'socio') return listo({ mensaje: 'Puedo buscar empresas afiliadas por lo que hacen y por la zona donde tienen sede o trabajos documentados.', pregunta: '¿Para qué actividad necesitan el socio y en qué zona?', sugerencias: ['Socio para mantenimiento de pozos en Zulia', 'Socio para ingeniería y construcción en Anzoátegui', 'Socio para perforación en Monagas'] });
	if (it.paso === 'ofrecer') return listo({ mensaje: 'Con lo que ofrecen puedo mostrarles qué empresas afiliadas podrían necesitarlo por su actividad.', pregunta: '¿Qué producto o servicio ofrecen y a qué zona quieren llegar?', sugerencias: ['Ofrecemos equipos de bombeo', 'Ofrecemos tecnología para tratamiento de crudo', 'Ofrecemos servicios de perforación'] });

	const puntos = (Array.isArray(it.puntos) ? it.puntos : []).map(String).filter((p) => PUNTOS.has(p));
	let texto = String(it.respuesta || '').replace(/https?:\/\/\S+/g, '').replace(/[<>]/g, '').trim();
	const SIN_DATO = 'Eso no lo tengo confirmado con una fuente vigente, así que prefiero no darte un dato que pueda estar equivocado. La Cámara puede orientarte sobre tu caso.';
	if (rol === 'inversionista') {
		texto = sinCifrasAjenas(texto, puntos.length ? puntos : [...PUNTOS.keys()]);
		// Afirmaciones legales sin ningún punto que las respalde: no se publican.
		if (!puntos.length && /\b(ley(es)?|reglamento|decreto|gaceta|licencias?|permisos?|OFAC|sanci[oó]n(es)?|regal[ií]as?|impuestos?|alícuotas?|contratos?|empresas? mixtas?)\b/i.test(texto) && !/no (lo |te )?(tengo|puedo) .{0,20}confirm|no est[aá] confirmad|sin confirmar/i.test(texto)) { validacion.corregidos.push('afirmación legal sin fuente'); texto = SIN_DATO; }
	}
	const pregunta = str(amb.pregunta);
	// La pregunta va aparte y en negrita: se quita del texto si el modelo la repitió.
	if (pregunta && /[^\s?¿][^?]*\?/.test(texto)) texto = texto.replace(/\s*¿[^?¿]*\?\s*$/, '').trim() || texto;
	const cita = citar(puntos.map((p) => PUNTOS.get(p).fuente));
	const voz = vozDelAgente({ tool: 'search_empresas', sugerencias: it.voz && it.voz.sugerencias });
	const sugerencias = (Array.isArray(it.voz && it.voz.sugerencias) ? it.voz.sugerencias : []).map(str).filter((x) => x && x.length <= 80 && !/[<>{}"]/.test(x)).slice(0, 3);
	let grupos = (Array.isArray(it.aliados) ? it.aliados : []).filter((g) => Array.isArray(g) && str(g[0]) && str(g[1])).map((g) => [str(g[0]).replace(/[<>{}]/g, '').slice(0, 60), /^OPERADOR(ES|AS)$/.test(plano(g[1])) ? 'OPERADOR PRIVADO' : str(g[1])]);
	// Competidores: un término que contiene todo lo que él mismo ofrece («Tratamiento de Agua y Aguas Residuales»).
	const raices = (s) => plano(s).split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !GENERICOS.has(w) && !/^(PARA$|COMO$|SOBRE$|DESDE$|NUESTR|PRODUCT|ESPECIAL|CONSULTOR|SISTEMA|SOLUCION|TECNOLOG)/.test(w)).map((w) => w.slice(0, 4));
	const mias = raices(oferta || '');
	if (mias.length) grupos = grupos.filter((g) => { const r = new Set(raices(g[1])); return !mias.every((w) => r.has(w)); });
	// Solo cambió el lugar de una orientación que ya mostraba empresas: se repiten los mismos grupos en el lugar nuevo.
	if (!grupos.length && previa && (previa.aliados || []).length && I.lugares.length) grupos = previa.aliados;
	// Un proveedor que ya dijo qué ofrece siempre ve a quién le puede servir; a un inversionista no se le muestran empresas sin pedirlas.
	if (!grupos.length && rol === 'proveedor' && str(it.oferta) && !previa) grupos = [['Operadoras afiliadas', 'OPERADOR PRIVADO']];
	grupos = grupos.slice(0, 3);
	if (!texto) { validacion.corregidos.push('orientación sin texto'); texto = grupos.length ? 'Estas empresas afiliadas podrían servirte por su actividad.' : SIN_DATO; }
	if (!grupos.length) return listo({ mensaje: texto, ...cita, pregunta, sugerencias }, { aliados: previa ? previa.aliados : [], lugares: I.lugares.length ? I.lugares : previa ? previa.lugares : [] });
	const filtros = { sin_ampliar: true };
	let region = null;
	for (const l of I.lugares) {
		let t = limpiaLugar(l.texto);
		const c = clase(t);
		if (c === 'region') region = l.texto;
		else { if (c === 'otro') t = ciudadCatalogo(l.texto) || t; const k = l.relacion === 'sede' ? (c === 'estado' ? 'sede_estados' : 'sede_ciudades') : 'lugar_cualquiera'; filtros[k] = [...(filtros[k] || []), c === 'estado' ? nombreEstado(t) : t]; }
	}
	guardar({ pendiente: null, busqueda: null, perfil: { rol, oferta }, orientacion: { rol, oferta, aliados: grupos, lugares: I.lugares, pregunta } });
	const esOperadora = (t) => /^OPERADOR P/.test(plano(t));
	const sectorDe = (t) => SECTORES.find((x) => plano(x) === plano(t)) || null;
	const llamadas = grupos.map(([, termino]) => ({ accion: 'orientacion', tool: 'search_empresas', args: { explain: true, limit: 40, ...(sectorDe(termino) ? { queryIntent: 'SECTOR' } : { queryIntent: 'SERVICE', query: plano(termino).toLowerCase(), resolvedPhrases: [termino] }), filtros: esOperadora(termino) ? { sin_ampliar: true } : sectorDe(termino) ? { ...filtros, sectores: [sectorDe(termino)] } : filtros, ...(region && !esOperadora(termino) ? { lugar: region } : {}) } }));
	const [primera, ...otras] = llamadas;
	return [...salida({ ...primera, rol, mensaje: texto, ...cita, pregunta, intent: it, oferta, grupos, lugares: I.lugares.map((l) => l.texto), sugerencias: rol === 'inversionista' ? sugerencias : voz.sugerencias }), ...otras.map((json) => ({ json }))];
}

