// TASK-0045 · K · orientación para quien ofrece o invierte. El texto legal sale de la ficha revisable, nunca de la memoria
// del modelo: toda cifra que no esté en la ficha o en el mensaje hace que se use el texto base de la ficha.
if (it.tipo === 'orientacion') {
	const FICHA = __FICHA_JSON__;
	const rol = it.rol === 'proveedor' ? 'proveedor' : 'inversionista';
	const cifras = (s) => (String(s).match(/\d+(?:[.,]\d+)*/g) || []).map((x) => x.replace(/[.,]/g, ''));
	let texto = String(it.respuesta || '').replace(/https?:\/\/\S+/g, '').replace(/[<>]/g, '').trim();
	let puntos = (Array.isArray(it.puntos) ? it.puntos : []).filter((p) => FICHA.puntos.some((x) => x.id === p));
	if (rol === 'inversionista') {
		const conocidas = new Set(cifras(FICHA.puntos.map((p) => p.texto).join(' ') + ' ' + FICHA.fecha_texto + ' ' + pre.chatInput));
		const ajenas = cifras(texto).filter((x) => !conocidas.has(x));
		if (!texto || ajenas.length) {
			validacion.corregidos.push(texto ? `cifras fuera de la ficha: ${ajenas.join(', ')}` : 'orientación sin texto');
			texto = FICHA.base.respuesta;
			puntos = FICHA.base.puntos;
		}
	} else puntos = [];
	const fuentes = [...new Set(puntos.flatMap((p) => FICHA.puntos.find((x) => x.id === p).fuentes))].map((f) => FICHA.fuentes[f]);
	const oferta = str(it.oferta);
	let grupos = (Array.isArray(it.aliados) ? it.aliados : []).filter((g) => Array.isArray(g) && str(g[0]) && str(g[1])).map((g) => [str(g[0]).replace(/[<>{}]/g, '').slice(0, 60), /^OPERADOR(ES|AS)$/.test(plano(g[1])) ? 'OPERADOR PRIVADO' : str(g[1])]);
	// Competidores: un término que contiene todo lo que él mismo ofrece («Tratamiento de Agua y Aguas Residuales»).
	const raices = (s) => plano(s).split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !GENERICOS.has(w) && !/^(PARA$|COMO$|SOBRE$|DESDE$|NUESTR|PRODUCT|ESPECIAL|CONSULTOR|SISTEMA|SOLUCION|TECNOLOG)/.test(w)).map((w) => w.slice(0, 4));
	const mias = raices(oferta || '');
	if (mias.length) grupos = grupos.filter((g) => { const r = new Set(raices(g[1])); return !mias.every((w) => r.has(w)); });
	// Pregunta puntual dentro de una orientación: se contesta sin repetir las empresas.
	const soloDato = !grupos.length && !!st.orientacion && !I.lugares.length;
	if (!grupos.length) grupos = soloDato ? st.orientacion.aliados : rol === 'inversionista' ? FICHA.aliados : [['Operadoras afiliadas', 'OPERADOR PRIVADO']];
	grupos = grupos.slice(0, 3);
	const filtros = { sin_ampliar: true };
	let region = null;
	for (const l of I.lugares) {
		let t = limpiaLugar(l.texto);
		const c = clase(t);
		if (c === 'region') region = l.texto;
		else { if (c === 'otro') t = ciudadCatalogo(l.texto) || t; const k = l.relacion === 'sede' ? (c === 'estado' ? 'sede_estados' : 'sede_ciudades') : 'lugar_cualquiera'; filtros[k] = [...(filtros[k] || []), c === 'estado' ? nombreEstado(t) : t]; }
	}
	guardar({ pendiente: null, busqueda: null, orientacion: { rol, oferta, aliados: grupos, lugares: I.lugares } });
	const comun = { rol, mensaje: texto, fuentes, aviso: rol === 'inversionista' ? FICHA.aviso : null, intent: it };
	const voz = vozDelAgente({ tool: 'search_empresas', sugerencias: it.voz && it.voz.sugerencias });
	if (soloDato) return salida({ accion: 'orientacion', ...comun, sugerencias: voz.sugerencias });
	const esOperadora = (t) => /^OPERADOR P/.test(plano(t));
	const sectorDe = (t) => SECTORES.find((x) => plano(x) === plano(t)) || null;
	const llamadas = grupos.map(([, termino]) => ({ accion: 'orientacion', tool: 'search_empresas', args: { explain: true, limit: 40, ...(sectorDe(termino) ? { queryIntent: 'SECTOR' } : { queryIntent: 'SERVICE', query: plano(termino).toLowerCase(), resolvedPhrases: [termino] }), filtros: esOperadora(termino) ? { sin_ampliar: true } : sectorDe(termino) ? { ...filtros, sectores: [sectorDe(termino)] } : filtros, ...(region && !esOperadora(termino) ? { lugar: region } : {}) } }));
	const [primera, ...otras] = llamadas;
	return [...salida({ ...primera, ...comun, oferta, grupos, lugares: I.lugares.map((l) => l.texto), sugerencias: voz.sugerencias }), ...otras.map((json) => ({ json }))];
}

