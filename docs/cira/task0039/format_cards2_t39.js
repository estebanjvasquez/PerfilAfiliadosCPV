// TASK-0013 paso 4 (2026-11-09): declarado primero, coincidencias adicionales marcadas.
// TASK-0029 (2026-11-16): con grupos del Worker, dos secciones (capacidades / experiencias) y selector.
// TASK-0030 (2026-11-16, UAT 6919847012): dos vistas excluyentes (capacidades / experiencias).
// TASK-0039 (2026-12-18): voz más cálida y conversacional (ver renderGrouped); los datos y el orden no cambian.
const rows      = $json.rows || [];
const parseNode = $('Parse Intent JSON3').first().json;
const summary   = parseNode.humanSummary || 'Búsqueda de empresas';
const intent    = (parseNode.queryIntent || 'MIXED').toUpperCase();
const count     = rows.length;

const GOLD   = '#faa819';
const GOLDSM = '#faa81920';
const DARK   = 'var(--color-text-primary)';
const TEXT   = 'var(--color-text-secondary)';
const BG     = 'var(--color-background-primary)';
const BGALT  = 'var(--color-background-secondary)';
const BORDER = 'var(--color-border-tertiary)';

// ── Normalización de dirección de país ──────────────────────────────────────────────
function normalizeCountryAddress(value) {
  if (typeof value !== 'string') return value;
  return value.replace(
    /\bVEN\s+Venezuela\s*\(Bolivarian Republic of\)/gi,
    'VEN - Venezuela'
  );
}
// ─────────────────────────────────────────────────────────────────────────

