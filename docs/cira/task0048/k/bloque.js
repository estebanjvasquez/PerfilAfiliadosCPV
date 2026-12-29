// TASK-0048 · parte documental de la respuesta: cada frase con su cita, las fuentes con enlace y fecha, y lo que no consta.
function bloqueDocumental(d) {
	if (!d || !d.pidio) return '';
	const e = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), p = (s) => '<p style="margin:0 0 8px 0">' + s + '</p>';
	const orden = [], clave = (f) => f.url || f.titulo, num = (f) => { let i = orden.findIndex((x) => clave(x) === clave(f)); if (i < 0) i = orden.push(f) - 1; return i + 1; };
	let h = (d.afirmaciones || []).map((a) => p(e(a.texto) + ' <span style="font-size:11px;color:var(--color-text-secondary)">' + [...new Set(a.fuentes.map(num))].map((n) => '[' + n + ']').join('') + '</span>')).join('');
	if (d.gestiona) h = p(d.gestiona + ' directamente la Cámara Petrolera de Venezuela.') + h;
	const fecha = (s) => String(s).slice(0, 10).split('-').reverse().join('/');
	if (d.falta.length) h += p(d.fallo ? 'Ahora mismo no pude consultar los documentos de la Cámara; eso no significa que el dato no exista. Inténtalo de nuevo en un momento.' : 'No encuentro ' + e(d.falta.join('; ')) + ' en las fuentes de la Cámara que puedo consultar.');
	if (d.contacto) h += p('La Cámara puede confirmártelo: <a href="https://camarapetrolera.org/" target="_blank" rel="noopener">camarapetrolera.org</a> · perfilafiliados@camarapetrolera.org · +58 212 7941222');
	if (orden.length) h += '<div style="font-size:12px;color:var(--color-text-secondary);margin:0 0 8px 0">Fuentes: ' + orden.map((f, i) => '[' + (i + 1) + '] ' + (/^https:\/\//.test(f.url || '') ? '<a href="' + e(f.url) + '" target="_blank" rel="noopener">' + e(f.titulo) + '</a>' : e(f.titulo)) + (f.publicado ? ' (' + fecha(f.publicado) + ')' : '')).join(' · ') + '</div>';
	return '<div data-parte="documental">' + h + '</div>';
}
