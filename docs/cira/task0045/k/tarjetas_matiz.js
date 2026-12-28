// TASK-0047 · la cabecera dice con precisión qué prueba cada grupo: lo pedido, algo más general o solo la acción.
var MATIZ = null;
try { MATIZ = $('Verificar').first().json.matiz || null; } catch (e) { MATIZ = null; }
var ACCION_TXT = { fabrica: ['la fabricaci&oacute;n', 'fabricaci&oacute;n', 'est&aacute;n registradas como fabricantes o declaran fabricaci&oacute;n'], vende: ['la venta', 'venta', 'est&aacute;n registradas como suplidoras o fabricantes'], alquila: ['el alquiler', 'alquiler', 'tambi&eacute;n declaran alquiler'], repara: ['la reparaci&oacute;n o el mantenimiento', 'reparaci&oacute;n o mantenimiento', 'tambi&eacute;n declaran reparaci&oacute;n o mantenimiento'], transporta: ['el transporte', 'transporte', 'tambi&eacute;n declaran transporte'], instala: ['la instalaci&oacute;n', 'instalaci&oacute;n', 'tambi&eacute;n declaran instalaci&oacute;n'] };
function empresasN(n) { return '<strong>' + n + ' ' + pl(n, 'empresa', 'empresas') + '</strong>'; }
// Al pedir más empresas, la cabecera habla solo de las que faltaban por mostrar.
function leadMatiz(lead) {
  var h = leadBase(lead);
  return MATIZ && MATIZ.mas ? h.replace(/ninguna empresa declara/g, 'ninguna de las que faltaban declara') : h;
}
function leadBase(lead) {
  var m = MATIZ;
  if (!m) return lead;
  var nExp = m.expE + (m.capConExp || 0);
  var obj = '<strong>' + txt(m.objeto) + '</strong>';
  var a = m.relacion ? ACCION_TXT[m.relacion] : null;
  var gen = (m.generales || []).length ? ' (' + m.generales.map(function (g) { return '&laquo;' + txt(g) + '&raquo;'; }).join(', ') + ')' : '';
  var exp = nExp ? ' ' + pl(nExp, 'Una empresa lo menciona', nExp + ' empresas lo mencionan') + ' en trabajos realizados.' : '';
  if (m.capE) {
    var h;
    if (a && !m.capR) h = REVISE + ': ninguna empresa declara ' + a[0] + ' de ' + obj + '. ' + pl(m.capE, 'Una lo tiene', m.capE + ' lo tienen') + ' en su cat&aacute;logo, sin indicar ' + a[1] + ': conf&iacute;rmalo con ' + pl(m.capE, 'ella', 'ellas') + '.';
    else if (a && m.capR < m.capE) h = REVISE + ' y encontr&eacute; ' + empresasN(m.capE) + ' que ' + pl(m.capE, 'declara', 'declaran') + ' ' + obj + '. ' + pl(m.capR, 'La primera', 'Las ' + m.capR + ' primeras') + ' ' + (m.capR === 1 ? a[2].replace(/^est&aacute;n registradas/, 'est&aacute; registrada').replace('fabricantes o declaran', 'fabricante o declara').replace('suplidoras o fabricantes', 'suplidora o fabricante').replace('declaran', 'declara') : a[2]) + '; en las dem&aacute;s, conf&iacute;rmalo.';
    else h = REVISE + ' y encontr&eacute; ' + empresasN(m.capE) + ' que ' + pl(m.capE, 'ofrece', 'ofrecen') + ' productos o servicios relacionados con ' + obj + '.';
    if (m.capG) h += pl(m.capG, ' Despu&eacute;s va una', ' Despu&eacute;s van ' + m.capG) + ' con una oferta m&aacute;s general' + gen + '.';
    return h + exp;
  }
  if (m.capG) return REVISE + ': <strong>ninguna empresa declara ' + txt(m.objeto) + '</strong> en su cat&aacute;logo. ' + pl(m.capG, 'Una declara', m.capG + ' declaran') + ' algo m&aacute;s general' + gen + ': preg&uacute;ntales si trabajan lo que buscas.' + exp;
  if (m.capA) return REVISE + ': <strong>ninguna empresa declara ' + txt(m.objeto) + '</strong> en su cat&aacute;logo.' + exp + ' ' + pl(m.capA, 'Una declara', m.capA + ' declaran') + ' alquiler en general, sin decir de qu&eacute;.';
  return lead;
}
function nombreVista() {
  if (!MATIZ || MATIZ.capE && (!MATIZ.relacion || MATIZ.capR)) return VIEW_CAP;
  return MATIZ.capE ? 'Lo tienen en su cat&aacute;logo' : MATIZ.capG ? 'Oferta m&aacute;s general' : MATIZ.capA ? 'Alquiler en general' : VIEW_CAP;
}
function separador(cap, i) {
  var c = cap[i]._c, p = i ? cap[i - 1]._c : null;
  if (!MATIZ || !c || !p || c === p || p === 'r' && c === 'e' && !MATIZ.relacion) return '';
  var t = c === 'e' ? 'Tienen ' + txt(MATIZ.objeto) + ' en su cat&aacute;logo, sin indicar ' + ACCION_TXT[MATIZ.relacion][1] + ':' : c === 'g' ? 'Oferta m&aacute;s general, sin mencionar ' + txt(MATIZ.objeto) + ':' : 'Declaran alquiler, sin decir de qu&eacute;:';
  return '<div style="' + SMALL + ';margin:8px 0 0;font-weight:600">' + t + '</div>';
}
// En la pestaña de experiencias, los trabajos que no mencionan lo pedido van al final y se dice.
function separadorExp(exp, i) {
  if (!MATIZ || exp[i]._c !== 'g' || i && exp[i - 1]._c === 'g') return '';
  return '<div style="' + SMALL + ';margin:8px 0 0;font-weight:600">Otros trabajos relacionados, sin mencionar ' + txt(MATIZ.objeto) + ':</div>';
}