function norm(r) {
  var raw = String(r.website || r.WEBSITE || '').trim();
  var web = raw ? (/^https?:\/\//i.test(raw) ? raw : 'https://' + raw) : '';
  return {
    name:      r.name      || r.NAME      || 'Sin nombre',
    rif:       r.rif       || r.RIF       || '',
    sector:    r.sectores  || r.Sector    || r.SECTOR    || '',
    servicios: r.servicios || r.Servicios || r.SERVICIOS || '',
    ciudad:    r.city_name || r.CIUDAD    || r.ciudad    || '',
    estado:    r.state_name|| r.state     || r.STATE     || '',
    phone:     r.phone     || r.PHONE     || '',
    street:    normalizeCountryAddress(String(r.street || r.STREET || '')),
    website:   web,
    matchType: r.match_type  || null,
    matchedVia: r.matched_via || '',
    explain:   r.explain || null,
    level:     r.match_level || (r.explain && r.explain.nivel) || null,
    id:        r.id != null ? String(r.id) : ''
  };
}

// ── TASK-0013: de dónde sale cada resultado y con qué puntaje ──────────────────
// Los datos vienen del Worker (search_empresas con explain:true): son las mismas contribuciones
// con las que ordenó la lista, no un cálculo aparte.
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (ch) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
  });
}
var KIND = {
  coincide:      { icon: '&#10004;', label: 'coincide',      color: '#1a7f37' },
  capacidad_cpv: { icon: '&#9670;',  label: 'capacidad CPV', color: '#0b5cad' },
  similar:       { icon: '&#8776;',  label: 'similar',       color: '#9a6700' },
  relacionado:   { icon: '&#8764;',  label: 'relacionado',   color: '#6e7781' }
};
function kindTag(tipo) {
  var k = KIND[tipo] || KIND.similar;
  return '<span style="color:' + k.color + ';font-weight:600;white-space:nowrap">' + k.icon + ' ' + k.label + '</span>';
}
function sourcesHtml(ex) {
  if (!ex || !ex.fuentes || !ex.fuentes.length) return '';
  var lines = ex.fuentes.map(function (f) {
    var pct = (f.aporte_pct != null) ? ' &middot; ' + Math.round(f.aporte_pct) + '%' : '';
    return '<div style="font-size:11px;color:' + TEXT + ';margin-top:3px;line-height:1.35">'
      + kindTag(f.tipo) + ' &middot; <strong>' + esc(f.fuente) + '</strong>' + pct
      + '<br><span style="opacity:.85">' + esc(f.detalle) + '</span></div>';
  }).join('');
  var calc = '';
  if (ex.puntaje != null) {
    var trs = ex.fuentes.map(function (f) {
      return '<tr><td style="padding:1px 6px 1px 0">' + esc(f.fuente) + '</td><td style="text-align:right;padding:1px 6px">' + f.peso
        + '</td><td style="text-align:right;padding:1px 6px">' + f.posicion_en_fuente + '</td><td style="text-align:right;padding:1px 0 1px 6px">' + f.aporte + '</td></tr>';
    }).join('');
    calc = '<details onclick="event.stopPropagation()" style="margin-top:4px;font-size:11px;color:' + TEXT + '">'
      + '<summary style="cursor:pointer">c&aacute;lculo del puntaje</summary>'
      + '<table style="border-collapse:collapse;margin-top:3px;font-size:11px">'
      + '<tr style="font-weight:600"><td style="padding:1px 6px 1px 0">fuente</td><td style="padding:1px 6px">peso</td><td style="padding:1px 6px">posici&oacute;n</td><td style="padding:1px 0 1px 6px">aporte = peso/(60+pos.)</td></tr>'
      + trs
      + '<tr style="font-weight:600"><td colspan="3" style="padding:2px 6px 0 0">total</td><td style="text-align:right;padding:2px 0 0 6px">' + ex.puntaje + '</td></tr>'
      + '</table></details>';
  }
  return lines + calc;
}
// ── TASK-0013: votos 👍/👎 (los envía window.ciraVote de cira-test; no cambian el ranking) ──
var LOG_ID = $json.search_log_id || null;
function voteBtn(icon, v, title) {
  return '<button type="button" title="' + title + '" onclick="event.stopPropagation();if(window.ciraVote){ciraVote(this,' + v + ')}else{alert(\'Recargue la página para poder votar\')}" '
    + 'style="border:0.5px solid ' + BORDER + ';background:' + BG + ';border-radius:6px;cursor:pointer;padding:1px 6px;font-size:13px;line-height:1.4">' + icon + '</button>';
}
function voteBox(empresaId) {
  if (!LOG_ID) return '';
  return '<span class="cira-vote" data-log="' + LOG_ID + '" data-emp="' + esc(empresaId) + '" onclick="event.stopPropagation()" style="display:inline-flex;gap:4px;align-items:center;margin-left:8px;vertical-align:middle">'
    + voteBtn('&#128077;', 1, 'Este resultado es correcto') + voteBtn('&#128078;', -1, 'Este resultado no corresponde') + '</span>';
}
function resultVote() {
  if (!LOG_ID) return '';
  return '<div class="cira-vote" data-log="' + LOG_ID + '" data-emp="" style="margin-top:10px;padding:8px 12px;font-size:12px;color:' + TEXT + ';background:' + BGALT + ';border-radius:var(--border-radius-md);display:flex;flex-wrap:wrap;gap:6px;align-items:center">'
    + '&iquest;Te sirvi&oacute; esta b&uacute;squeda? ' + voteBtn('&#128077;', 1, 'La búsqueda sirvió') + voteBtn('&#128078;', -1, 'La búsqueda no sirvió')
    + ' &middot; <a href="javascript:void(0)" onclick="event.stopPropagation();if(window.ciraMissing){ciraMissing(this)}" style="color:' + GOLD + '">Falta una empresa</a></div>';
}
function scoreBadge(ex) {
  if (!ex || ex.puntaje_relativo == null) return '';
  return '<span title="Puntaje relativo al primer resultado (= 100)" style="font-size:11px;color:' + TEXT + ';background:' + BGALT
    + ';border-radius:10px;padding:1px 8px;white-space:nowrap;margin-left:6px">puntaje ' + ex.puntaje_relativo + '</span>';
}
function rankingLegend() {
  return '<details style="margin-top:8px;font-size:12px;color:' + TEXT + '"><summary style="cursor:pointer">&iquest;C&oacute;mo se ordenan los resultados?</summary>'
    + '<div style="margin-top:6px;line-height:1.45">Cada fuente arma su propio orden de empresas. Cada empresa suma <strong>peso / (60 + su posici&oacute;n en esa fuente)</strong> '
    + 'por cada fuente en la que aparece. <strong>Primero</strong> aparecen las empresas cuya categor&iacute;a CPV, sector o servicio declarado coincide con lo buscado; '
    + '<strong>despu&eacute;s</strong>, las coincidencias adicionales (experiencias, texto del perfil o servicios parecidos). Cada grupo se ordena por ese total. '
    + 'El <em>puntaje</em> se muestra relativo al primer resultado (= 100), as&iacute; que una coincidencia adicional puede tener m&aacute;s puntaje que una declarada y aun as&iacute; ir despu&eacute;s.'
    + '<table style="border-collapse:collapse;margin-top:6px;font-size:11px">'
    + '<tr style="font-weight:600"><td style="padding:1px 8px 1px 0">fuente</td><td style="padding:1px 8px">tipo</td><td style="padding:1px 8px">grupo</td><td>peso</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Nombre, servicio, sector, certificaci&oacute;n</td><td style="padding:1px 8px">' + kindTag('coincide') + '</td><td style="padding:1px 8px">declarado</td><td>2,5</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Especializaci&oacute;n en el sector buscado</td><td style="padding:1px 8px">' + kindTag('coincide') + '</td><td style="padding:1px 8px">declarado</td><td>2,0</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Experiencia (texto literal)</td><td style="padding:1px 8px">' + kindTag('coincide') + '</td><td style="padding:1px 8px">adicional</td><td>2,5</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Taxonom&iacute;a CPV (texto literal)</td><td style="padding:1px 8px">' + kindTag('coincide') + '</td><td style="padding:1px 8px">declarado</td><td>2,5</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Taxonom&iacute;a CPV (relaci&oacute;n aprobada)</td><td style="padding:1px 8px">' + kindTag('capacidad_cpv') + '</td><td style="padding:1px 8px">declarado</td><td>2,0</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Nombre con posible error de tipeo</td><td style="padding:1px 8px">' + kindTag('similar') + '</td><td style="padding:1px 8px">adicional</td><td>2,0</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Texto del perfil</td><td style="padding:1px 8px">' + kindTag('coincide') + '</td><td style="padding:1px 8px">adicional</td><td>1,5</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Servicio / experiencia (por significado)</td><td style="padding:1px 8px">' + kindTag('similar') + '</td><td style="padding:1px 8px">adicional</td><td>1,0</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Taxonom&iacute;a CPV (por significado)</td><td style="padding:1px 8px">' + kindTag('similar') + '</td><td style="padding:1px 8px">adicional</td><td>0,5</td></tr>'
    + '<tr><td style="padding:1px 8px 1px 0">Taxonom&iacute;a CPV relacionada</td><td style="padding:1px 8px">' + kindTag('relacionado') + '</td><td style="padding:1px 8px">adicional</td><td>0,4</td></tr>'
    + '</table></div></details>';
}
// ── TASK-0013 paso 4: primero lo declarado (categoría CPV, sector, servicio) ──
// El Worker ordena primero las empresas cuyo dato declarado coincide (match_level 'declarado') y
// después las demás ('similar' o 'adicional'). Aquí solo se hace visible esa separación.
function isExtra(c) { return c.level === 'similar' || c.level === 'adicional'; }
function extraPill(c) {
  if (!isExtra(c)) return '';
  return '<span title="No coincide en su categoría CPV, sector ni servicio declarado; coincide en experiencias, en el texto del perfil o por un servicio parecido" '
    + 'style="font-size:11px;color:#6e7781;border:0.5px solid ' + BORDER + ';border-radius:10px;padding:1px 8px;white-space:nowrap;margin-left:6px">coincidencia adicional</span>';
}
function extraSeparator() {
  return '<div style="margin:8px 0 2px;font-size:12px;color:' + TEXT + ';display:flex;align-items:center;gap:8px">'
    + '<span style="flex:1;border-top:0.5px solid ' + BORDER + '"></span>'
    + '<span>Coincidencias adicionales: experiencias, texto del perfil o servicios parecidos</span>'
    + '<span style="flex:1;border-top:0.5px solid ' + BORDER + '"></span></div>';
}
function noDeclaredNotice() {
  return '<div style="margin-top:8px;font-size:12px;color:#7a5800;background:' + GOLDSM + ';border-radius:6px;padding:6px 10px">'
    + 'Ninguna empresa lo tiene en su categor&iacute;a CPV, sector o servicio declarado. '
    + 'Te muestro coincidencias adicionales (experiencias, texto del perfil o servicios parecidos).</div>';
}
// ─────────────────────────────────────────────────────────────────────────

