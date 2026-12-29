// TASK-0048 · «allí», «ahí», «ese estado»: el lugar del que se venía hablando, también si se nombró en una pregunta por documentos. Lo resuelve esta regla y
// no el modelo, que a veces lo busca como si fuera un nombre o vuelve a preguntar algo ya dicho.
{
	const SENALA = /^(EN )?(ALLI|ALLA|AHI|ESA (ZONA|REGION|CIUDAD)|ESE (ESTADO|LUGAR|SITIO)|(EL )?MISMO (ESTADO|LUGAR)|(LA )?MISMA (ZONA|REGION|CIUDAD)|THERE)( MISMO)?$/, EN_MENSAJE = /\b(ALLI|ALLA|AHI|(EN|DE) (ESA (ZONA|REGION|CIUDAD)|ESE ESTADO|(EL )?MISMO ESTADO|(LA )?MISMA (ZONA|REGION|CIUDAD))|IN THAT (STATE|CITY|REGION|AREA))\b/;
	const texto = plano(pre.chatInput), nombrados = (t) => [...ESTADOS].filter((e) => new RegExp(`\\b${e}\\b`).test(plano(t))).map((e) => ({ texto: e[0] + e.slice(1).toLowerCase().replace(/ (.)/g, (_, c) => ' ' + c.toUpperCase()), relacion: 'sin_precisar' }));
	const lugares = (Array.isArray(it.lugares) ? it.lugares : []).filter((l) => l && typeof l.texto === 'string'), propios = lugares.filter((l) => !SENALA.test(plano(l.texto))), amb0 = it.ambiguedad || {};
	const antes = Array.isArray(st.lugar_tema) ? st.lugar_tema : [];
	// «Las de los dos estados»: los dos últimos lugares por los que se preguntó lo mismo.
	const vistos = Array.isArray(st.lugares_vistos) ? st.lugares_vistos : [], AMBOS = /\b(L[AO]S DOS|AMB[AO]S|BOTH) (ESTADOS?|CIUDADES|ZONAS|REGIONES|LUGARES|SITIOS|STATES|CITIES|PLACES)\b|\bEN (AMBOS|AMBAS|BOTH|L[AO]S DOS)\b/.test(texto);
	const deVerdad = propios.filter((l) => !/\b(DOS|AMB[AO]S|BOTH)\b/.test(plano(l.texto)));
	// «¿Y en Valencia hay?» cambia de lugar; sumarlo al anterior exige decirlo («también», «además»).
	if (it.tipo === 'busqueda' && it.cambio === 'anadir' && propios.length === 1 && st.busqueda && (st.busqueda.lugares || []).length === 1 && plano(st.busqueda.lugares[0].texto) !== plano(propios[0].texto) && /^¿?\s*(Y|PERO|AHORA|AND)?\s*(HAY )?(EN|IN|POR)\b/.test(texto) && texto.split(/\s+/).length <= 7 && !/\b(TAMBIEN|ADEMAS|SUMA|AGREGA|INCLUYE|ALSO|TOO)\b/.test(texto)) { it.cambio = 'sustituir'; validacion.corregidos.push('«¿y en X?» cambia el lugar'); }
	if (AMBOS && vistos.length > 1 && deVerdad.length < 2 && st.busqueda && ['busqueda', 'ambigua'].includes(it.tipo)) { propios.splice(0, propios.length, ...vistos.slice(-2).map((l) => ({ ...l }))); it.tipo = 'busqueda'; it.ambiguedad = {}; it.cambio = 'anadir'; it.lugares = propios.map((l) => ({ ...l })); validacion.corregidos.push('los dos lugares de los que se venía hablando'); }
	let tema = propios;
	if (['busqueda', 'ambigua'].includes(it.tipo) && (propios.length < lugares.length || !propios.length && EN_MENSAJE.test(texto))) {
		tema = propios.length ? propios : nombrados(pre.chatInput).length ? nombrados(pre.chatInput) : antes;
		it.lugares = tema.map((l) => ({ ...l }));
		if (tema.length) {
			validacion.corregidos.push('«allí» es el lugar del que se venía hablando');
			if (it.actividad && (it.tipo === 'ambigua' || amb0.hay) && /\b(LUGAR|DONDE|ESTADO|CIUDAD|ZONA|REGION|ALLI|AHI|WHERE|STATE|PLACE)\b/.test(plano(amb0.pregunta || it.respuesta || ''))) { it.tipo = 'busqueda'; it.ambiguedad = {}; }
		} else if (propios.length < lugares.length) { it.tipo = 'ambigua'; it.ambiguedad = { hay: true, pregunta: '¿En qué estado o ciudad quieres buscar?', opciones: [] }; }
	}
	// Ya dijo qué busca y pide empresas: preguntarle la zona, o si quiere que se busque lo que acaba de pedir, solo lo retrasa.
	const amb1 = it.ambiguedad || {}; if (it.tipo === 'busqueda' && it.actividad && amb1.hay && /\b(ZONA|LUGAR|ESTADO|CIUDAD|REGION|DONDE|WHERE|STATE|CITY)\b|(QUIERES|DESEAS|TE GUSTARIA|PREFIERES) QUE (TE )?(BUSQUE|MUESTRE|LISTE)|(DO YOU WANT|WOULD YOU LIKE) (ME )?TO (SEARCH|FIND|SHOW|LOOK)/.test(plano(amb1.pregunta || '')) && /\b(QUIEN(ES)?|QUE EMPRESAS?|EMPRESAS?|AFILIAD[AO]S?|PROVEEDOR(ES)?|CONTRATISTAS?|WHO|COMPAN(Y|IES)|SUPPLIERS?)\b/.test(texto)) { it.ambiguedad = {}; validacion.corregidos.push('pregunta innecesaria: ya dijo qué busca'); }
	const dichos = ['busqueda', 'ambigua'].includes(it.tipo) ? [] : nombrados(pre.chatInput);
	LUGAR_TEMA = it.cambio === 'reiniciar' ? tema : tema.length ? tema : dichos.length ? dichos : antes;
	const nuevos = tema.length === 1 ? tema : [], base = it.cambio === 'nueva' || it.cambio === 'reiniciar' ? [] : vistos;
	LUGARES_VISTOS = AMBOS ? vistos : [...base.filter((v) => !nuevos.some((l) => plano(l.texto) === plano(v.texto))), ...nuevos.map((l) => ({ texto: l.texto, relacion: l.relacion || 'sin_precisar' }))].slice(-3);
	LUGAR_TEMA = LUGAR_TEMA.slice(0, 3).map((l) => ({ texto: l.texto, relacion: 'sin_precisar' }));
}
