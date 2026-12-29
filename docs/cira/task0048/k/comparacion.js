// TASK-0048 · respuesta de la comparación. Primero lo que se preguntó: si es un dato que ninguna ficha trae (precio, reputación…) se dice, y
// se sigue con lo que sí consta. La tabla solo sale si se pide comparar; una pregunta corta sobre lo ya comparado no la repite.
const CRITERIOS = [
	[/\b(COBR(?!E\b(?! (?:MENOS|MAS|BARATO|POCO)))|PRECIO|BARAT|CAR[AO]S?\b|ECONOMIC|CUEST|COSTO|COSTE|TARIFA|CHEAP|PRICE)/, 'No tengo los precios de estas empresas', 'Pídeles cotización con el mismo alcance y así podrás compararlas.'],
	[/\b(REPUTACI|CONFIAB|RECOMEND|FAMA|OPINION|VALORACI|QUE TAN BUEN[AO]S?|(?:ES|SON) BUEN[AO]S?\b|HOW GOOD|SERIAS?\b|RELIAB)/, 'No tengo datos de la reputación de estas empresas', 'Para decidir, pídeles referencias de trabajos parecidos al tuyo.'],
	[/\b(ATIEND|ATENCI|CALIDAD|QUALITY)/, 'No tengo información sobre la calidad del servicio o la atención de estas empresas', 'Para decidir, pídeles referencias de clientes.'],
	[/\b(DISPONIB|RAPID|PLAZO|ENTREGA)/, 'No tengo datos de disponibilidad ni de plazos de estas empresas', 'Pregúntales por la fecha en que podrían atenderte.'],
	[/\b(MEJOR|BEST|CONVIENE)/, 'No tengo valoraciones para decirte cuál es mejor', 'Para decidir, pídeles cotización y referencias.'],
];
/** Dato que ninguna ficha trae y se preguntó sobre UNA empresa abierta: se dice antes de mostrarla. */
function criterioFicha(mensaje) {
	const dicho = String(mensaje || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(); if (/\[ID \d+\]/.test(dicho)) return '';
	if (/[?]/.test(dicho) && /\b(SUBCONTRAT|(SON|ES|TIENEN?|EQUIPOS?|PERSONAL|FLOTA) PROPI[AO]S?)/.test(dicho)) return parrafo('Su perfil no indica si trabaja con equipos y personal propios o los subcontrata: pregúntaselo al contactarla.');
	const c = /[?]/.test(dicho) ? CRITERIOS.slice(0, 4).find(([re]) => re.test(dicho)) : null;
	return c ? parrafo(c[1].replace('estas empresas', 'esta empresa') + ': su perfil no trae ese dato. ' + c[2].replace('Pídeles', 'Pídele').replace('pídeles', 'pídele').replace(' con el mismo alcance y así podrás compararlas', '').replace('Pregúntales', 'Pregúntale').replace('podrían', 'podría')) : '';
}
/** Respuesta a una pregunta sobre las tarjetas: quién cumple y con qué dato. Lo que un perfil no dice no es un «no». */
function elegirHtml(cmp) {
	const { partes, requisitos, ingles } = cmp.eleccion, T = (es, en) => (ingles ? en : es), xs = cmp.empresas.filter((x) => !x.fallo), n = xs.length, negra = (x) => '<strong>' + esc(x.nombre) + '</strong>', lista = (ys) => ys.map(negra).join(', ').replace(/, ([^,]*)$/, T(' y ', ' and ') + '$1');
	const leve = (s) => (String(s) === String(s).toUpperCase() ? String(s)[0] + String(s).slice(1).toLowerCase() : String(s));
	const titulo = (s) => String(s).toLowerCase().replace(/(^|[\s(])([a-záéíóúñ])/g, (_, a, l) => a + l.toUpperCase()).replace(/ (De|Del|La|Los|Las|El) /g, (t) => t.toLowerCase());
	const dato = (x, r) => (r.fuente === 'sede' ? T('tiene su sede en ', 'is based in ') + esc(titulo(r.valor)) : r.fuente === 'trabajo' ? T('lo menciona en un trabajo: ', 'mentions it in past work: ') + '«' + esc(leve(r.valor)) + '»' : T('declara ', 'lists ') + '«' + esc(leve(r.valor)) + '»');
	const h = [], buenas = new Set();
	if (cmp.eleccion.reciente) {
		const con = xs.filter((x) => (x.fechas || []).length).map((x) => ({ x, f: x.fechas[0] })).sort((a, b) => b.f.fecha - a.f.fecha), sin = xs.filter((x) => !(x.fechas || []).length), de = (y) => negra(y.x) + T(', de ', ', from ') + esc(y.f.fecha) + ': «' + esc(leve(y.f.texto)) + '»';
		if (con.length) { buenas.add(con[0].x); h.push(T('El trabajo más reciente que consta es el de ', 'The most recent work on record is by ') + de(con[0]) + '.' + (con.length > 1 ? T(' Después: ', ' Then: ') + con.slice(1, 4).map(de).join('; ') + '.' : '')); if (sin.length) h.push(T('En el perfil de ' + lista(sin) + ' no encontré trabajos con fecha.', 'I found no dated work in the profile of ' + lista(sin) + '.')); }
		else h.push(T('Ninguno de sus perfiles trae trabajos con fecha.', 'None of their profiles lists dated work.'));
	}
	partes.forEach((p, i) => {
		const si = xs.filter((x) => x.partes[i]), faltan = n - si.length; si.forEach((x) => buenas.add(x));
		if (si.length) { h.push(si.map((x) => negra(x) + ' ' + dato(x, x.partes[i])).join('; ') + '.' + (partes.length === 1 && faltan && si[0].partes[i].fuente !== 'sede' ? T(faltan === 1 ? ' En el perfil de la otra no lo encontré.' : ' En los perfiles de las otras ' + faltan + ' no lo encontré.', ' I did not find it in the other ' + (faltan === 1 ? 'profile.' : faltan + ' profiles.')) : '')); return; }
		if (p.lugar && !p.pruebas.length && !p.obra) h.push(T('Ninguna de las ' + n + ' tiene su sede ahí. Sus sedes: ', 'None of the ' + n + ' is based there. Their locations: ') + xs.map((x) => negra(x) + ', ' + esc(x.sede && titulo(x.sede) || T('no la indica', 'not listed'))).join('; ') + '.');
		else h.push(T(n === 1 ? 'No lo encontré en su perfil.' : 'No lo encontré en ninguno de los ' + n + ' perfiles.', 'I did not find it in ' + (n === 1 ? 'its profile.' : 'any of the ' + n + ' profiles.')) + (cmp.actividad && xs.some((x) => x.declara.length) ? T(' Lo que declaran: ', ' What they list: ') + xs.filter((x) => x.declara.length).map((x) => negra(x) + ' «' + esc(leve(x.declara[0])) + '»').join('; ') + '.' : ''));
	});
	if (cmp.eleccion.donde) for (const x of buenas) if (x.sede) h.push(negra(x) + T(' tiene su sede en ', ' is based in ') + esc(titulo(x.sede)) + '.');
	// «¿Qué otra cosa vende?»: su catálogo, aparte de lo que ya se buscaba.
	if (cmp.eleccion.catalogo) for (const x of buenas) { const mas = (x.catalogo || []).filter((s) => !x.declara.includes(s)).slice(0, 8); h.push(mas.length ? T('Además de lo que buscabas, ' + negra(x) + ' declara: ', 'Besides what you asked for, ' + negra(x) + ' lists: ') + mas.map((s) => '«' + esc(leve(s)) + '»').join(', ') + '.' : T('En su perfil no declara nada más.', 'Its profile lists nothing else.')); }
	requisitos.forEach((r, i) => {
		const de = (e) => xs.filter((x) => x.preguntas[i].estado === e), si = de('confirmado'), no = de('contradicho'), callan = xs.filter((x) => !si.includes(x) && !no.includes(x)); si.forEach((x) => buenas.add(x));
		const prueba = (x) => negra(x) + ': «' + esc(leve(x.preguntas[i].valor)) + '»' + (x.preguntas[i].fecha ? ' (' + esc(x.preguntas[i].fecha) + ')' : '');
		const que = r.campo === 'operacion_actual' ? T('si ' + (callan.length === 1 ? 'opera' : 'operan') + ' actualmente', 'whether ' + (callan.length === 1 ? 'it is' : 'they are') + ' currently operating') : '«' + esc(r.dicho) + '»';
		if (si.length) h.push(T('Consta en ', 'Confirmed by the profile of ') + si.map(prueba).join('; ') + '.');
		if (no.length) h.push(T('Indica lo contrario ', 'Says otherwise: ') + no.map(prueba).join('; ') + '.');
		if (callan.length) h.push(T('No puedo confirmar ' + que + ' en el perfil de ' + lista(callan) + ': pregúntaselo a la empresa.', 'I cannot confirm ' + que + ' in the profile of ' + lista(callan) + ': ask them directly.'));
	});
	const ver = buenas.size ? [...buenas] : xs;
	return h.map(parrafo).join('') + '<div>' + ver.slice(0, 5).map((x) => pildora(T('Contacto de ', 'Contact ') + String(x.nombre).trim(), 'dame información sobre la empresa ' + String(x.nombre).replace(/\s+/g, ' ').trim() + ' [ID ' + x.id + ']')).join('') + '</div>';
}
function compararHtml(cmp, est) {
	if (cmp.eleccion) return elegirHtml(cmp);
	const e = esc, td = (s, cab) => `<t${cab ? 'h' : 'd'} style="text-align:left;vertical-align:top;padding:6px 8px;border-bottom:0.5px solid #ddd;font-size:13px">${s}</t${cab ? 'h' : 'd'}>`;
	const dicho = String(pre.chatInput || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), criterio = CRITERIOS.find(([re]) => re.test(dicho));
	const leve = (s) => (String(s) === String(s).toUpperCase() ? String(s)[0] + String(s).slice(1).toLowerCase().replace(/\b(iso|api|asme|astm|pvc|pead|nace) ?(?=\d|\b)/g, (x) => x.toUpperCase()) : String(s));
	const REQ = (r) => ({ titularidad: 'Titularidad', alcance_internacional: 'Alcance internacional', operacion_actual: 'Operación actual', cobertura: 'Cobertura nacional', capacidad: 'Capacidad', clientela: 'Trabajos para ' + r.valores[0] }[r.campo] || (r.campo === 'norma' || r.campo === 'material' ? r.valores.join(' o ') : r.dicho || r.valores[0]));
	const celda = (x) => (!x ? '—' : x.estado === 'confirmado' ? '✓ ' + e(x.valor) + (x.fecha ? ' (' + e(x.fecha) + ')' : '') : x.estado === 'contradicho' ? '✗ ' + e(x.valor) : x.estado === 'pendiente_aclaracion' ? 'Falta precisar qué significa' : 'No lo encontré en su perfil');
	const xs = cmp.empresas, ok = xs.filter((x) => !x.fallo), n = cmp.requisitos.length, fila = (t, f) => '<tr>' + td(e(t), 1) + xs.map((x) => td(x.fallo ? 'No pude leer su ficha' : f(x))).join('') + '</tr>';
	const tabla = !criterio || /\b(COMPAR|DIFERENC|VERSUS|VS)/.test(dicho);
	// Lo que las distingue, dicho en una línea: qué declara cada una sobre lo buscado.
	const linea = ok.length > 1 && ok.length === xs.length && cmp.actividad && ok.every((x) => x.declara.length) && new Set(ok.map((x) => x.declara[0])).size > 1 ? ok.map((x) => '<strong>' + e(x.nombre) + '</strong> declara «' + e(leve(x.declara[0])) + '»').join('; ') + '.' : '';
	let h = criterio ? parrafo(criterio[1] + ': sus perfiles no traen ese dato.' + (linea ? ' Lo que sí consta: ' + linea : tabla ? ' Esto es lo que sí consta:' : '')) : parrafo(linea || 'Esto es lo que declaran sus perfiles' + (cmp.actividad ? ' sobre <strong>' + e(cmp.actividad) + '</strong>' : '') + ':');
	if (tabla) {
		h += '<div style="overflow-x:auto;margin:0 0 8px 0"><table style="border-collapse:collapse;width:100%"><tr>' + td('', 1) + xs.map((x) => td(e(x.nombre), 1)).join('') + '</tr>';
		h += fila('Sede', (x) => e(x.sede || 'No la indica')) + fila('Sector', (x) => e(x.sectores || 'No lo indica'));
		if (cmp.actividad) h += fila('Lo que declara', (x) => (x.declara.length ? x.declara.map(e).join('<br>') : 'Nada específico en su catálogo'));
		if (xs.some((x) => (x.otros || []).length)) h += fila('También declara', (x) => ((x.otros || []).length ? x.otros.map((s) => e(leve(s))).join('<br>') : '—'));
		if (xs.some((x) => x.trabajo)) h += fila('Un trabajo suyo', (x) => (x.trabajo ? e(leve(x.trabajo.texto)) + (x.trabajo.fecha ? ' (' + e(x.trabajo.fecha) + ')' : '') : 'No encontré ninguno en su perfil'));
		cmp.requisitos.forEach((r, i) => { h += fila(REQ(r), (x) => celda(x.evidencias[i])); });
		h += '</table></div>';
	}
	if (tabla && n && ok.length) { const p = ok.map((x) => [x, x.evidencias.filter((v) => v.estado === 'confirmado').length]), max = Math.max(...p.map((y) => y[1])), top = p.filter((y) => y[1] === max); h += parrafo(max === 0 ? 'Ninguna confirma en su perfil las condiciones que pediste.' : top.length === ok.length ? `Todas confirman ${max} de ${n} ${n === 1 ? 'condición' : 'condiciones'}.` : `${top.map((y) => '<strong>' + e(y[0].nombre) + '</strong>').join(' y ')} ${top.length === 1 ? 'confirma' : 'confirman'} más condiciones: ${max} de ${n}.`); }
	// Siguiente paso: abrir la ficha, donde está el contacto. Es el mismo mensaje que envía la tarjeta.
	h += parrafo(criterio ? criterio[2] : 'El directorio no registra precios ni disponibilidad; pregúntaselo a cada una.');
	return h + '<div>' + ok.map((x) => pildora('Contacto de ' + String(x.nombre).trim(), 'dame información sobre la empresa ' + String(x.nombre).replace(/\s+/g, ' ').trim() + ' [ID ' + x.id + ']')).join('') + '</div>';
}
