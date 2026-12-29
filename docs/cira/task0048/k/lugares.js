// TASK-0048 · «allí», «ahí», «ese estado»: el lugar del que se venía hablando, también si se nombró en una pregunta por documentos. Lo resuelve esta regla y
// no el modelo, que a veces lo busca como si fuera un nombre o vuelve a preguntar algo ya dicho.
{
	const SENALA = /^(EN )?(ALLI|ALLA|AHI|ESA (ZONA|REGION|CIUDAD)|ESE (ESTADO|LUGAR|SITIO)|(EL )?MISMO (ESTADO|LUGAR)|(LA )?MISMA (ZONA|REGION|CIUDAD)|THERE)( MISMO)?$/, EN_MENSAJE = /\b(ALLI|ALLA|AHI|(EN|DE) (ESA (ZONA|REGION|CIUDAD)|ESE ESTADO|(EL )?MISMO ESTADO|(LA )?MISMA (ZONA|REGION|CIUDAD))|IN THAT (STATE|CITY|REGION|AREA))\b/;
	const texto = plano(pre.chatInput), nombrados = (t) => [...ESTADOS].filter((e) => new RegExp(`\\b${e}\\b`).test(plano(t))).map((e) => ({ texto: e[0] + e.slice(1).toLowerCase().replace(/ (.)/g, (_, c) => ' ' + c.toUpperCase()), relacion: 'sin_precisar' }));
	const lugares = (Array.isArray(it.lugares) ? it.lugares : []).filter((l) => l && typeof l.texto === 'string'), propios = lugares.filter((l) => !SENALA.test(plano(l.texto))), amb0 = it.ambiguedad || {};
	const antes = Array.isArray(st.lugar_tema) ? st.lugar_tema : [];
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
	LUGAR_TEMA = LUGAR_TEMA.slice(0, 3).map((l) => ({ texto: l.texto, relacion: 'sin_precisar' }));
}