function chip(icon, text) {
  if (!text) return '';
  return '<span style="display:inline-flex;align-items:center;gap:4px;background:' + BGALT + ';border-radius:20px;padding:3px 10px;font-size:12px;color:' + TEXT + ';margin:2px 2px 0 0">' + icon + ' ' + text + '</span>';
}
function pill(text, bg, color) {
  if (!text) return '';
  return '<span style="display:inline-block;background:' + bg + ';border-radius:20px;padding:2px 10px;font-size:11px;color:' + color + ';font-weight:500;margin:2px 2px 0 0">' + text + '</span>';
}
function sectorPills(str) {
  if (!str) return '';
  return str.split(',').map(function(s) { return pill(s.trim(), GOLDSM, '#7a5800'); }).join('');
}
function serviciosPills(str) {
  if (!str) return '';
  return str.split(',').map(function(s) { return pill(s.trim(), 'var(--color-background-info)', 'var(--color-text-info)'); }).join('');
}

// ── Aviso de resultado aproximado (Fase MCP-4.3) ────────────────────────────
// El backend ya distingue match_type: 'exact'|'fuzzy'|'semantic' - esto lo hace VISIBLE para
// que el usuario entienda por que aparecio algo que no coincide literalmente con lo que escribio,
// en vez de que se vea identico a un match exacto (pedido explicito: "la respuesta debe ser
// clara y no prestarse a confusion"). Todas las filas de una misma respuesta comparten el mismo
// match_type (los 3 niveles son excluyentes entre si, nunca se mezclan resultados de 2 niveles
// distintos en una sola respuesta), asi que alcanza con mirar la primera fila.
function approximateNotice(matchType) {
  if (matchType === 'fuzzy') {
    return '<div style="margin-top:8px;font-size:12px;color:#7a5800;background:' + GOLDSM + ';border-radius:6px;padding:6px 10px">'
      + 'No encontr&eacute; una coincidencia exacta con lo que escribiste, as&iacute; que te muestro las empresas m&aacute;s parecidas '
      + '(por ejemplo, ante una posible diferencia de tipeo).</div>';
  }
  if (matchType === 'semantic') {
    return '<div style="margin-top:8px;font-size:12px;color:#7a5800;background:' + GOLDSM + ';border-radius:6px;padding:6px 10px">'
      + 'No encontr&eacute; el t&eacute;rmino exacto, as&iacute; que te muestro empresas con servicios '
      + 'parecidos por significado, no una coincidencia literal.</div>';
  }
  return '';
}

