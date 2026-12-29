// TASK-0047 · K2. Dos lecturas que no pueden depender de lo que el modelo decida en cada intento.
// 1) «venta de zapatos», «alquiler de grúas»: nombrar algo sin decir que es suyo es una búsqueda, no un proveedor que se ofrece.
if (it.tipo === 'orientacion' && it.rol === 'proveedor' && !st.orientacion && !(st.perfil && st.perfil.rol === 'proveedor')) {
	const dicho = plano(pre.chatInput);
	const suyo = /\b(SOY|SOMOS|OFREZCO|OFRECEMOS|OFRECER|VENDO|VENDEMOS|VENDER|FABRICO|FABRICAMOS|TENGO|TENEMOS|MI|MIS|NUESTR[OA]S?|PRESTO|PRESTAMOS|REPRESENTO|REPRESENTAMOS|DISTRIBUYO|DISTRIBUIMOS|HAGO|HACEMOS|PRODUCIMOS|IMPORTAMOS|ALQUILO|ALQUILAMOS|REPARO|REPARAMOS|QUIERO|QUEREMOS|BUSCO|BUSCAMOS|CLIENTES?|COMPRADOR(ES)?|QUIENES?|WE|OUR|MY|I)\b/.test(dicho);
	if (!suyo) {
		validacion.corregidos.push('orientación → búsqueda: no dice que el producto sea suyo');
		const que = typeof it.oferta === 'string' && it.oferta.trim() ? it.oferta.trim() : String(pre.chatInput).trim().slice(0, 120);
		it = { ...it, tipo: 'busqueda', rol: null, cambio: 'nueva', actividad: it.actividad || que, oferta: null, aliados: [], respuesta: null, puntos: [], abierta: false, paso: null };
	}
}
// 2) «costa afuera» es un lugar: se exige siempre como tal y no se diluye dentro de la actividad.
const MAR_TERMINOS = ['costa afuera', 'costa fuera', 'offshore', 'off shore'];
if (it.tipo === 'busqueda') {
	const MAR = /\b(en\s+)?(costa\s*a?fuera|off-?\s?shore|mar\s+adentro)\b/gi;
	const enMar = (s) => typeof s === 'string' && new RegExp(MAR.source, 'i').test(s);
	if (enMar(it.actividad)) {
		const resto = it.actividad.replace(MAR, ' ').replace(/\s+/g, ' ').replace(/\s+(de|en|para|a|del|y)$/i, '').trim();
		const util = resto.split(/\s+/).some((w) => plano(w).length >= 4 && !/^(TRABAJOS?|SERVICIOS?|PROYECTOS?|OBRAS?|EMPRESAS?|OPERACION(ES)?|ACTIVIDAD(ES)?|EXPERIENCIAS?)$/.test(plano(w)));
		it.actividad = util ? resto : null;
		if (!(Array.isArray(it.lugares) ? it.lugares : []).some((l) => l && enMar(l.texto))) it.lugares = [...(Array.isArray(it.lugares) ? it.lugares : []), { texto: 'costa afuera', relacion: 'trabajos' }];
		validacion.corregidos.push('«costa afuera» pasa de la actividad al lugar');
	}
	if (Array.isArray(it.lugares)) it.lugares = it.lugares.map((l) => (l && enMar(l.texto) ? { ...l, texto: 'costa afuera', relacion: 'trabajos' } : l));
	// «servicios offshore»: sin el lugar no queda ninguna actividad que buscar.
	if (typeof it.actividad === 'string' && /^(LOS |LAS )?(TRABAJOS?|SERVICIOS?|PROYECTOS?|OBRAS?|EMPRESAS?|OPERACION(ES)?|ACTIVIDAD(ES)?|EXPERIENCIAS?)$/.test(plano(it.actividad)) && (it.lugares || []).some((l) => l && l.texto === 'costa afuera')) it.actividad = null;
	if (it.actividad == null || (it.lugares || []).some((l) => l && l.texto === 'costa afuera')) for (const k of ['terminos', 'cercanos']) if (Array.isArray(it[k])) it[k] = it[k].filter((x) => !enMar(x));
}
// 3) «venta de zapatos» expresa la relación aunque el modelo la deje dentro de la actividad.
if (it.tipo === 'busqueda' && !it.relacion && typeof it.actividad === 'string') {
	const m = plano(it.actividad).match(/^(VENTA|SUMINISTRO|ALQUILER|ARRENDAMIENTO|RENTA|FABRICACION) DE /);
	if (m) it.relacion = { VENTA: 'vende', SUMINISTRO: 'vende', FABRICACION: 'fabrica' }[m[1]] || 'alquila';
	else if (/^([A-Z]+ Y )?(MANTENIMIENTO|REPARACION)( Y [A-Z]+)? (DE|A) /.test(plano(it.actividad))) it.relacion = 'repara';
}
// 4) «que no sean de servicios a pozos»: si lo excluido se llama igual que un sector del directorio, es el sector.
if (Array.isArray(it.excluir)) it.excluir = it.excluir.map((x) => (x && x.campo === 'actividad' && typeof x.valor === 'string' && SECTORES.some((s) => plano(s) === plano(x.valor).replace(/^(EL )?SECTOR (DE )?/, '')) ? { ...x, campo: 'sector', valor: x.valor.replace(/^(el )?sector (de )?/i, '') } : x));
// 5) Una norma escrita por el usuario («ISO 9001», «API 6A») no se pierde: si el modelo la omite, va a «otros» y se avisa.
if (it.tipo === 'busqueda') {
	const junto = (s) => plano(s).replace(/[^A-Z0-9]/g, '');
	const leido = junto([it.actividad, ...(Array.isArray(it.otros) ? it.otros : []), ...(Array.isArray(it.exacto) ? it.exacto : []), ...(Array.isArray(it.exactos) ? it.exactos : [])].filter((x) => typeof x === 'string').join(' '));
	const normas = (String(pre.chatInput).match(/\b(ISO|API|ASME|ASTM|OHSAS|COVENIN|NACE)[\s-]*\d+[A-Z]?\b/gi) || []).filter((n) => !leido.includes(junto(n)));
	if (normas.length) it.otros = [...(Array.isArray(it.otros) ? it.otros : []), ...normas];
}
// 6) «en Venezuela» no distingue nada en un directorio venezolano: exigirlo como lugar solo quita empresas que no lo escriben.
if (it.tipo === 'busqueda' && Array.isArray(it.lugares)) it.lugares = it.lugares.filter((l) => !(l && /^(VENEZUELA|(TODO )?EL PAIS|TODA VENEZUELA|(A )?NIVEL NACIONAL)$/.test(plano(l.texto))));
