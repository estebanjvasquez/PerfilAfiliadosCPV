	// TASK-0045 · K. En una región, «sede» y «trabajos» son requisitos distintos y se comprueban con lo que trae la fila.
	const B = c.busqueda || {};
	const reg = lugar && c.args.lugar ? (B.lugares || []).find((l) => plano(l.texto) === plano(c.args.lugar)) : null;
	if (reg && reg.relacion === 'trabajos') rows = rows.filter((x) => x.lugar_evidencia || (viol.push({ id: x.id, v: 'region_trabajos' }), false));
	if (reg && reg.relacion === 'sede' && (lugar.estados_sede || []).length) {
		const es = lugar.estados_sede.map(plano);
		rows = rows.filter((x) => es.includes(plano(x.state_name)) || (viol.push({ id: x.id, v: 'region_sede' }), false));
	}
	// «Que ya lo hayan hecho»: no basta un proyecto cualquiera; tiene que haber uno relacionado con el tema.
	// TASK-0047. Si todo el tema ya está en el filtro de experiencia («trabajos costa afuera» con el texto «costa afuera»), la
	// evidencia de ese filtro lo prueba: no se exige otra coincidencia, que depende de los términos que añada el modelo.
	const vacias = /^(DE|DEL|LA|LAS|EL|LOS|EN|Y|O|A|CON|PARA|POR|TRABAJOS?|PROYECTOS?|OBRAS?|EXPERIENCIAS?|OPERACION(ES)?|ACTIVIDAD(ES)?)$/;
	const enFiltro = new Set((((f.experiencia || {}).textos) || []).flatMap((t) => plano(t).split(/[^A-Z0-9]+/)));
	const delTema = plano(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w && !vacias.test(w));
	const probado = (x) => !!x.filtro_evidencia && delTema.length > 0 && delTema.every((w) => enFiltro.has(w));
	const conTema = (x) => (x.experiencias_relacionadas || []).some((e) => e.via === 'literal');
	const soloLiteral = rows.some(conTema);
	if (B.trabajos && B.actividad) rows = rows.filter((x) => probado(x) || (soloLiteral ? conTema(x) : (x.experiencias_relacionadas || []).length) || (viol.push({ id: x.id, v: 'trabajo_sin_tema' }), false));
	// Orden: dentro de cada grupo, primero lo que coincide con lo que pidió el usuario y después lo que aportan los términos.
	if (c.args.query) {
		const q = plano(c.args.query);
		const pide = (x) => (((x.explain && x.explain.fuentes) || []).some((f) => f.tipo === 'coincide' && plano(f.frase) === q) ? 0 : 1);
		// Qué prueba cada fila: 0 = coincide con lo pedido o con un término equivalente; 1 = solo se parece a lo pedido;
		// 2 = solo coincide con una categoría cercana; 3 = solo se parece a un término añadido (se descarta).
		const propias = new Set([q, ...(B.terminos || []), ...(B.exactos || []), B.actividad].map(plano));
		const pedido = new Set([q, plano(B.actividad)]);
		// Un término añadido de una palabra debe empezar palabra en el dato que lo prueba («vacío» no vale dentro de «preservación»).
		const literal = (f) => {
			const t = plano(f.frase);
			if (pedido.has(t) || t.includes(' ') || f.lista === 'fulltext') return true;
			const d = plano(f.detalle).split('"' + t + '"').slice(1).join(' ');
			return !d || (' ' + d.replace(/[^A-Z0-9]+/g, ' ')).includes(' ' + t);
		};
		const prueba = (x) => {
			if (B.trabajos && probado(x)) return 0;
			const fs = (x.explain && x.explain.fuentes) || [];
			if (!fs.length || fs.some((f) => f.tipo === 'coincide' && propias.has(plano(f.frase)) && literal(f))) return 0;
			if (fs.some((f) => pedido.has(plano(f.frase)))) return 1;
			// El nombre de la empresa casi igual a la palabra pedida («KATERING»); se confirma letra a letra más abajo.
			if (fs.some((f) => f.lista === 'name_typo' && (B.exactos || []).some((e) => plano(e) === plano(f.frase)))) return 1;
			return fs.some((f) => f.tipo === 'coincide') ? 2 : 3;
		};
		const vecinas = rows.filter((x) => prueba(x) === 2);
		rows = rows.filter((x) => prueba(x) < 2);
		const firmes = rows.length;
		if (firmes < 3 && !c.args.lugar) {
			const ya = new Set(rows.map((x) => String(x.id)));
			rows = rows.concat([...cercanas, ...vecinas].filter((x, i, xs) => xs.findIndex((y) => y.id === x.id) === i).filter((x) => !ya.has(String(x.id)) && !cumple(x) && prueba(x) === 2 && !(B.trabajos && !(x.experiencias_relacionadas || []).length)).slice(0, 10));
		}
		const clase = new Map(rows.map((x) => [x, prueba(x)]));
		if (rows.some((x) => clase.get(x) === 2)) avisosExtra.push(`${firmes ? 'Encontré pocas coincidencias directas; al final añado' : 'No encontré coincidencias directas; te muestro'} empresas de categorías cercanas${(B.cercanos || []).length ? ` (${B.cercanos.join('; ')})` : ''}: confirma con ellas si hacen lo que buscas.`);
		const pref = (B.preferencias || []).map(plano).filter((p) => p.length >= 4);
		const gusta = (x) => (pref.some((p) => [x.city_name, x.state_name].some((l) => { const y = plano(l); return y && (p.includes(y) || y.includes(p)); })) ? 0 : 1);
		const g = (x) => (x.grupo === 'experiencia' ? 1 : 0);
		rows = rows.map((x, i) => [x, i]).sort((a, b) => (clase.get(a[0]) === 2) - (clase.get(b[0]) === 2) || g(a[0]) - g(b[0]) || clase.get(a[0]) - clase.get(b[0]) || gusta(a[0]) - gusta(b[0]) || pide(a[0]) - pide(b[0]) || a[1] - b[1]).map((x) => x[0]);
		if (pref.length) avisosExtra.push(rows.some((x) => gusta(x) === 0) ? `Primero, las que cumplen tu preferencia (${B.preferencias.join(', ')}).` : `Ninguna cumple tu preferencia (${B.preferencias.join(', ')}); te muestro las demás.`);
__EXACTO__
	}