function cardFull(c) {
  var rif   = c.rif    ? chip('&#128196;', 'RIF: ' + c.rif) : '';
  var tel   = c.phone  ? chip('&#128222;', c.phone) : '';
  var loc   = c.ciudad ? chip('&#127748;', c.ciudad + (c.estado ? ', ' + c.estado : '')) : '';
  var addr  = c.street ? '<div style="font-size:12px;color:' + TEXT + ';margin-top:6px">&#128205; ' + c.street + '</div>' : '';
  var wlink = '';
  if (c.website) {
    var lbl = c.website.replace(/^https?:\/\//i,'').replace(/\/$/,'');
    wlink = '<div style="margin-top:6px"><a href="' + c.website + '" target="_blank" rel="noopener" style="color:' + GOLD + ';text-decoration:none;font-size:12px">&#127760; ' + lbl + '</a></div>';
  }
  return '<div style="border-left:4px solid ' + GOLD + ';padding:14px 16px;border-radius:0 var(--border-radius-lg) var(--border-radius-lg) 0;background:' + BG + ';border:0.5px solid ' + BORDER + ';border-left:4px solid ' + GOLD + '"><div style="font-weight:500;font-size:15px;color:' + DARK + ';margin-bottom:8px">&#127970; ' + c.name + '</div>' + (c.sector ? '<div style="margin-bottom:5px">' + sectorPills(c.sector) + '</div>' : '') + (c.servicios ? '<div style="margin-bottom:5px">' + serviciosPills(c.servicios) + '</div>' : '') + '<div style="margin-top:6px">' + loc + tel + rif + '</div>' + addr + wlink + '</div>';
}

// TASK-0032: el pedido de ficha lleva el id estable de la empresa; Parse Intent JSON3 lo usa con get_empresa.
function idTag(c) { return /^\d+$/.test(String(c.id || '')) ? ' [ID ' + c.id + ']' : ''; }

function listRow(c, idx) {
  var safeNameJs = c.name.replace(/'/g, "\\'").replace(/"/g, '&quot;');
  var onclick = "sendPrompt('dame información sobre la empresa " + safeNameJs + idTag(c) + "')";
  // Referencia de "por que aparecio esto" en TODAS las filas, no solo aproximadas - pedido
  // explicito del usuario tras ver un sector amplio (servicios a pozos) sin forma de saber si
  // cada empresa realmente calzaba con lo buscado (perforacion) o solo compartia el sector.
  var conceptCaption = c.explain
    ? sourcesHtml(c.explain)
    : (c.matchedVia ? '<div style="font-size:11px;color:' + TEXT + ';margin-top:2px">&#128161; ' + c.matchedVia + '</div>' : '');
  return '<div onclick="' + onclick + '" style="display:flex;align-items:center;gap:12px;padding:10px 14px;background:' + BG + ';border:0.5px solid ' + BORDER + ';border-radius:var(--border-radius-md);cursor:pointer;transition:background 0.15s" onmouseover="this.style.background=\'var(--color-background-secondary)\';this.style.borderColor=\'#faa819\'" onmouseout="this.style.background=\'var(--color-background-primary)\';this.style.borderColor=\'var(--color-border-tertiary)\'">'
    + '<span style="font-size:12px;color:' + TEXT + ';min-width:20px;text-align:right">' + (idx+1) + '</span>'
    + '<span style="flex:1;min-width:0">'
      + '<span style="font-size:14px;color:' + DARK + ';font-weight:500">&#127970; ' + c.name + '</span>' + scoreBadge(c.explain) + extraPill(c) + voteBox(c.id)
      + conceptCaption
    + '</span>'
    + '<span style="font-size:12px;color:' + GOLD + ';font-weight:500;white-space:nowrap">ver detalle &#8250;</span>'
    + '</div>';
}

function header(html) {
  return '<div style="margin-bottom:12px;font-size:13px;color:' + TEXT + ';padding:10px 14px;background:' + BGALT + ';border-radius:var(--border-radius-md)">' + html + '</div>';
}

// ── TASK-0029/0030: dos vistas excluyentes (capacidades / experiencias) ───────────────────────────
// TASK-0039 (2026-12-18): voz más cálida y conversacional, sin cambiar qué empresas salen ni su orden.
//  - Abre con la «intro» del agente (validada en Parse Intent JSON3) y una frase natural con los conteos reales.
//  - Rótulos en lenguaje llano; cada advertencia una sola vez por vista; puntaje, tipo de coincidencia y origen dentro
//    del desplegable «Por qué aparece».
//  - Si el usuario pregunta dónde operan las empresas (enfoque «experiencia»), o nadie lo declara en su catálogo, la
//    vista de experiencias se abre primero.
//  - Cierra con hasta 2 sugerencias clicables del agente.
// Se activa solo si el Worker devolvió `grupo` (search_empresas con grupos:true); si no, el formato de lista.
// Todo texto que viene de datos pasa por txt() (escapado y en una línea: CIRA Test convierte cada \n en <br>).
var GROUPED = rows.some(function (r) { return r && (r.grupo === 'capacidad' || r.grupo === 'experiencia'); });
var VOZ = parseNode.voz || {};
function txt(s) { return esc(String(s == null ? '' : s).replace(/\s+/g, ' ').trim()); }
function oneLineExplain(ex) {
  if (!ex || !ex.fuentes) return ex;
  return Object.assign({}, ex, { fuentes: ex.fuentes.map(function (f) {
    return Object.assign({}, f, { detalle: String(f.detalle == null ? '' : f.detalle).replace(/\s+/g, ' ').trim() });
  }) });
}
function pl(n, uno, varios) { return n === 1 ? uno : varios; }
// Tema de la búsqueda: el del agente si pasó la validación; si no, el resumen de siempre entre comillas.
var TEMA = VOZ.tema ? '<strong>' + txt(VOZ.tema) + '</strong>' : 'tu b&uacute;squeda &laquo;' + txt(summary) + '&raquo;';
// Texto en MAYÚSCULAS sostenidas → tipo oración; corte en un límite de palabra.
function calm(s, max) {
  var t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  t = t.split(/(?<=[.;:!?])\s+/).map(function (frase) {
    var letras = frase.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g) || [];
    var mayus = frase.match(/[A-ZÁÉÍÓÚÜÑ]/g) || [];
    if (letras.length >= 12 && mayus.length / letras.length > 0.7) {
      var low = frase.toLowerCase();
      return low.charAt(0).toUpperCase() + low.slice(1);
    }
    return frase;
  }).join(' ');
  if (max && t.length > max) {
    var cut = t.slice(0, max);
    var sp = cut.lastIndexOf(' ');
    return esc((sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.\-]+$/, '')) + '&hellip;';
  }
  return esc(t);
}
var ORIGEN = {
  self_declared: { text: 'declarada por la empresa', color: '#1a7f37' },
  validated:     { text: 'validada por la C&aacute;mara', color: '#1a7f37' },
  suggested:     { text: 'sugerida por el sistema, no confirmada por la empresa', color: '#9a6700' },
  perfil:        { text: 'dato del perfil de la empresa', color: '#57606a' }
};
var CAP_TIPO = {
  categoria_cpv: 'categor&iacute;a CPV', servicio: 'servicio', sector: 'sector', nombre: 'nombre de la empresa',
  certificacion: 'certificaci&oacute;n', sostenibilidad: '&aacute;rea de sostenibilidad', texto_perfil: 'texto del perfil'
};
var EXP_NOTE = 'Las experiencias muestran proyectos en los que ha trabajado cada empresa. La experiencia no acredita por s&iacute; sola fabricaci&oacute;n o comercializaci&oacute;n.';
var ROL_NOTE = 'El perfil no indica si la empresa fabrica, distribuye o presta el servicio.';
var REVISE = 'Revis&eacute; el directorio de afiliados de la C&aacute;mara';
var VIEW_CAP = 'Lo ofrecen';
var VIEW_EXP = 'Con experiencia relacionada';
var SMALL = 'font-size:12px;color:' + TEXT + ';line-height:1.45';
// Detalle técnico (va dentro del desplegable): tipo de coincidencia, código y origen.
function capHtml(cap) {
  if (!cap) return '';
  var tipo = CAP_TIPO[cap.tipo] || txt(cap.tipo);
  var how = cap.coincidencia === 'parecida'
    ? '<span style="color:#9a6700;font-weight:600">&#8776; parecido por significado</span>'
    : cap.coincidencia === 'relacionada'
      ? '<span style="color:#6e7781;font-weight:600">&#8764; familia CPV relacionada</span>'
      : '<span style="color:#1a7f37;font-weight:600">&#10004; coincide</span>';
  var o = ORIGEN[cap.origen] || null;
  var origen = o ? ' &middot; <span style="color:' + o.color + '">' + o.text + '</span>' : '';
  var code = cap.codigo ? ' <span style="opacity:.8">(' + txt(cap.codigo) + (cap.tipo_oferta ? ', ' + txt(cap.tipo_oferta) : '') + ')</span>' : '';
  return '<div style="font-size:11px;color:' + TEXT + ';margin-top:3px;line-height:1.4">' + how + ' &middot; ' + tipo + ': <strong>' + txt(cap.nombre) + '</strong>' + code + origen + '</div>';
}
function capsOf(r) { return (r.capacidades && r.capacidades.length) ? r.capacidades : (r.capacidad ? [r.capacidad] : []); }
// Línea visible: por qué aparece, en lenguaje llano.
function capLine(cap) {
  if (!cap) return '';
  var tipo = CAP_TIPO[cap.tipo] || txt(cap.tipo);
  var que = '&laquo;' + txt(cap.nombre) + '&raquo;';
  var frase = cap.tipo === 'nombre'
    ? 'Su nombre coincide con lo que buscas.'
    : cap.tipo === 'texto_perfil'
      ? 'Su perfil menciona ' + que + '.'
      : cap.coincidencia === 'parecida'
        ? 'Ofrece ' + que + ' (' + tipo + '), parecido a lo que buscas.'
        : cap.coincidencia === 'relacionada'
          ? 'Ofrece ' + que + ' (' + tipo + '), de una familia relacionada.'
          : 'Ofrece ' + que + ' (' + tipo + ').';
  var aviso = cap.origen === 'suggested' ? ' <span style="color:#9a6700">Sugerido por el sistema, sin confirmar por la empresa.</span>' : '';
  return '<div style="font-size:13px;color:' + DARK + ';margin-top:3px;line-height:1.45">' + frase + aviso + '</div>';
}
function expLine(x, first) {
  if (!x) return '';
  var label = x.via === 'similar' ? 'Experiencia parecida' : 'Experiencia';
  return '<div style="font-size:13px;color:' + DARK + ';margin-top:3px;line-height:1.45"><span style="color:' + TEXT + '">' + label + ':</span> ' + calm(x.fragmento, first ? 190 : 150) + '</div>';
}
function expHint(r) {
  var n = (r.experiencias_relacionadas || []).length;
  if (!n) return '';
  return '<div style="' + SMALL + ';margin-top:3px">Tambi&eacute;n ' + pl(n, 'tiene una experiencia relacionada', 'tiene ' + n + ' experiencias relacionadas') + ' (ver &laquo;' + VIEW_EXP + '&raquo;).</div>';
}
// Desplegable «Por qué aparece»: todo lo técnico, para quien lo quiera ver.
function whyDetails(r, c, vista) {
  var parts = '';
  if (vista === 'cap') parts += capsOf(r).slice(0, 3).map(capHtml).join('');
  var exps = (r.experiencias_relacionadas || []).slice(vista === 'cap' ? 0 : 1, 3);
  if (vista !== 'cap' && exps.length) parts += exps.map(function (x) { return expLine(x, false); }).join('');
  var ex = c.explain;
  if (vista !== 'exp_tambien' && ex && ex.puntaje_relativo != null) {
    parts += '<div style="font-size:11px;color:' + TEXT + ';margin-top:4px">Puntaje relativo en esta vista: <strong>' + ex.puntaje_relativo + '</strong> (el primer resultado = 100)</div>';
  }
  if (vista !== 'exp_tambien' && ex && ex.fuentes && ex.fuentes.length) parts += sourcesHtml(oneLineExplain(ex));
  if (!parts) return '';
  return '<details onclick="event.stopPropagation()" style="margin-top:4px;font-size:11px;color:' + TEXT + '">'
    + '<summary style="cursor:pointer">Por qu&eacute; aparece</summary>' + parts + '</details>';
}
// vista: 'cap' (tarjeta de capacidad), 'exp' (empresa solo con experiencias), 'exp_tambien' (empresa del grupo de
// capacidades mostrada en la vista de experiencias solo por sus experiencias).
function groupRow(r, idx, vista) {
  var c = norm(r);
  var call = 'sendPrompt(' + JSON.stringify('dame información sobre la empresa ' + String(c.name).replace(/\s+/g, ' ').trim() + idTag(c)) + ')';
  var act = esc(call);
  var key = esc("if(event.key==='Enter'&&event.target===this){" + call + '}');
  var body;
  if (vista === 'cap') {
    body = capLine(capsOf(r)[0]) + expHint(r);
  } else {
    body = expLine((r.experiencias_relacionadas || [])[0], true)
      + (vista === 'exp_tambien' ? '<div style="' + SMALL + ';margin-top:3px">Tambi&eacute;n aparece en &laquo;' + VIEW_CAP + '&raquo; por su cat&aacute;logo.</div>' : '');
  }
  body += whyDetails(r, c, vista);
  return '<div role="button" tabindex="0" onclick="' + act + '" onkeydown="' + key + '" '
    + 'style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:' + BG + ';border:0.5px solid ' + BORDER + ';border-radius:var(--border-radius-md);cursor:pointer">'
    + '<span style="font-size:12px;color:' + TEXT + ';min-width:18px;text-align:right;padding-top:2px">' + (idx + 1) + '</span>'
    + '<span style="flex:1;min-width:0;overflow-wrap:anywhere">'
      + '<span style="font-size:14px;color:' + DARK + ';font-weight:600">' + txt(c.name) + '</span>' + voteBox(c.id)
      + body
    + '</span>'
    + '<span style="font-size:12px;color:' + GOLD + ';font-weight:500;white-space:nowrap;padding-top:2px">ver perfil &#8250;</span>'
    + '</div>';
}
// Cambia de vista: solo el panel elegido queda visible (hidden en el otro) y aria-pressed refleja la elección.
function switchJs(mode) {
  return "event.stopPropagation();var b=this.closest('.cira-b');b.setAttribute('data-vista','" + mode + "');"
    + "b.querySelectorAll('[data-vista-panel]').forEach(function(p){p.hidden=p.getAttribute('data-vista-panel')!=='" + mode + "';});"
    + "b.querySelectorAll('[data-vista-btn]').forEach(function(x){var on=x.getAttribute('data-vista-btn')==='" + mode + "';x.setAttribute('aria-pressed',on?'true':'false');x.style.background=on?'" + GOLD + "':'transparent';x.style.color=on?'#1a1a2e':'inherit';});";
}
function viewButton(label, mode, pressed) {
  return '<button type="button" data-vista-btn="' + mode + '" aria-pressed="' + (pressed ? 'true' : 'false') + '" onclick="' + esc(switchJs(mode)) + '" '
    + 'style="border:0;border-radius:16px;padding:5px 12px;font-size:12px;cursor:pointer;background:' + (pressed ? GOLD : 'transparent') + ';color:' + (pressed ? '#1a1a2e' : 'inherit') + '">' + label + '</button>';
}
function linkButton(label, mode) {
  return '<button type="button" onclick="' + esc(switchJs(mode)) + '" style="margin-top:6px;border:0.5px solid ' + BORDER + ';background:' + BG + ';border-radius:16px;padding:4px 12px;font-size:12px;cursor:pointer;color:' + DARK + '">' + label + '</button>';
}
function notice(html) {
  return '<div style="margin:2px 0 8px;font-size:12px;color:#7a5800;background:' + GOLDSM + ';border-radius:6px;padding:8px 10px;line-height:1.45">' + html + '</div>';
}
function para(html) { return '<div style="font-size:14px;line-height:1.55;color:' + DARK + ';margin:0 0 8px">' + html + '</div>'; }
function introHtml() { return VOZ.intro ? para(txt(VOZ.intro)) : ''; }
// Sugerencias del agente: botones que envían la consulta como si el usuario la escribiera.
function suggestions() {
  var list = (VOZ.sugerencias || []).filter(function (s) { return typeof s === 'string' && s.trim(); }).slice(0, 2);
  if (!list.length) return '';
  return '<div style="margin-top:12px;font-size:13px;color:' + DARK + '">&iquest;Quieres afinar la b&uacute;squeda?</div>'
    + '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">'
    + list.map(function (s) {
      var call = esc('event.stopPropagation();sendPrompt(' + JSON.stringify(s.trim()) + ')');
      return '<button type="button" onclick="' + call + '" style="border:0.5px solid ' + GOLD + ';background:' + BG + ';border-radius:16px;padding:5px 12px;font-size:12px;cursor:pointer;color:' + DARK + '">' + txt(s) + '</button>';
    }).join('') + '</div>';
}
function groupedLegend() {
  return '<details style="margin-top:10px;font-size:12px;color:' + TEXT + '"><summary style="cursor:pointer">&iquest;C&oacute;mo eleg&iacute; y orden&eacute; estas empresas?</summary>'
    + '<div style="margin-top:6px;line-height:1.45"><strong>' + VIEW_CAP + ':</strong> empresas cuyo servicio, sector, categor&iacute;a CPV o texto del perfil (sin contar sus experiencias) coincide con lo que buscas. '
    + 'Primero va lo que coincide directamente y despu&eacute;s lo parecido por significado. Las experiencias no suman aqu&iacute;.<br>'
    + '<strong>' + VIEW_EXP + ':</strong> empresas que lo mencionan en proyectos ejecutados, ordenadas con esa evidencia. Al final aparecen, solo por sus experiencias, las que tambi&eacute;n est&aacute;n en &laquo;' + VIEW_CAP + '&raquo;. ' + EXP_NOTE + '<br>'
    + 'El <em>origen</em> indica si la categor&iacute;a la declar&oacute; la empresa, la valid&oacute; la C&aacute;mara o la sugiri&oacute; el sistema. ' + ROL_NOTE + ' '
    + 'Cada vista tiene su propio <em>puntaje</em>, relativo a su primer resultado (= 100): suma de peso / (60 + posici&oacute;n) en cada fuente.</div></details>';
}
function renderGrouped() {
  var cap = rows.filter(function (r) { return r.grupo === 'capacidad'; });
  var exp = rows.filter(function (r) { return r.grupo === 'experiencia'; });
  var also = cap.filter(function (r) { return (r.experiencias_relacionadas || []).length > 0; });
  var nCap = cap.length, nExp = exp.length + also.length;
  var expFirst = nExp > 0 && (VOZ.enfoque === 'experiencia' || nCap === 0);
  var lead;
  if (expFirst && nCap === 0) {
    lead = REVISE + ': ninguna empresa declara ' + TEMA + ' en su cat&aacute;logo, pero <strong>' + nExp + '</strong> '
      + pl(nExp, 'tiene experiencia relacionada', 'tienen experiencia relacionada') + '.';
  } else if (expFirst) {
    lead = REVISE + ' y encontr&eacute; <strong>' + nExp + ' ' + pl(nExp, 'empresa', 'empresas') + '</strong> con experiencia relacionada con ' + TEMA
      + ', y <strong>' + nCap + '</strong> ' + pl(nCap, 'cuyo cat&aacute;logo se relaciona', 'cuyos cat&aacute;logos se relacionan') + ' con lo que buscas.';
  } else {
    lead = REVISE + ' y encontr&eacute; <strong>' + nCap + ' ' + pl(nCap, 'empresa', 'empresas') + '</strong> que '
      + pl(nCap, 'ofrece', 'ofrecen') + ' productos o servicios relacionados con ' + TEMA
      + (nExp ? ', y <strong>' + nExp + '</strong> con experiencia relacionada.' : '.');
  }
  var head = introHtml() + para(lead + ' <span style="' + SMALL + '">Toca una empresa para ver su perfil.</span>');
  var bCap = viewButton(VIEW_CAP + ' (' + nCap + ')', 'cap', !expFirst);
  var bExp = viewButton(VIEW_EXP + ' (' + nExp + ')', 'exp', expFirst);
  var selector = '<div role="group" aria-label="Vista de resultados" style="display:inline-flex;flex-wrap:wrap;gap:2px;margin:0 0 10px;padding:2px;border:0.5px solid ' + BORDER + ';border-radius:18px;font-size:12px">'
    + (expFirst ? bExp + bCap : bCap + bExp) + '</div>';
  var capPanel = '<div data-vista-panel="cap"' + (expFirst ? ' hidden' : '') + '>'
    + (nCap
      ? '<div style="' + SMALL + ';margin:0 0 6px">' + ROL_NOTE + '</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px">' + cap.map(function (r, i) { return groupRow(r, i, 'cap'); }).join('') + '</div>'
      : notice('Ninguna empresa afiliada declara ' + TEMA + ' en su cat&aacute;logo (servicio, sector o categor&iacute;a CPV).'
          + (nExp ? ' ' + pl(nExp, 'Una lo menciona', nExp + ' lo mencionan') + ' en sus experiencias.<br>' + linkButton('Ver ' + VIEW_EXP.toLowerCase() + ' (' + nExp + ')', 'exp') : ''))
    ) + '</div>';
  var expCards = exp.map(function (r, i) { return groupRow(r, i, 'exp'); }).join('');
  var alsoCards = also.map(function (r, i) { return groupRow(r, exp.length + i, 'exp_tambien'); }).join('');
  var expPanel = '<div data-vista-panel="exp"' + (expFirst ? '' : ' hidden') + '>'
    + (nExp
      ? '<div style="' + SMALL + ';margin:0 0 6px;color:#7a5800">' + EXP_NOTE + '</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px">' + expCards
        + (also.length ? '<div style="' + SMALL + ';margin:6px 0 0">Tambi&eacute;n con experiencia relacionada (est&aacute;n en &laquo;' + VIEW_CAP + '&raquo; por su cat&aacute;logo):</div>' + alsoCards : '')
        + '</div>'
      : notice('No encontr&eacute; empresas con experiencia relacionada con ' + TEMA + '.'))
    + '</div>';
  return '<div class="cira-b" data-vista="' + (expFirst ? 'exp' : 'cap') + '" style="font-family:var(--font-sans);max-width:680px">'
    + head + selector + capPanel + expPanel + suggestions() + groupedLegend() + resultVote() + '</div>';
}
// ─────────────────────────────────────────────────────────────────────────

