// TASK-0048 · parte documental de la respuesta: cada frase con su cita, las fuentes con enlace y fecha, y lo que no consta. La usan «Avance»
// y «Final» sobre la misma decisión de «Compilar»: aquí no se valida ni se corrige nada.
function bloqueDocumental(d) {
	if (!d || !d.pidio) return '';
	const en = d.ingles === true, e = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), p = (s) => '<p style="margin:0 0 8px 0">' + s + '</p>';
	const orden = [], clave = (f) => f.url || f.titulo, num = (f) => { let i = orden.findIndex((x) => clave(x) === clave(f)); if (i < 0) i = orden.push(f) - 1; return i + 1; };
	let h = (d.afirmaciones || []).map((a) => p(e(a.texto) + ' <span style="font-size:11px;color:var(--color-text-secondary)">' + [...new Set(a.fuentes.map(num))].map((n) => '[' + n + ']').join('') + '</span>')).join('');
	if (d.gestiona) h = p(d.gestiona + ' directamente la Cámara Petrolera de Venezuela.') + h;
	const fecha = (s) => (en ? String(s).slice(0, 10) : String(s).slice(0, 10).split('-').reverse().join('/'));
	if (d.falta.length && !(d.falta.length === 1 && d.falta[0] === 'cómo afiliarse' && d.gestiona)) {
		// «Si sigue vigente…» no se encuentra: se confirma o no.
		const duda = d.falta.filter((x) => /^(si|whether|if) /i.test(x)), dato = d.falta.filter((x) => !duda.includes(x));
		if (d.fallo) h += p(en ? 'I could not check the Chamber\'s documents right now; that does not mean the information does not exist. Please try again in a moment.' : 'Ahora mismo no pude consultar los documentos de la Cámara; eso no significa que el dato no exista. Inténtalo de nuevo en un momento.');
		else {
			if (dato.length) h += p(en ? 'I can\'t find ' + e(dato.join(' or ')) + ' in the Chamber sources I can check.' : 'No encuentro ' + e(dato.length > 1 ? dato.slice(0, -1).join(', ') + ' ni ' + dato.at(-1) : dato[0]) + ' en las fuentes de la Cámara que puedo consultar.');
			if (duda.length) h += p(en ? 'I can\'t confirm ' + e(duda.join('; ')) + ' with the Chamber sources I can check.' : 'No puedo confirmar ' + e(duda.join('; ')) + ' con las fuentes de la Cámara que puedo consultar.');
		}
	}
	if (d.objetivo) h += p(e(objetivoPerfil(en)));
	if (d.contacto || d.invita) h += p((d.invita ? (en ? 'For more information, contact the Chamber: ' : 'Para más información, contacta a la Cámara: ') : en ? 'The Chamber can confirm it: ' : d.gestiona && d.falta[0] === 'cómo afiliarse' ? 'Escríbele o llámala para conocer los requisitos y los pasos: ' : 'La Cámara puede confirmártelo: ') + '<a href="https://camarapetrolera.org/" target="_blank" rel="noopener">camarapetrolera.org</a> · perfilafiliados@camarapetrolera.org · +58 212 7941222');
	if (orden.length) h += '<div style="font-size:12px;color:var(--color-text-secondary);margin:0 0 8px 0">' + (en ? 'Sources: ' : 'Fuentes: ') + orden.map((f, i) => '[' + (i + 1) + '] ' + (/^https:\/\//.test(f.url || '') ? '<a href="' + e(f.url) + '" target="_blank" rel="noopener">' + e(f.titulo) + '</a>' : e(f.titulo)) + (f.publicado ? ' (' + fecha(f.publicado) + ')' : '')).join(' · ') + '</div>';
	// Fichas del panel: fecha de consulta y aviso, como en la orientación de K2.
	const panel = orden.filter((f) => f.consultado !== undefined), fechas = panel.map((f) => f.consultado).filter(Boolean).sort();
	if (panel.length) h += '<div style="font-size:12px;color:var(--color-text-secondary);margin:0 0 8px 0">' + (fechas.length ? 'Información consultada el ' + String(fechas[0]).slice(0, 10).split('-').reverse().join('/') + '. ' : '') + (panel.some((f) => f.borrador) ? 'BORRADOR pendiente de revisión por la Cámara. ' : '') + (panel.some((f) => /^(inversion|proveedores)$/.test(f.ambito)) ? 'Es orientación general y no sustituye la asesoría legal.' : '') + '</div>';
	return '<div data-parte="documental">' + h + '</div>';
}
