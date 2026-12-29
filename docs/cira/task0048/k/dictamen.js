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
		const callado = (r) => r.campo === 'accion_ajena' || r.campo === 'valoracion' || r.campo === 'otro' && r.modo === 'exclusion';
		const activos = (B.requisitos || []).filter((r) => !esObjeto(r));
		const probar = probador(B.actividad, fragmentosDelTurno(), B.relacion), veredicto = new Map();
		for (const x of rows) {
			const ev = activos.map((r) => probar(x, r)), pesa = (e, i) => !callado(activos[i]);
			veredicto.set(x, { ev, coincidencia: ev.some((e) => e.estado === 'contradicho') ? 'excluida' : ev.some((e, i) => pesa(e, i) && e.estado !== 'confirmado') ? 'parcial' : 'completa', falta: activos.some((r, i) => r.estricto && r.modo !== 'exclusion' && ev[i].estado === 'sin_dato') });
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
			requisitos: activos.map((r, i) => ({ id: r.id, campo: r.campo, valores: r.valores, dicho: r.dicho, modo: r.modo, estricto: r.estricto, callado: callado(r), en_objeto: enObjeto(r), confirmadas: cuenta(i, 'confirmado'), sin_dato: cuenta(i, 'sin_dato'), por_aclarar: cuenta(i, 'pendiente_aclaracion') })),
			etiquetas: [...etiquetas].map(([nombre, s]) => ({ nombre, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 2),
			empresas: rows.map((x) => ({ id: Number(x.id), coincidencia: veredicto.get(x).coincidencia, evidencias: veredicto.get(x).ev })), descartadas: fuera,
		};
	}