var output = '';
var companies  = rows.map(norm);
var isFullCard = (intent === 'COMPANY' || intent === 'RIF');
var matchType  = companies.length > 0 ? companies[0].matchType : null;

if (!isFullCard && GROUPED) {
  output = renderGrouped();
} else if (isFullCard) {
  var headerHtml = (count === 1)
    ? 'Aqu&iacute; tienes la informaci&oacute;n de <strong>' + txt(companies[0].name) + '</strong>:'
    : 'Encontr&eacute; <strong>' + count + ' empresas</strong> cuyo nombre se parece a <strong>&laquo;' + txt(summary) + '&raquo;</strong>. &iquest;Cu&aacute;l de ellas buscas?';
  headerHtml += approximateNotice(matchType);
  var cardsHtml  = companies.map(cardFull).join('<div style="height:8px"></div>');
  output = '<div style="font-family:var(--font-sans);max-width:680px">' + para(headerHtml) + cardsHtml + '</div>';
} else {
  var hint = count >= 10 ? ' <span style="font-size:11px;color:' + TEXT + '">(te muestro las primeras ' + count + ')</span>' : '';
  var headerHtml = REVISE + ' y encontr&eacute; <strong>' + count + ' ' + pl(count, 'empresa', 'empresas') + '</strong> ' + pl(count, 'relacionada', 'relacionadas') + ' con ' + TEMA + hint
    + '. <span style="' + SMALL + '">Toca una empresa para ver su informaci&oacute;n completa.</span>';
  headerHtml += approximateNotice(matchType);
  var hasLevels = companies.some(function (x) { return !!x.level; });
  var anyDeclared = companies.some(function (x) { return x.level === 'declarado'; });
  if (hasLevels && companies.length && !anyDeclared) headerHtml += noDeclaredNotice();
  var rowsHtml = '';
  var sepShown = false;
  companies.forEach(function (c, i) {
    if (hasLevels && anyDeclared && !sepShown && isExtra(c)) { rowsHtml += extraSeparator(); sepShown = true; }
    rowsHtml += listRow(c, i);
  });
  var legend = companies.some(function (x) { return x.explain && x.explain.puntaje != null; }) ? rankingLegend() : '';
  output = '<div style="font-family:var(--font-sans);max-width:680px">' + introHtml() + para(headerHtml) + '<div style="display:flex;flex-direction:column;gap:6px">' + rowsHtml + '</div>' + suggestions() + legend + resultVote() + '</div>';
}

return [{ json: { output } }];
