	// TASK-0048 · dictamen por empresa y requisito. Va en «Verificar», después de clasificar el objeto. Las tarjetas, el texto, las cifras,
	// el registro y el turno siguiente leen este resultado; nadie más decide si una empresa cumple.
	// «Tanques en Zulia desde 2021»: la obra que cumple lugar y fecha tiene que nombrar el objeto. Un término suelto del modelo («mantenimient»)
	// hacía pasar por igual un mantenimiento de pozos. Un fragmento largo puede venir cortado: ese no se descarta.
	if (rows.length && c.args.tema_proyecto && B.actividad) {
		const comun = /^(MANTEN|SERVIC|CONSTRU|REPARA|INSTAL|FABRIC|ALQUIL|SUMINI|TRANSP|INSPEC|TRABAJ|OBRA|PROYEC|MONTAJ|LIMPIE|EMPRES|EQUIPO|SISTEM|INDUST|GENERA|OPERAC)/;
		const nombres = [...new Set([B.actividad, ...(B.exactos || [])].flatMap((t) => Q(t).split(/[^A-Z0-9]+/)).filter((w) => w.length > 3 && !comun.test(w)).map((w) => w.replace(/(ES|S)$/, '').replace(/[AEO]$/, '')))];
		const obras = (x) => (Array.isArray(x.filtro_evidencia) ? x.filtro_evidencia : x.filtro_evidencia ? [x.filtro_evidencia] : []).map((e) => String(typeof e === 'string' ? e : e.fragmento || e.texto || e.descripcion || '')).filter(Boolean);
		const ajena = (x) => { const o = obras(x); return x.mismo_proyecto === true && nombres.length > 0 && o.length > 0 && !(x.experiencias_relacionadas || []).some((e) => !Array.isArray(x.filtro_evidencia) && nombres.some((w) => Q(e.fragmento).includes(w))) && !o.some((t) => t.length >= 270 || nombres.some((w) => Q(t).includes(w))); };
		if (rows.some((x) => !ajena(x))) rows = rows.filter((x) => !ajena(x) || (viol.push({ id: x.id, v: 'proyecto_distinto' }), false));
		else if (rows.every((x) => x.mismo_proyecto === true)) avisosExtra.push('No encontré una obra que reúna a la vez el tema, el lugar y la fecha; estas empresas los cumplen por separado.');
	}
	if (rows.length) {
		// Una condición que ya forma parte de lo buscado no se comprueba dos veces.
		const objetoQ = Q(B.actividad || ''), enObjeto = (r) => r.modo !== 'exclusion' && objetoQ.replace(/[^A-Z0-9]/g, '').includes(Q(r.valores[0]).replace(/[^A-Z0-9]/g, ''));
		// «empresas ISO 14001»: la norma es lo buscado, no una condición sobre otra cosa.
		const esObjeto = (r) => enObjeto(r) && !objetoQ.replace(Q(r.valores[0]), '').split(/[^A-Z0-9]+/).some((w) => w.length > 3 && !/^(CERTIFICA|NORMA|EMPRESA|CALIDAD|GESTION|SISTEMA)/.test(w));
		// Lo que solo sirve para apartar, y lo que ninguna ficha trae, no deja a nadie «a medias».
		const callado = (r) => ['accion', 'accion_ajena', 'valoracion'].includes(r.campo) || r.campo === 'otro' && r.modo === 'exclusion';
		const activos = (B.requisitos || []).filter((r) => !esObjeto(r));
		const probar = probador(B.actividad, fragmentosDelTurno(), B.relacion), veredicto = new Map();
		for (const x of rows) {
			const ev = activos.map((r) => probar(x, r)), pesa = (e, i) => !callado(activos[i]);
			veredicto.set(x, { ev, coincidencia: ev.some((e) => e.estado === 'contradicho') ? 'excluida' : ev.some((e, i) => pesa(e, i) && e.estado !== 'confirmado') ? 'parcial' : 'completa', falta: activos.some((r, i) => r.estricto && r.modo !== 'exclusion' && ev[i].estado === 'sin_dato') });
		}
		// «Solo las que fabrican»: si alguna lo declara, sobran las que no. Un contratista declarado no sobra aunque no diga para quién trabaja.
		activos.forEach((r, i) => { if (r.filtra && rows.some((x) => veredicto.get(x).ev[i].estado === 'confirmado')) for (const x of rows) { const d = veredicto.get(x); if (d.ev[i].estado !== 'confirmado' && !(r.campo === 'clientela' && entradasDe(x).some((e) => /CONTRATIST/.test(Q(e[1]))))) d.sobra = true; } });
		// «Transporte de carga» no es una oferta más general que «transporte de personal»: comparten la labor y cambia el objeto.
		const LABOR_ = /^(TRANSPORT|TRATAMIENT|CONSTRUC|INSPEC|LIMPIEZA|SUPERVIS|INSTALAC|MONTAJ|FABRICAC|REPARAC|MANTENIM|ALQUILER|VENTA|SUMINIST|SERVICI|EMPRESA|OBRA|GENERAL|INDUSTRI|EQUIPO|TODO|TIPO|ESPECIAL|INTEGRAL|LOGIST|MEDIO)/;
		const cosas = (t) => Q(t).split(/[^A-Z0-9]+/).filter((w) => w.length > 3 && !LABOR_.test(w)).map((w) => w.slice(0, 5)), pedidas = cosas(B.actividad || ''), labor = Q(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => LABOR_.test(w)).map((w) => w.slice(0, 7)), equivalen = new Set([...(B.exactos || []), ...(B.terminos || []), ...(B.cercanos || [])].map(Q)), otras = [...equivalen].flatMap(cosas);
		if (pedidas.length && labor.length) for (const x of rows) if (x._c === 'g' && x.grupo !== 'experiencia') { const ls = entradasDe(x).filter((e) => e[0] !== 'sector').map((e) => e[1]).filter((t) => Q(t).split(/[^A-Z0-9]+/).some((w) => labor.includes(w.slice(0, 7)))); const deOtra = ls.filter((t) => { const k = cosas(t); return !equivalen.has(Q(t)) && k.length && !k.some((w) => pedidas.includes(w) || otras.includes(w)); }), sola = ls.length - deOtra.length; // «Transporte» a secas solo cuenta si nadie declara lo pedido
			// Y estar en el sector «Ingeniería y construcción» no dice nada de helipuertos.
			const porSector = !ls.length && entradasDe(x).some((e) => e[0] === 'sector' && Q(e[1]).split(/[^A-Z0-9]+/).some((w) => labor.includes(w.slice(0, 7)))) && !entradasDe(x).some((e) => equivalen.has(Q(e[1])) || cosas(e[1]).some((w) => pedidas.includes(w) || otras.includes(w)));
			// Si además nombra el objeto en otra entrada («Repuestos de compresores»), sí es más general.
			const nombra = entradasDe(x).some((e) => e[0] !== 'sector' && cosas(e[1]).some((w) => pedidas.includes(w)));
			if (porSector || !nombra && deOtra.length && (!sola || rows.some((y) => 're'.includes(y._c)) && ls.every((t) => deOtra.includes(t) || !cosas(t).length))) veredicto.get(x).sobra = true; }
		// «Ingeniería de detalle», y alguien la declara: estar en el sector «Ingeniería y construcción» sin nada parecido en el catálogo no es una oferta más general.
		if (pedidas.length && rows.some((x) => 're'.includes(x._c) && x.grupo !== 'experiencia')) for (const x of rows) if (x._c === 'g' && x.grupo !== 'experiencia' && !entradasDe(x).some((e) => e[0] !== 'sector' && (equivalen.has(Q(e[1])) || cosas(e[1]).some((w) => pedidas.includes(w) || otras.includes(w))))) veredicto.get(x).sobra = true;
		// «Guaya» no es «Guayabo»: el principio del nombre propio no dice qué ofrece la empresa.
		const palabrasO = Q(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 4).map((w) => w.replace(/(ES|S)$/, ''));
		for (const x of rows) if (x._c === 'g' && x.grupo !== 'experiencia' && palabrasO.length) { const nom = Q(x.name).split(/[^A-Z0-9]+/), por = palabrasO.filter((w) => nom.some((p) => p.startsWith(w) && p.length > w.length + 1)); if (por.length && !entradasDe(x).some((e) => palabrasO.some((w) => Q(e[1]).includes(w)))) veredicto.get(x).sobra = true; }
		// Con alguien que hace lo pedido y con el objeto pedido, sobra lo que no cumple ninguna de las dos cosas: otra clase del mismo objeto
		// («bombas centrífugas» por «de cavidad progresiva»), o una obra que solo comparte una palabra («planta de agua» por «tratamiento de aguas»).
		if (rows.some((x) => x._c === 'r' && x.grupo !== 'experiencia') && matiz && matiz.relacion) for (const x of rows) if (x._c === 'g') veredicto.get(x).sobra = true;
		if (pedidas.length && labor.length && rows.some((x) => 're'.includes(x._c))) for (const x of rows) if (x._c === 'g' && x.grupo === 'experiencia' && !(x.experiencias_relacionadas || []).some((e) => Q(e.fragmento || e.texto).split(/[^A-Z0-9]+/).some((w) => labor.includes(w.slice(0, 7))))) veredicto.get(x).sobra = true;
		if (pedidas.length > 1 && rows.some((x) => 're'.includes(x._c) && x.grupo !== 'experiencia')) for (const x of rows) if (x._c === 'g' && x.grupo !== 'experiencia') { const ls = entradasDe(x).filter((e) => e[0] !== 'sector').map((e) => e[1]).filter((t) => cosas(t).some((w) => pedidas.includes(w))); if (ls.length && ls.every((t) => !equivalen.has(Q(t)) && cosas(t).some((w) => !pedidas.includes(w) && !otras.includes(w)))) veredicto.get(x).sobra = true; }
		// «Reparación de válvulas en planta de gas» no es una obra de plantas eléctricas, ni «pintura de tuberías», una de tubería continua: comparten
		// una palabra. Si alguna empresa ofrece lo pedido, la obra tiene que nombrarlo entero, con esas palabras o con un sinónimo del intérprete.
		const COMUN_ = /^(PETRO|CRUDO|VENEZ|NACIO|INDUS|MATER|PRODU)/, cosas2 = (t) => [...new Set(cosas(t).filter((w) => !COMUN_.test(w)))], frases_ = [...String(B.actividad || '').split(/[()]/), ...(B.exactos || [])].map(cosas2).filter((k) => k.length), pedido_ = frases_[0] || [];
		const formas = frases_.filter((k) => k.length > 1 && !(pedido_.length > 3 && k.length < pedido_.length && k.every((w) => pedido_.includes(w))) || !pedido_.includes(k[0])), nombra = (t) => { const c = cosas2(t); return formas.some((k) => k.every((w) => c.includes(w))); };
		if (pedido_.length > 1 && rows.some((x) => x.grupo !== 'experiencia' && (entradasDe(x).some((e) => nombra(e[1])) || pedido_.length > 3 && (x.experiencias_relacionadas || []).some((e) => nombra(e.fragmento || e.texto))))) for (const x of rows) if (x.grupo === 'experiencia') { const fs = (x.experiencias_relacionadas || []).map((e) => String(e.fragmento || e.texto || '')).filter(Boolean); if (fs.length && fs.every((f) => f.length < 270 && !nombra(f))) veredicto.get(x).sobra = true; }
		const enLugar = (B.lugares || []).filter((l) => l.relacion === 'sin_precisar').map((l) => Q(l.texto).replace(/^(EL )?ESTADO /, '')), lejos = (x) => (enLugar.length && ![x.state_name, x.city_name].some((s) => enLugar.includes(Q(s))) ? 1 : 0), hace = activos.findIndex((r) => r.campo === 'accion'), noHace = (x) => (hace >= 0 && veredicto.get(x).ev[hace].estado !== 'confirmado' ? 1 : 0), tipoCliente = activos.findIndex((r) => r.campo === 'clientela' && r.tipo), sinTipo = (x) => (tipoCliente >= 0 && !veredicto.get(x).ev[tipoCliente].exacta ? 1 : 0);
		// «Se alquilan camiones de vacío»: primero quien declara el alquiler, también entre las ofertas más generales.
		const labora = ['vende', 'repara', 'alquila', 'fabrica', 'instala', 'transporta'].includes(B.relacion) ? new Map(rows.map((x) => [x, probar(x, { id: 'rel', campo: 'accion', valores: [B.relacion] }).estado === 'confirmado' ? 0 : 1])) : null, noLabora = (x) => (labora && x._c === 'g' ? labora.get(x) : 0);
		const revisadas = rows.length, fuera = [], ORDEN = { r: 0, e: 1, g: 2, a: 3 };
		// Ampliar (tras decir que sí) deja pasar lo no confirmado, nunca lo contradicho.
		rows = rows.filter((x) => {
			const d = veredicto.get(x);
			if (d.sobra) { viol.push({ id: x.id, v: 'no_prueba_lo_pedido' }); return false; }
			if (d.coincidencia !== 'excluida' && !d.falta) return true;
			const motivo = d.coincidencia === 'excluida' ? 'contradicho' : 'sin_confirmar';
			fuera.push({ id: Number(x.id), motivo, evidencias: d.ev.filter((e) => e.estado !== 'confirmado') }); viol.push({ id: x.id, v: 'requisito_' + motivo });
			return false;
		});
		if (activos.length || enLugar.length || labora) rows = rows.map((x, i) => [x, i]).sort((a, b) => (a[0].grupo === 'experiencia') - (b[0].grupo === 'experiencia') || (ORDEN[a[0]._c] || 0) - (ORDEN[b[0]._c] || 0) || (veredicto.get(a[0]).coincidencia !== 'completa') - (veredicto.get(b[0]).coincidencia !== 'completa') || sinTipo(a[0]) - sinTipo(b[0]) || noHace(a[0]) - noHace(b[0]) || noLabora(a[0]) - noLabora(b[0]) || lejos(a[0]) - lejos(b[0]) || a[1] - b[1]).map((p) => p[0]);
		for (const x of rows) x._ev = veredicto.get(x).ev;
		if (matiz && rows.length < revisadas) {
			const n = (k, exp) => rows.filter((x) => k.includes(x._c) && (x.grupo === 'experiencia') === !!exp).length;
			const quedanG = rows.filter((x) => x._c === 'g').flatMap((x) => entradasDe(x).map((e) => Q(e[1])));
			Object.assign(matiz, { generales: (matiz.generales || []).filter((g) => quedanG.includes(Q(g))), capR: n('r'), capE: n('re'), capG: n('g'), capA: n('a'), expE: n('re', 1), expR: n('r', 1), capConExp: rows.filter((x) => x.grupo !== 'experiencia' && (x.experiencias_relacionadas || []).length).length });
		}
		// Cuántas empresas distintas declaran cada servicio que nombra el objeto. Se cuentan empresas, no etiquetas.
		const objeto = Q(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ES|S)$/, '').replace(/[AEO]$/, '')), etiquetas = new Map();
		if (objeto.length) for (const x of rows) for (const [fuente, t] of entradasDe(x)) if (fuente === 'servicio' && objeto.every((w) => Q(t).includes(w))) etiquetas.set(t, new Set([...(etiquetas.get(t) || []), x.id]));
		const cuenta = (i, e) => rows.filter((x) => veredicto.get(x).ev[i].estado === e).length;
		dictamen = {
			version: 'cira-dictamen-1', revisadas, tope: (Array.isArray(body) ? body : body.resultados || []).length >= (c.args.limit || 60),
			requisitos: activos.map((r, i) => ({ id: r.id, campo: r.campo, valores: r.valores, dicho: r.dicho, modo: r.modo, estricto: r.estricto, callado: callado(r), en_objeto: enObjeto(r), ...(r.tipo ? { tipo: r.tipo, exactas: rows.filter((x) => veredicto.get(x).ev[i].exacta).length } : {}), confirmadas: cuenta(i, 'confirmado'), sin_dato: cuenta(i, 'sin_dato'), por_aclarar: cuenta(i, 'pendiente_aclaracion') })),
			etiquetas: [...etiquetas].map(([nombre, s]) => ({ nombre, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 2),
			empresas: rows.map((x) => ({ id: Number(x.id), coincidencia: veredicto.get(x).coincidencia, evidencias: veredicto.get(x).ev })), descartadas: fuera,
		};
	}
