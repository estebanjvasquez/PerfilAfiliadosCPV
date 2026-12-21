// TASK-0043 · O · expansión determinista de la salida compacta del intérprete (t43-compacta-1) al contrato semántico de
// TASK-0042 (t42-intencion-1). Se inserta en «Compilar» justo después de leer el JSON, así que la validación, la
// combinación con el estado, la matriz de capacidades y las acciones son las mismas que en C.
// - Las claves omitidas toman su valor por defecto (null, [], false, "capacidad").
// - "tema" omitido es la actividad.
// - Las claves desconocidas se conservan para que la validación de C las rechace y las registre.
function expandir(o) {
	const COMPACTAS = ['tipo', 'cambio', 'actividad', 'relacion', 'sector', 'lugares', 'excluir', 'desde', 'hasta', 'trabajos', 'empresa', 'quitar', 'preferencias', 'inferido', 'pregunta', 'opciones', 'respuesta', 'tema', 'enfoque', 'intro', 'sugerencias'];
	const lista = (v) => (Array.isArray(v) ? v : []);
	const par = (x, a, b) => (Array.isArray(x) ? { [a]: x[0] ?? null, [b]: x[1] ?? null } : x && typeof x === 'object' ? { [a]: x[a] ?? x[0] ?? null, [b]: x[b] ?? x[1] ?? null } : null);
	const emp = o.empresa && typeof o.empresa === 'object' ? o.empresa : {};
	const pregunta = typeof o.pregunta === 'string' && o.pregunta.trim() ? o.pregunta.trim() : null;
	const actividad = o.actividad ?? null;
	const it = {
		version: 't42-intencion-1',
		tipo: o.tipo ?? null,
		cambio: o.cambio ?? null,
		actividad,
		relacion: o.relacion ?? null,
		sector: o.sector ?? null,
		lugares: lista(o.lugares).map((x) => par(x, 'texto', 'relacion')).filter(Boolean),
		excluir: lista(o.excluir).map((x) => par(x, 'campo', 'valor')).filter(Boolean),
		periodo: { desde: o.desde ?? null, hasta: o.hasta ?? null },
		requiere_trabajos_documentados: o.trabajos === true,
		empresa: { nombre: emp.nombre ?? null, rif: emp.rif ?? null, posicion_tarjeta: emp.pos ?? emp.posicion_tarjeta ?? null },
		quitar: lista(o.quitar),
		preferencias: lista(o.preferencias),
		ambiguedad: { hay: !!pregunta, pregunta, opciones: lista(o.opciones) },
		inferido: lista(o.inferido),
		respuesta: o.respuesta ?? null,
		voz: { tema: o.tema ?? (o.tipo === 'busqueda' ? actividad : null), enfoque: o.enfoque === 'experiencia' ? 'experiencia' : 'capacidad', intro: o.intro ?? null, sugerencias: lista(o.sugerencias) },
	};
	for (const k of Object.keys(o)) if (!COMPACTAS.includes(k)) it[k] = o[k];
	return it;
}
