// TASK-0048 · la frase principal sale del dictamen: qué confirman las fichas y qué no. Se inserta en «Format Cards» antes de renderGrouped.
var DICT = null;
try { DICT = $('Verificar').first().json.dictamen || null; } catch (e) { DICT = null; }
function plural(n, uno, varios) { return n === 1 ? uno : varios; }
function leadDictamen(lead) {
  if (!DICT || !DICT.empresas.length) return lead;
  var n = DICT.empresas.length, B = parseNode.busqueda || {}, h = lead;
  var esOperadoras = B.sector === 'OPERADORES' && /^(EMPRESAS? )?OPERADOR(A|AS|ES)?( PETROLERAS?)?$/.test(String(B.actividad || 'operadoras').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase());
  if (esOperadoras) {
    h = 'Encontr&eacute; <strong>' + (DICT.tope ? 'al menos ' : '') + n + ' ' + plural(n, 'afiliada registrada', 'afiliadas registradas') + '</strong> en el sector de operadoras.';
    if (DICT.etiquetas.length) h += (n > 1 ? ' De ellas, ' : ' ') + DICT.etiquetas.map(function (e) { return e.n + ' ' + plural(e.n, 'declara', 'declaran') + ' &laquo;' + txt(calm(e.nombre, 60)) + '&raquo;'; }).join(' y ') + '.';
  }
  // Lo que ya forma parte de lo buscado («tubería de PVC») lo dice la frase principal.
  var rs = DICT.requisitos.filter(function (r) { return !r.en_objeto; });
  if (!rs.length) return h;
  var completas = DICT.empresas.filter(function (x) { return x.coincidencia === 'completa'; }).length;
  var con = rs.filter(function (r) { return r.confirmadas > 0; }), nada = rs.filter(function (r) { return r.confirmadas === 0; });
  if (completas === n) h += ' ' + plural(n, 'Su perfil confirma', 'Todas confirman en su perfil') + ' lo que pediste: ' + txt(rs.map(function (r) { return decirReq(r, n); }).join('; ')) + '.';
  else if (con.length) h += ' ' + con.map(function (r) { return '<strong>' + r.confirmadas + ' de ' + n + '</strong> ' + txt(decirReq(r, r.confirmadas)); }).join('; ') + '. En las dem&aacute;s no lo encontr&eacute; en su perfil.';
  if (completas !== n && nada.length) h += ' Con la informaci&oacute;n de ' + plural(n, 'esta ficha', 'estas fichas') + ' todav&iacute;a no puedo confirmar ' + txt(decirCuales(nada, n)) + '.';
  var contra = DICT.descartadas.filter(function (x) { return x.motivo === 'contradicho'; }).length;
  if (contra) h += ' Dej&eacute; fuera ' + contra + ' que ' + plural(contra, 'indica', 'indican') + ' lo contrario.';
  if (rs.some(function (r) { return r.por_aclarar > 0; })) h += ' <strong>' + txt(ACLARAR_INTERNACIONAL.pregunta) + '</strong>';
  return h;
}
// En la tarjeta: qué condición consta y con qué dato, y cuál falta. Solo si distingue a unas de otras.
function lineaRequisitos(r) {
  if (!DICT || !r._ev || !r._ev.length) return '';
  var out = r._ev.map(function (e, i) {
    var q = DICT.requisitos[i]; if (!q || q.confirmadas === 0) return '';
    var nombre = q.campo === 'norma' || q.campo === 'material' ? q.valores[0] : q.dicho;
    return e.estado === 'confirmado' ? '&#10003; ' + txt(nombre) + (e.valor && q.modo !== 'exclusion' ? ': ' + txt(calm(e.valor, 90)) + (e.fecha ? ' (' + txt(e.fecha) + ')' : '') : '') : txt(nombre) + ': no lo encontr&eacute; en su perfil';
  }).filter(Boolean);
  return out.length ? '<div style="' + SMALL + ';margin-top:3px">' + out.join('<br>') + '</div>' : '';
}
