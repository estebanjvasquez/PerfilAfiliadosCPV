function compararHtml(cmp, est) {
	const e = esc, td = (s, cab) => `<t${cab ? 'h' : 'd'} style="text-align:left;vertical-align:top;padding:6px 8px;border-bottom:0.5px solid #ddd;font-size:13px">${s}</t${cab ? 'h' : 'd'}>`;
	const REQ = (r) => ({ titularidad: 'Titularidad', alcance_internacional: 'Alcance internacional', operacion_actual: 'Operación actual', cobertura: 'Cobertura nacional', capacidad: 'Capacidad' }[r.campo] || r.dicho || r.valores[0]);
	const celda = (x) => (!x ? '—' : x.estado === 'confirmado' ? '✓ ' + e(x.valor) + (x.fecha ? ' (' + e(x.fecha) + ')' : '') : x.estado === 'contradicho' ? '✗ ' + e(x.valor) : x.estado === 'pendiente_aclaracion' ? 'Falta precisar qué significa' : 'No lo encontré en su perfil');
	const xs = cmp.empresas, fila = (t, f) => '<tr>' + td(e(t), 1) + xs.map((x) => td(x.fallo ? 'No pude leer su ficha' : f(x))).join('') + '</tr>';
	let h = parrafo('Comparo solo lo que declaran sus perfiles' + (cmp.actividad ? ' sobre <strong>' + e(cmp.actividad) + '</strong>' : '') + ':') + '<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%"><tr>' + td('', 1) + xs.map((x) => td(e(x.nombre), 1)).join('') + '</tr>';
	h += fila('Sede', (x) => e(x.sede || 'No la indica')) + fila('Sector', (x) => e(x.sectores || 'No lo indica'));
	if (cmp.actividad) h += fila('Lo que declara', (x) => (x.declara.length ? x.declara.map(e).join('<br>') : 'Nada específico en su catálogo'));
	cmp.requisitos.forEach((r, i) => { h += fila(REQ(r), (x) => celda(x.evidencias[i])); });
	h += '</table></div>';
	const ok = xs.filter((x) => !x.fallo), n = cmp.requisitos.length;
	if (n && ok.length) { const p = ok.map((x) => [x, x.evidencias.filter((v) => v.estado === 'confirmado').length]), max = Math.max(...p.map((y) => y[1])), top = p.filter((y) => y[1] === max); h += parrafo(max === 0 ? 'Ninguna confirma en su perfil las condiciones que pediste.' : top.length === ok.length ? `Todas confirman ${max} de ${n} ${n === 1 ? 'condición' : 'condiciones'}.` : `${top.map((y) => '<strong>' + e(y[0].nombre) + '</strong>').join(' y ')} ${top.length === 1 ? 'confirma' : 'confirman'} más condiciones: ${max} de ${n}.`); }
	return h + parrafo('El directorio no registra precios ni disponibilidad: consúltalos con cada empresa.');
}
