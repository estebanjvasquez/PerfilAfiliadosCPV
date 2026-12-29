// TASK-0048 · comparación de tarjetas ya mostradas. Un dato por empresa y condición; lo que la ficha no dice se escribe así, no se deduce.
if (c.accion === 'comparar') {
	const B = est0.busqueda || {}, probar = probador(B.actividad, fragmentosDelTurno(), B.relacion), previas = new Map((est0.tarjetas || []).map((t) => [Number(t.id), t.ev || []]));
	const reqs = (B.requisitos || []).filter((r) => !['accion_ajena', 'valoracion'].includes(r.campo) && !(r.campo === 'otro' && r.modo === 'exclusion')), raices = Q(B.actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3).map((w) => w.replace(/(ES|S)$/, '').replace(/[AEO]$/, ''));
	// Pregunta sobre lo mostrado: cada parte se prueba con una sola línea del catálogo, la sede o un trabajo de esa empresa.
	const elegir = (x, p) => {
		const sede = [x.city_name, x.state_name].map(Q);
		if (p.lugar && !p.obra && !p.pruebas.length) return sede.includes(p.lugar) ? { fuente: 'sede', valor: [x.city_name, x.state_name].filter(Boolean).join(', ') } : null;
		if (p.lugar && !p.obra && !sede.includes(p.lugar)) return null;
		const sirve = (t) => p.pruebas.every((r) => new RegExp('(^|[^A-Z0-9])(' + r + ')').test(Q(t))) && (!p.conObjeto || !raices.length || raices.some((w) => Q(t).includes(w))) && (!p.obra || !p.lugar || Q(t).includes(p.lugar));
		const linea = p.obra ? null : entradasDe(x).find((e) => e[0] !== 'sector' && sirve(e[1])); if (linea) return { fuente: 'catalogo', valor: linea[1] };
		const obra = [...((x.comprobado || {})[p.id] || []).map((e) => e.texto), ...(x.experiencias_relacionadas || []).map((e) => e.fragmento || e.texto)].find((t) => t && sirve(t)); return obra ? { fuente: 'trabajo', valor: String(obra).slice(0, 160) } : null;
	};
	const empresas = $input.all().map((item, i) => {
		const t = c.comparadas[i];
		try {
			if (item.json.error) throw new Error('llamada');
			const s = String(item.json.data), mm = s.match(/data:\s*(\{[\s\S]*\})/), b = JSON.parse(JSON.parse(mm ? mm[1] : s).result.content[0].text), x = Array.isArray(b) ? b[0] : b;
			if (!x || !x.id) throw new Error('forma');
			const ev = reqs.map((r) => { const a = probar(x, r), p = (previas.get(Number(x.id)) || []).find((e) => e.campo === r.campo && e.requisito === r.id); return a.estado === 'sin_dato' && p ? p : a; });
			return { id: Number(x.id), nombre: x.name, sede: [x.city_name, x.state_name].filter(Boolean).join(', ') || null, sectores: x.sectores || null, declara: entradasDe(x).filter((e) => e[0] !== 'sector' && raices.length && raices.some((w) => Q(e[1]).includes(w))).map((e) => e[1]).slice(0, 3), evidencias: ev, ...(c.eleccion ? {} : { otros: [...new Set(entradasDe(x).filter((e) => e[0] === 'servicio' && !raices.some((w) => Q(e[1]).includes(w))).map((e) => e[1]))].slice(0, 3), trabajo: ((x.comprobado || {}).r92 || []).filter((e) => e.fuente === 'experiencia').map((e) => ({ texto: String(e.fragmento || e.texto || e.descripcion || '').slice(0, 120), fecha: String(e.fecha || e.anio || e.fecha_fin || e.fecha_inicio || '').slice(0, 4) })).filter((e) => e.texto)[0] || null }), ...(c.eleccion && c.eleccion.catalogo ? { catalogo: [...new Set(entradasDe(x).filter((e) => e[0] === 'servicio').map((e) => e[1]))] } : {}), ...(c.eleccion && c.eleccion.reciente ? { fechas: [...(x.experiencias || []), ...(x.experiencias_relacionadas || []), ...Object.values(x.comprobado || {}).flat()].map((e) => ({ texto: String(e.fragmento || e.texto || e.descripcion || '').slice(0, 160), fecha: Number(String(e.fecha || e.anio || e.fecha_fin || e.fecha_inicio || '').slice(0, 4)) || 0 })).filter((e) => e.texto && e.fecha).sort((a, b) => b.fecha - a.fecha).slice(0, 1) } : {}), ...(c.eleccion ? { partes: c.eleccion.partes.map((p) => elegir(x, p)), preguntas: c.eleccion.requisitos.map((r) => probar(x, r)) } : {}) };
		} catch (e) { return { id: t.id, nombre: t.nombre, fallo: true, evidencias: [] }; }
	});
	const todas = empresas.every((e) => e.fallo), cumplen = c.eleccion ? empresas.filter((e) => !e.fallo && (e.partes.some(Boolean) || e.preguntas.some((q) => q.estado === 'confirmado'))) : [], una = empresas.length === 1 ? empresas[0] : cumplen.length === 1 ? cumplen[0] : null;
	return [{ json: { rows: [], comparacion: todas ? null : { empresas, requisitos: reqs, actividad: B.actividad || null, eleccion: c.eleccion || null }, lugar: null, search_log_id: null, fallo: todas ? 'http' : null, violaciones: [], mensajeDirecto: todas ? 'Tuve un problema técnico al leer las fichas y no pude compararlas. Inténtalo de nuevo en un momento.' : 'comparacion', t_mcp, _nuevo: { ...est0, elegida: una ? { id: una.id, nombre: una.nombre } : null, pendiente: null, t: Date.now() } } }];
}
