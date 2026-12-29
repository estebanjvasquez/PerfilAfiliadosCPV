	// TASK-0048 · dictamen por empresa y requisito. Va en «Verificar», después de clasificar el objeto. Las tarjetas, el texto, las cifras,
	// el registro y el turno siguiente leen este resultado; nadie más decide si una empresa cumple.
	if (rows.length) {
		// Una condición que ya forma parte de lo buscado no se comprueba dos veces.
		const objetoQ = Q(B.actividad || ''), enObjeto = (r) => r.modo !== 'exclusion' && objetoQ.replace(/[^A-Z0-9]/g, '').includes(Q(r.valores[0]).replace(/[^A-Z0-9]/g, ''));
		// «empresas ISO 14001»: la norma es lo buscado, no una condición sobre otra cosa.
		const esObjeto = (r) => enObjeto(r) && !objetoQ.replace(Q(r.valores[0]), '').split(/[^A-Z0-9]+/).some((w) => w.length > 3 && !/^(CERTIFICA|NORMA|EMPRESA|CALIDAD|GESTION|SISTEMA)/.test(w));
		const activos = (B.requisitos || []).filter((r) => !esObjeto(r));
		const probar = probador(B.actividad, fragmentosDelTurno()), veredicto = new Map();
		for (const x of rows) {
			const ev = activos.map((r) => probar(x, r));
			veredicto.set(x, { ev, coincidencia: ev.some((e) => e.estado === 'contradicho') ? 'excluida' : ev.some((e) => e.estado !== 'confirmado') ? 'parcial' : 'completa', falta: activos.some((r, i) => r.estricto && r.modo !== 'exclusion' && ev[i].estado === 'sin_dato') });
		}
		const revisadas = rows.length, fuera = [], ORDEN = { r: 0, e: 1, g: 2, a: 3 };
		// Ampliar (tras decir que sí) deja pasar lo no confirmado, nunca lo contradicho.
		rows = rows.filter((x) => {
			const d = veredicto.get(x);
			if (d.coincidencia !== 'excluida' && !d.falta) return true;
			const motivo = d.coincidencia === 'excluida' ? 'contradicho' : 'sin_confirmar';
			fuera.push({ id: Number(x.id), motivo, evidencias: d.ev.filter((e) => e.estado !== 'confirmado') }); viol.push({ id: x.id, v: 'requisito_' + motivo });
			return false;
		});
		if (activos.length) rows = rows.map((x, i) => [x, i]).sort((a, b) => (a[0].grupo === 'experiencia') - (b[0].grupo === 'experiencia') || (ORDEN[a[0]._c] || 0) - (ORDEN[b[0]._c] || 0) || (veredicto.get(a[0]).coincidencia !== 'completa') - (veredicto.get(b[0]).coincidencia !== 'completa') || a[1] - b[1]).map((p) => p[0]);
		for (const x of rows) x._ev = veredicto.get(x).ev;
		if (matiz && fuera.length) {
			const n = (k, exp) => rows.filter((x) => k.includes(x._c) && (x.grupo === 'experiencia') === !!exp).length;
			Object.assign(matiz, { capR: n('r'), capE: n('re'), capG: n('g'), capA: n('a'), expE: n('re', 1), expR: n('r', 1), capConExp: rows.filter((x) => x.grupo !== 'experiencia' && (x.experiencias_relacionadas || []).length).length });
		}
		// Cuántas empresas distintas declaran cada servicio que nombra el objeto. Se cuentan empresas, no etiquetas.
		const objeto = Q(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ES|S)$/, '').replace(/[AEO]$/, '')), etiquetas = new Map();
		if (objeto.length) for (const x of rows) for (const [fuente, t] of entradasDe(x)) if (fuente === 'servicio' && objeto.every((w) => Q(t).includes(w))) etiquetas.set(t, new Set([...(etiquetas.get(t) || []), x.id]));
		const cuenta = (i, e) => rows.filter((x) => veredicto.get(x).ev[i].estado === e).length;
		dictamen = {
			version: 'cira-dictamen-1', revisadas, tope: (Array.isArray(body) ? body : body.resultados || []).length >= (c.args.limit || 60),
			requisitos: activos.map((r, i) => ({ id: r.id, campo: r.campo, valores: r.valores, dicho: r.dicho, modo: r.modo, estricto: r.estricto, en_objeto: enObjeto(r), confirmadas: cuenta(i, 'confirmado'), sin_dato: cuenta(i, 'sin_dato'), por_aclarar: cuenta(i, 'pendiente_aclaracion') })),
			etiquetas: [...etiquetas].map(([nombre, s]) => ({ nombre, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 2),
			empresas: rows.map((x) => ({ id: Number(x.id), coincidencia: veredicto.get(x).coincidencia, evidencias: veredicto.get(x).ev })), descartadas: fuera,
		};
	}
