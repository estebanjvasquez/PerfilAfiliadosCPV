// TASK-0045 · K · orientación: un grupo de empresas por llamada, hasta cinco por grupo, sin repetir y solo con coincidencia textual.
if (c.accion === 'orientacion') {
	const vistos = new Set();
	let fallos = 0;
	const grupos = $input.all().map((item, i) => {
		let filas = [];
		let fallo = false;
		try {
			if (item.json.error) throw new Error('llamada');
			const t = String(item.json.data);
			const mm = t.match(/data:\s*(\{[\s\S]*\})/);
			const b = JSON.parse(JSON.parse(mm ? mm[1] : t).result.content[0].text);
			filas = Array.isArray(b) ? b : b.resultados || [];
			if (b.lugar && b.lugar.respaldo) filas = [];
		} catch (e) { fallos++; fallo = true; }
		// «Operador privado» lo marcan empresas con decenas de servicios: aquí solo valen las que lo tienen como actividad principal.
		const operadoras = /^OPERADOR P/.test(plano(c.grupos[i][1]));
		if (operadoras) filas = filas.filter((x) => ((x.explain && x.explain.fuentes) || []).some((f) => f.lista === 'sector_focus'));
		const buenas = filas.filter((x) => ((x.explain && x.explain.fuentes) || []).some((f) => f.tipo === 'coincide' || f.lista === 'sector') && !vistos.has(String(x.id)));
		const elegidas = [...buenas.filter((x) => x.grupo !== 'experiencia'), ...buenas.filter((x) => x.grupo === 'experiencia')].slice(0, 5);
		elegidas.forEach((x) => vistos.add(String(x.id)));
		return { etiqueta: c.grupos[i][0], operadoras, fallo, filas: elegidas.map((x) => ({ id: Number(x.id), name: String(x.name).replace(/\s+/g, ' ').trim(), city: x.city_name || null })) };
	});
	const rows = grupos.flatMap((g) => g.filas);
	const tarjetas = rows.map((x) => ({ id: x.id, nombre: x.name }));
	return [{ json: { rows, grupos, lugar: null, search_log_id: null, fallo: fallos === grupos.length ? 'http' : null, violaciones: [], mensajeDirecto: 'orientacion', t_mcp, _nuevo: { ...est0, ...(c._parche || {}), fallida: null, tarjetas, mostrados: tarjetas.map((t) => t.id), t: Date.now() } } }];
}

