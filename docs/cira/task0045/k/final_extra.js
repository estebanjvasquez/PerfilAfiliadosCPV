// TASK-0045 · K · texto con formato mínimo (párrafos, viñetas y negrita) y presentación de la orientación.
const NARANJA = '#faa819';
const escAttr = (s) => esc(s).replace(/"/g, '&quot;');
const formato = (s) => {
	const fuerte = (x) => esc(x).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
	let html = '', lista = [];
	const cierra = () => { if (lista.length) html += '<ul style="margin:0 0 8px 0;padding-left:18px">' + lista.join('') + '</ul>'; lista = []; };
	for (const l of String(s).split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
		const v = l.match(/^[-•*]\s+(.*)$/);
		if (v) lista.push('<li style="margin:0 0 4px 0">' + fuerte(v[1]) + '</li>'); else { cierra(); html += parrafo(fuerte(l)); }
	}
	cierra();
	return html;
};
const pildora = (texto, envia) => '<button type="button" onclick="' + escAttr('sendPrompt(' + JSON.stringify(envia) + ')') + '" style="border:0.5px solid ' + NARANJA + ';background:#fff;color:#1a1a2e;border-radius:16px;padding:5px 12px;font-size:13px;cursor:pointer;margin:0 6px 6px 0;text-align:left">' + esc(texto) + '</button>';
const titulo = (s) => '<div style="font-weight:600;margin:8px 0 6px 0">' + esc(s) + '</div>';
const citas = () => (c.fuentes || []).length || c.aviso ? '<div style="font-size:12px;color:var(--color-text-secondary)">' + ((c.fuentes || []).length ? 'Fuentes: ' + c.fuentes.map((f) => '<a href="' + escAttr(f.url) + '" target="_blank" rel="noopener" title="' + escAttr(f.nombre) + '">' + esc(f.corto) + '</a>').join(' · ') + '. ' : '') + esc(c.aviso || '') + '</div>' : '';
function orientar() {
	let h = formato(c.mensaje);
	const donde = (c.lugares || []).length ? ' en ' + c.lugares.join(', ') : '';
	const con = ((v && v.grupos) || []).filter((g) => g.filas.length);
	for (const g of con) h += titulo(g.etiqueta + (g.operadoras || (c.lugares || []).some((l) => g.etiqueta.includes(l)) ? '' : donde)) + '<div>' + g.filas.map((x) => pildora(x.name + (x.city ? ' · ' + x.city : ''), 'dame información sobre la empresa ' + x.name + ' [ID ' + x.id + ']')).join('') + '</div>';
	const vacios = ((v && v.grupos) || []).filter((g) => !g.filas.length);
	const sin = vacios.filter((g) => !g.fallo).map((g) => g.etiqueta);
	const sinConsultar = vacios.filter((g) => g.fallo).map((g) => g.etiqueta);
	if (v && v.fallo) h += parrafo('Ahora mismo no pude consultar el directorio para mostrarte empresas. Inténtalo de nuevo en un momento.');
	else if (sinConsultar.length) h += parrafo('No pude consultar ahora mismo: ' + esc(sinConsultar.join(', ')) + '. Eso no significa que no haya empresas; inténtalo de nuevo en un momento.');
	if (!(v && v.fallo) && sin.length) h += parrafo('No encontré afiliadas' + esc(donde) + ' en: ' + esc(sin.join(', ')) + '.');
	if (donde && con.some((g) => g.operadoras)) h += '<p style="margin:4px 0 8px 0;font-size:12px;color:var(--color-text-secondary)">Las operadoras aparecen con la ciudad de su sede, sin filtrar por lugar.</p>';
	if (c.rol === 'proveedor' && con.length) h += '<p style="margin:4px 0 8px 0;font-size:12px;color:var(--color-text-secondary)">Son empresas que por su actividad podrían necesitar lo que ofreces; confírmalo con ellas. Si lo que quieres es ver quién ofrece lo mismo, dímelo.</p>';
	if (c.pregunta) h += parrafo('<strong>' + esc(c.pregunta) + '</strong>');
	if ((c.sugerencias || []).length) h += '<div>' + c.sugerencias.map((s) => pildora(s, s)).join('') + '</div>';
	if (c.rol === 'inversionista') {
		if (c.contacto || /C[aá]mara/.test(c.mensaje || '')) h += parrafo('<strong>Cámara Petrolera de Venezuela:</strong> <a href="https://camarapetrolera.org/" target="_blank" rel="noopener">camarapetrolera.org</a> · perfilafiliados@camarapetrolera.org · +58 212 7941222');
		h += citas();
	}
	return h;
}
