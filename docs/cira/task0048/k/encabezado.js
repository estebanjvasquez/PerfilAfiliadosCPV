// TASK-0048 · la frase principal sale del dictamen: qué confirman las fichas y qué no. Se inserta en «Format Cards» antes de renderGrouped.
var DICT = null;
try { DICT = $('Verificar').first().json.dictamen || null; } catch (e) { DICT = null; }
function plural(n, uno, varios) { return n === 1 ? uno : varios; }
function fuerte(s) { return '<strong>' + s + '</strong>'; }
// Lo que pidió hacer con el objeto: [declara…, no lo indica]
// «declara» incluye estar registrada en ese sector: se dice así, sin atribuirle más.
var HACE = { fabrica: ['est&aacute; registrada como fabricante o declara fabricaci&oacute;n', 'est&aacute;n registradas como fabricantes o declaran fabricaci&oacute;n', 'fabricaci&oacute;n', 'manufacturing'], vende: ['est&aacute; registrada como suplidora o fabricante, o declara venta', 'est&aacute;n registradas como suplidoras o fabricantes, o declaran venta', 'venta', 'sales or supply'], alquila: ['declara alquiler', 'declaran alquiler', 'alquiler', 'rental'], repara: ['declara reparaci&oacute;n o mantenimiento', 'declaran reparaci&oacute;n o mantenimiento', 'reparaci&oacute;n o mantenimiento', 'repair or maintenance'], transporta: ['declara transporte', 'declaran transporte', 'transporte', 'transport'], instala: ['declara instalaci&oacute;n', 'declaran instalaci&oacute;n', 'instalaci&oacute;n', 'installation'] };
// Cuántas hay y qué prueba cada grupo, en una o dos frases. Las cifras son las mismas del dictamen por condición exacta (MATIZ).
function leadCorto() {
  var m = MATIZ, tema = m && m.objeto ? fuerte(txt(m.objeto)) : parseNode.busqueda && parseNode.busqueda.actividad ? fuerte(txt(parseNode.busqueda.actividad)) : TEMA, n, h, e;
  var gen = m && (m.generales || []).length ? ' (' + m.generales.map(function (g) { return '&laquo;' + txt(calm(g, 60)) + '&raquo;'; }).join(', ') + ')' : '';
  // «Tubería de PVC»: la de acero no es una oferta más general, es otra que no indica PVC.
  var mat = DICT.requisitos.find(function (r) { return r.campo === 'material' && r.modo !== 'exclusion'; });
  if (!m) {
    var cap = rows.filter(function (r) { return r.grupo !== 'experiencia'; }).length, exp = rows.length - cap, mas = parseNode.cambio === 'mas';
    if (!cap) return EN ? 'I found ' + fuerte(exp + plural(exp, ' company', ' companies')) + ' with related work for ' + tema + '.' : 'Para ' + tema + ' encontr&eacute; ' + fuerte(exp + plural(exp, ' empresa', ' empresas') + (mas ? ' m&aacute;s' : '')) + ' con trabajos relacionados.';
    return EN ? 'I found ' + fuerte(cap + plural(cap, ' company', ' companies')) + ' for ' + tema + (exp ? ', plus ' + exp + ' with related work' : '') + '.' : 'Para ' + tema + ' encontr&eacute; ' + fuerte(cap + plural(cap, ' empresa', ' empresas') + (mas ? ' m&aacute;s' : '')) + (exp ? ' y ' + exp + ' m&aacute;s con trabajos relacionados' : '') + '.';
  }
  n = m.capE; e = m.expE || 0;
  var a = m.relacion ? HACE[m.relacion] : null, ambas = m.capConExp || 0, masM = m.mas ? ' m&aacute;s' : '';
  if (EN) {
    if (n) h = 'I found ' + fuerte(n + plural(n, ' company', ' companies')) + ' for ' + tema + (!a || m.capR === n ? (a ? plural(n, ' that lists ', ' that list ') + a[3] : '') : m.capR ? ': ' + m.capR + plural(m.capR, ' lists ', ' list ') + a[3] + '; the ' + plural(n - m.capR, 'other does', 'others do') + ' not say' : ', but ' + plural(n, 'it does', 'none of them') + (n === 1 ? ' not mention ' : ' mentions ') + a[3]) + '.' + (m.capG ? ' ' + m.capG + ' more ' + plural(m.capG, 'has', 'have') + ' a broader offer' + gen + '.' : '');
    else if (m.capG) h = 'No member company lists ' + tema + '. ' + m.capG + plural(m.capG, ' has', ' have') + ' a broader offer' + gen + ': ask them directly.';
    else if (m.capA) h = 'No member company lists ' + tema + '. ' + m.capA + plural(m.capA, ' lists', ' list') + ' rental in general.';
    else return 'I found ' + fuerte(e + plural(e, ' company', ' companies')) + ' with work on ' + tema + '.';
    return h + (e ? ' ' + e + ' more ' + plural(e, 'mentions', 'mention') + ' it in past work.' : '');
  }
  if (n) {
    h = 'Para ' + tema + ' encontr&eacute; ' + fuerte(n + plural(n, ' empresa', ' empresas') + masM);
    if (!a) h += '.';
    else if (m.capR === n) h += ' que ' + plural(n, a[0], a[1]) + '.';
    else if (m.capR) h += ': ' + m.capR + ' ' + plural(m.capR, a[0], a[1]) + ' y ' + plural(n - m.capR, 'la otra', 'las otras ' + (n - m.capR)) + ' no lo ' + plural(n - m.capR, 'indica', 'indican') + '.';
    else h += ', pero ' + plural(n, 'no indica ', 'ninguna indica ') + a[2] + ': preg&uacute;ntaselo.';
    if (m.capG) h += ' ' + (mat ? plural(m.capG, 'Otra ofrece', 'Otras ' + m.capG + ' ofrecen') + ' algo parecido sin indicar ' + txt(mat.valores.join(' o ')) : plural(m.capG, 'Otra tiene', 'Otras ' + m.capG + ' tienen') + ' una oferta m&aacute;s general') + gen + '.';
  } else if (m.capG) h = 'Ninguna afiliada' + masM + ' declara ' + tema + '. ' + plural(m.capG, 'Una tiene', m.capG + ' tienen') + ' una oferta m&aacute;s general' + gen + ': preg&uacute;ntales si lo trabajan.';
  else if (m.capA) h = 'Ninguna afiliada' + masM + ' declara ' + tema + '. ' + plural(m.capA, 'Una declara', m.capA + ' declaran') + ' alquiler en general, sin decir de qu&eacute;.';
  else return 'Para ' + tema + ' encontr&eacute; ' + fuerte(e + plural(e, ' empresa', ' empresas') + masM) + ' con trabajos realizados' + '.';
  if (e) h += ' ' + plural(e, 'Otra lo menciona', 'Otras ' + e + ' lo mencionan') + ' en trabajos realizados.';
  else if (ambas) h += ' ' + (ambas === n + m.capG && ambas > 1 ? 'Todas tienen adem&aacute;s' : ambas === 1 && n + m.capG === 1 ? 'Tambi&eacute;n tiene' : ambas === 1 ? 'Una tiene adem&aacute;s' : ambas + ' tienen adem&aacute;s') + ' trabajos relacionados.';
  return h;
}
// «En Zulia» sin precisar busca sede o trabajos: se dice cuántas de cada una en vez de preguntar antes.
function repartoLugar(h) {
  var B = parseNode.busqueda || {}, ls = (B.lugares || []).filter(function (l) { return l.relacion === 'sin_precisar'; }), n = rows.length;
  if (LUGAR || ls.length !== 1 || (B.lugares || []).length !== 1 || !n) return '';
  var P = function (s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/^(EL )?ESTADO /, '').trim(); }, l = P(ls[0].texto);
  var sede = rows.filter(function (r) { return P(r.state_name) === l || P(r.city_name) === l; }).length, donde = txt(ls[0].texto);
  // Una errata o una abreviatura del lugar no permite saber quién tiene allí su sede.
  if (!sede && !rows.some(function (r) { return JSON.stringify(r.experiencias_relacionadas || []).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().indexOf(l) >= 0; })) return '';
  // Si la frase principal contó menos empresas que la lista, el reparto dice de cuántas habla.
  var dichas = Number((String(h || '').match(/<strong>(\d+)/) || [])[1] || 0);
  if (!EN && sede && sede < n && dichas !== n) return ' De las ' + n + ' empresas de la lista, ' + sede + plural(sede, ' tiene', ' tienen') + ' su sede en ' + donde + ' y ' + (n - sede) + plural(n - sede, ' aparece', ' aparecen') + ' por trabajos all&iacute;.';
  if (EN) return sede === n ? '' : ' ' + (sede ? sede + plural(sede, ' is', ' are') + ' based in ' + donde + '; the rest have' : 'They have') + ' work recorded there.';
  return sede === n ? ' ' + plural(n, 'Tiene', 'Todas tienen') + ' su sede en ' + donde + '.' : sede ? ' ' + sede + plural(sede, ' tiene', ' tienen') + ' su sede en ' + donde + ' y ' + plural(n - sede, 'la otra aparece', 'las otras ' + (n - sede) + ' aparecen') + ' por trabajos all&iacute;.' : ' ' + plural(n, 'Tiene', 'Tienen') + ' trabajos en ' + donde + ', no su sede.';
}
function leadDictamen(lead) {
  if (!DICT || !DICT.empresas.length) return lead;
  var n = DICT.empresas.length, B = parseNode.busqueda || {}, h = lead;
  var esOperadoras = B.sector === 'OPERADORES' && /^(EMPRESAS? )?OPERADOR(A|AS|ES)?( PETROLERAS?)?$/.test(String(B.actividad || 'operadoras').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase());
  if (esOperadoras) {
    var tope = DICT.tope ? (EN ? 'at least ' : 'al menos ') : '';
    h = EN ? 'I found ' + fuerte(tope + n + plural(n, ' member company', ' member companies')) + ' in the operators sector.' : 'Encontr&eacute; <strong>' + tope + n + ' ' + plural(n, 'afiliada registrada', 'afiliadas registradas') + '</strong> en el sector de operadoras.';
    if (DICT.etiquetas.length && n > 1) h += (EN ? ' ' : n > 1 ? ' De ellas, ' : ' ') + DICT.etiquetas.map(function (e) { return e.n + ' ' + (EN ? plural(e.n, 'lists', 'list') : plural(e.n, 'declara', 'declaran')) + ' &laquo;' + txt(calm(e.nombre, 60)) + '&raquo;'; }).join(EN ? ' and ' : ' y ') + '.';
  } else if (h && parseNode.params && parseNode.params.query && !(LUGAR && LUGAR.rol)) h = leadCorto();
  if (h) h += repartoLugar(h);
  // La zona que atiende no consta en ninguna ficha: se dice al mostrar lo más cercano, en vez de detenerse a preguntar.
  var zona = parseNode.intent && parseNode.intent._zona;
  if (zona) h += EN ? ' Profiles do not say which areas they serve, so ask about ' + txt(zona) + '.' : ' Las fichas no dicen qué zonas atiende cada una: confirma con ellas si llegan a ' + txt(zona) + '.';
  // «¿Dónde queda la que las repara?»: la sede no sale en la tarjeta.
  if (/\b(d[oó]nde|where)\b/i.test(String($('Pre').first().json.chatInput || ''))) { var hacen = rows.filter(function (r) { return r._c === 'r'; }), suyas = (hacen.length ? hacen : rows).filter(function (r) { return r.city_name || r.state_name; }).slice(0, 3); if (suyas.length) h += ' ' + suyas.map(function (r) { return '<strong>' + txt(r.name) + '</strong> ' + (EN ? 'is based in ' : 'tiene su sede en ') + txt([r.city_name, r.state_name].filter(Boolean).join(', ').toLowerCase().replace(/(^|\s)([a-záéíóúñ])/g, function (m, a, l) { return a + l.toUpperCase(); })); }).join('; ') + '.'; }
  // Lo que ya forma parte de lo buscado («tubería de PVC») lo dice la frase principal.
  var rs = DICT.requisitos.filter(function (r) { return !r.en_objeto && !r.callado; }), juicio = DICT.requisitos.filter(function (r) { return r.campo === 'valoracion'; });
  var completas = DICT.empresas.filter(function (x) { return x.coincidencia === 'completa'; }).length;
  var con = rs.filter(function (r) { return r.confirmadas > 0; }), nada = rs.filter(function (r) { return r.confirmadas === 0; });
  if (rs.length && completas === n) h += (EN ? ' ' + plural(n, 'Its profile confirms', 'All their profiles confirm') + ' what you asked for: ' : ' ' + plural(n, 'Su perfil confirma', 'Todas confirman en su perfil') + ' lo que pediste: ') + txt(rs.map(function (r) { return decirReq(r, n); }).join('; ')) + '.';
  else if (con.length) {
    var faltan = n - Math.min.apply(null, con.map(function (r) { return r.confirmadas; }));
    h += ' ' + (n === 1 ? (EN ? 'Its profile confirms this: ' : 'Su perfil confirma: ') + txt(con.map(function (r) { return decirReq(r, 1); }).join('; ')) : con.map(function (r) { return '<strong>' + r.confirmadas + (EN ? ' of ' : ' de ') + n + '</strong> ' + txt(decirReq(r, r.confirmadas)); }).join('; ')) + '.' + (!faltan ? '' : EN ? ' The ' + plural(faltan, 'other does', 'others do') + ' not say.' : plural(faltan, ' La otra no lo indica.', ' Las dem&aacute;s no lo indican.'));
  }
  var cli = rs.filter(function (r) { return r.tipo && r.confirmadas > 0 && r.exactas < r.confirmadas; })[0];
  if (cli) { var ct = EN ? (cli.tipo === 'privada' ? 'private' : 'state-owned') + ' operator' : 'operadora ' + (cli.tipo === 'privada' ? 'privada' : 'p&uacute;blica'); h += cli.exactas ? (EN ? ' ' + cli.exactas + ' ' + plural(cli.exactas, 'names', 'name') + ' a ' + ct + ' and ' + plural(cli.exactas, 'goes', 'go') + ' first.' : ' ' + cli.exactas + ' ' + plural(cli.exactas, 'nombra', 'nombran') + ' a una ' + ct + ' y ' + plural(cli.exactas, 'va', 'van') + ' primero.') : (EN ? ' None says whether it was a ' + ct + '.' : ' ' + plural(n, 'No precisa', 'Ninguna precisa') + ' si se trata de una ' + ct + '.'); }
  var aclara = rs.some(function (r) { return r.por_aclarar > 0; });
  if (completas !== n && nada.length) h += (EN ? ' From their profiles I cannot confirm ' : ' Por ' + plural(n, 'su ficha', 'sus fichas') + ' no puedo confirmar ') + txt(decirCuales(nada, n)) + (aclara ? '.' : EN ? ': ask them directly.' : ': preg&uacute;ntaselo al contactar' + plural(n, 'la', 'las') + '.');
  if (juicio.length) h += (EN ? ' Profiles do not include ' + juicio.map(function (r) { return r.valores[0] === 'precio' ? 'prices' : 'ratings'; }).join(' or ') + ', so this is not a ranking.' : ' Las fichas no traen ' + juicio.map(function (r) { return r.valores[0] === 'precio' ? 'precios' : 'valoraciones'; }).join(' ni ') + ': ' + (juicio.some(function (r) { return r.valores[0] === 'precio'; }) ? 'pide cotizaci&oacute;n a varias para comparar.' : 'el orden no indica cu&aacute;l es mejor. P&iacute;deles referencias de trabajos.'));
  var contra = motivoFuera(DICT);
  if (contra) h += ' ' + txt(contra);
  if (aclara) h += ' <strong>' + txt(ACLARAR_INTERNACIONAL.pregunta) + '</strong>';
  return h;
}
// En la tarjeta: qué condición consta y con qué dato, y cuál falta. Solo si distingue a unas de otras.
function lineaRequisitos(r) {
  if (!DICT || !r._ev || !r._ev.length) return '';
  var out = r._ev.map(function (e, i) {
    var q = DICT.requisitos[i]; if (!q || q.callado || q.confirmadas === 0) return '';
    var nombre = q.campo === 'norma' || q.campo === 'material' ? q.valores.join(' o ') : q.campo === 'clientela' ? 'trabajos para ' + q.valores[0] : q.dicho;
    return e.estado === 'confirmado' ? '&#10003; ' + txt(nombre) + (e.valor && q.modo !== 'exclusion' ? ': ' + calm(e.valor, 90) + (e.fecha ? ' (' + txt(e.fecha) + ')' : '') : '') : txt(nombre) + ': no lo encontr&eacute; en su perfil';
  }).filter(Boolean);
  return out.length ? '<div style="' + SMALL + ';margin-top:3px">' + out.join('<br>') + '</div>' : '';
}
