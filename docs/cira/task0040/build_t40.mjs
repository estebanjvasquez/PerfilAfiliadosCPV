// TASK-0040: arma la variante de CIRA Test con búsqueda por lugar (regiones, campos, instalaciones, estados y ciudades).
// Parte del respaldo del flujo de CIRA Test (zbVLoCdR09IA9yQK), que vive FUERA del repo (contiene el prompt completo y
// el nodo «Admin Password»). La salida también contiene el flujo completo: se escribe FUERA del repo.
//
// Uso: node build_t40.mjs <respaldo.json> <V0|T40> <copy|live> <salida.json>
//   V0    línea base sin cambios (la versión publicada de TASK-0039)
//   T40   prompt con el parámetro «lugar» y la regla de erratas; lectura de {resultados, lugar}; plantilla con el
//         lugar, la evidencia de cada empresa y el aviso de respaldo; mensajes de lugar ambiguo, pendiente o sin evidencia
//   copy  copia aislada: otro nombre y webhook, `Log Search` y `Call 'CIRA_log'` desactivados, ids de nodo nuevos.
//         Con WORKER_URL=<url /mcp> la copia llama a ese Worker (el temporal de la prueba) en vez del vivo
//   live  mismo flujo (ids, webhook y registro intactos), listo para PUT en zbVLoCdR09IA9yQK
import fs from 'node:fs';
import crypto from 'node:crypto';

const [src, variant, mode, out] = process.argv.slice(2);
if (!['V0', 'T40'].includes(variant) || !['copy', 'live'].includes(mode)) throw new Error('uso: <respaldo> <V0|T40> <copy|live> <salida>');
const raw = JSON.parse(fs.readFileSync(src, 'utf8').replace(/^﻿/, ''));
const w = raw.activeVersion?.nodes ? { ...raw, nodes: raw.activeVersion.nodes, connections: raw.activeVersion.connections } : raw;
const node = (name) => {
	const n = w.nodes.find((x) => x.name === name);
	if (!n) throw new Error('falta el nodo ' + name);
	return n;
};
function replaceOnce(code, from, to, label) {
	const i = code.indexOf(from);
	if (i < 0) throw new Error('ancla no encontrada: ' + label);
	if (code.indexOf(from, i + from.length) >= 0) throw new Error('ancla repetida: ' + label);
	return code.slice(0, i) + to + code.slice(i + from.length);
}

// ── Prompt ───────────────────────────────────────────────────────────────────────────────────────
// El prompt es un template literal de JS: nada de comillas invertidas ni ${ en los textos agregados.
function patchPrompt(code) {
	code = replaceOnce(code, '  - search_empresas: params opcionales query/sector/ciudad/categoria_codigo (al menos uno).',
		'  - search_empresas: params opcionales query/sector/lugar/categoria_codigo (al menos uno).', 'tools');
	code = replaceOnce(code, '      ciudad     -> nombre (parcial) de ciudad O estado venezolano (ej. "maracaibo" o "zulia").',
		`      lugar      -> el LUGAR de la consulta tal como lo escribio el usuario, sin "en" ni "la zona de":
                    region petrolera (la Faja / Faja del Orinoco, el Lago, Occidente, Oriente, Centro,
                    Centro Sur), area o bloque (Junin, Junin 5, Carabobo 1), campo (El Furrial, Tia Juana,
                    Morichal, Jusepin), refineria o complejo (Amuay, Cardon, El Palito, Jose, El Tablazo),
                    estado o ciudad (Zulia, Maracaibo). Usalo para CUALQUIER ubicacion: el directorio
                    reconoce regiones, campos y erratas, y prueba el trabajo en la zona con las
                    experiencias de cada empresa (no con su sede).`, 'param lugar');
	code = replaceOnce(code, '  - la ubicacion, que va en "ciudad" (ver abajo).', '  - la ubicacion, que va en "lugar" (ver abajo).', 'quitar ubicacion');
	code = replaceOnce(code, `Ubicacion: si el usuario menciono una ciudad o estado venezolano, sacala de "query" y ponla en el
parametro "ciudad" del MISMO tool call (se combinan con AND automaticamente).`,
		`Ubicacion: si el usuario menciono un lugar (region o zona petrolera, campo, bloque, refineria,
complejo, estado o ciudad venezolana), sacalo de "query" y ponlo en "lugar" del MISMO tool call
(se combinan con AND automaticamente). En contexto petrolero, "fala", "faya" o "fja" son la Faja,
NUNCA Falcon; si dudas entre dos lugares, pasalo tal como lo escribio el usuario. Si el usuario pide
solo el lugar ("quien ha trabajado en la faja", "empresas con experiencia en El Furrial"), manda
solo "lugar", sin "query". No uses el parametro "ciudad"; "lugar" lo reemplaza.
Operadoras: si el usuario pregunta por operadores u operadoras de un lugar, o por quien opera o
explota un lugar ("operadores de la faja", "que empresas explotan la fala", "quien opera en el
lago", "empresas que operan en la faja"), pon "query": "operadores" (solo esa palabra) y el lugar en
"lugar", con "enfoque": "experiencia". El directorio muestra primero las operadoras verificadas y,
aparte, los contratistas que han trabajado alli; en "intro" no afirmes que hay operadoras.`, 'ubicacion');
	code = replaceOnce(code, `  - Error de tipeo evidente (ej. "balacines", "fuidos"): deja "query" como la escribio el usuario y
    agrega en "resolvedPhrases" la forma correcta con tildes (ej. "balancines").`,
		`  - Error de tipeo evidente (ej. "balacines", "fuidos", "eperadores"): pon en "query" la palabra
    corregida, sin tildes (ej. "balancines", "operadores"), y en "resolvedPhrases" la forma correcta
    con tildes si la lleva. No conviertas un lugar en otro: los lugares van en "lugar" (ver Ubicacion).`, 'erratas');
	code = replaceOnce(code, '    es una ciudad o estado venezolano, va en "ciudad".', '    es un lugar (ciudad, estado, region o campo petrolero), va en "lugar".', 'termino lugar');
	code = replaceOnce(code, '- Prohibido inventar campos nuevos en "params" - solo query/sector/ciudad/categoria_codigo/',
		'- Prohibido inventar campos nuevos en "params" - solo query/sector/lugar/categoria_codigo/', 'params permitidos');
	code = replaceOnce(code, '"params":{"query":"construccion","ciudad":"maracaibo"}', '"params":{"query":"construccion","lugar":"maracaibo"}', 'ejemplo maracaibo');
	code = replaceOnce(code, `Usuario: movimiento de tierra
`, `Usuario: eperadores en la fala
Respuesta: {"tool":"search_empresas","params":{"query":"operadores","lugar":"la faja"},"queryIntent":"MIXED","needsClarification":false,"isSearchReady":true,"humanSummary":"Operadoras en la Faja del Orinoco","tema":"operadoras en la Faja Petrolífera del Orinoco","enfoque":"experiencia","intro":"Reviso qué operadoras y contratistas tienen actividad documentada en la Faja Petrolífera del Orinoco.","sugerencias":["mantenimiento de mejoradores en la faja","construcción de macollas en la faja"]}

Usuario: quien ha trabajado en el furrial
Respuesta: {"tool":"search_empresas","params":{"lugar":"el furrial"},"queryIntent":"CITY","needsClarification":false,"isSearchReady":true,"humanSummary":"Empresas con experiencia en El Furrial","tema":"el campo El Furrial","enfoque":"experiencia","intro":"El Furrial es uno de los campos más importantes del norte de Monagas; te muestro quién ha trabajado allí.","sugerencias":["mantenimiento en el norte de monagas","servicios a pozos en el furrial"]}

Usuario: movimiento de tierra
`, 'ejemplos lugar');
	// Regla fija 2: el Lago no es todo Zulia (caso C04 del catálogo del propietario).
	code = replaceOnce(code, 'es una ubicacion: usa ciudad \\"zulia\\" y quitala de \\"query\\".',
		'es una ubicacion: ponla en \\"lugar\\" (\\"el lago\\") y quitala de \\"query\\"; no la cambies por \\"zulia\\".', 'regla lago');
	if (/ciudad"?\s*->|"ciudad":/.test(code)) throw new Error('quedó una instrucción de "ciudad" en el prompt');
	return code;
}

// ── Parse Intent JSON3: la guarda de «query» también conoce «lugar» ──────────────────────────────
function patchParse(code) {
	return replaceOnce(code, 'const ciudad = norm(parsed.params.ciudad);', 'const ciudad = norm(parsed.params.ciudad || parsed.params.lugar);', 'parse ciudad');
}

// ── Unwrap MCP Result: con «lugar» el Worker responde {resultados, lugar} ────────────────────────
function patchUnwrap(code) {
	code = replaceOnce(code, `let rows = [];
let toolError = null;`, `let rows = [];
let toolError = null;
let lugar = null; // TASK-0040: lugar resuelto por el Worker (modo, respaldo, opciones)`, 'unwrap vars');
	code = replaceOnce(code, `  if (Array.isArray(parsed)) {
    rows = parsed;
  } else`, `  if (Array.isArray(parsed)) {
    rows = parsed;
  } else if (parsed && Array.isArray(parsed.resultados)) {
    rows = parsed.resultados;
    lugar = parsed.lugar || null;
  } else`, 'unwrap resultados');
	return replaceOnce(code, 'return [{ json: { rows, toolError } }];', 'return [{ json: { rows, toolError, lugar } }];', 'unwrap salida');
}

// ── Format Cards2: lugar, evidencia por empresa y aviso de respaldo ──────────────────────────────
const LUGAR_FN = `
// TASK-0040: lugar resuelto por el Worker. Regiones, campos e instalaciones se prueban con las experiencias de cada
// empresa (r.lugar_evidencia); estados y ciudades, con la sede. Si el lugar dejó 0 empresas, respaldo = true.
var LUGAR = $json.lugar || null;
function lugarNombre() {
  if (!LUGAR) return '';
  // Con artículo donde el español lo pide: «la Faja Petrolífera del Orinoco», «el Lago de Maracaibo».
  var ART = { 'region:Faja': 'la ', 'region:Lago': 'el ' };
  var ns = (LUGAR.lugares || []).filter(function (l) { return l.tipo !== 'estado' || LUGAR.modo === 'sede'; }).map(function (l) { return (ART[l.id] || '') + l.nombre; });
  return txt(ns.length ? ns.join(' y ') : LUGAR.texto);
}
// «de el Lago» → «del Lago»: el artículo va en minúscula solo cuando no es parte del nombre propio («El Furrial»).
function contraer(h) { return String(h).replace(/\\bde (<strong>)?el /g, 'del $1'); }
function lugarAviso() { return contraer(lugarAvisoBase()); }
function lugarAvisoBase() {
  if (!LUGAR) return '';
  if (LUGAR.respaldo) {
    return notice(LUGAR.modo === 'experiencia'
      ? 'No encontr&eacute; empresas afiliadas con experiencias registradas en <strong>' + lugarNombre() + '</strong> para esta b&uacute;squeda, as&iacute; que te muestro las del resto del pa&iacute;s.'
      : 'No encontr&eacute; empresas afiliadas con sede en <strong>' + lugarNombre() + '</strong> para esta b&uacute;squeda, as&iacute; que te muestro las del resto del pa&iacute;s.');
  }
  if (LUGAR.como_texto) {
    return notice('No pude ubicar <strong>' + txt(LUGAR.texto) + '</strong> con seguridad en el mapa de lugares de la C&aacute;mara ni hay afiliadas con sede all&iacute;, as&iacute; que lo busqu&eacute; como texto en los perfiles.');
  }
  if (LUGAR.modo !== 'experiencia') return '';
  var grupo = (LUGAR.lugares || []).some(function (l) { return l.tipo === 'grupo'; });
  var sedes = LUGAR.estados_sede || [];
  return '<div style="' + SMALL + ';margin:0 0 8px">&#128205; Empresas con trabajos documentados en <strong>' + lugarNombre() + '</strong>'
    + (sedes.length ? ' y, marcadas aparte, las que tienen sede en ' + txt(listaY(sedes)) + ' (' + estadosDe(lugarNombre()) + '); la sede sola no prueba trabajo all&iacute;.' : '; la sede no cuenta como prueba.')
    + (grupo ? ' Si la experiencia no precisa Tierra o Lago, la marco &laquo;sin precisar&raquo;.' : '') + '</div>';
}
// Dónde: el lugar del mapa y, si la experiencia lo escribe distinto, la mención tal cual («Faja (Petrocedeño)»).
function donde(e) {
  var m = String(e.mencion || '').trim();
  if (m && m === m.toUpperCase()) m = m.toLowerCase().replace(/(^|\\s)(\\S)/g, function (x, s, c) { return s + c.toUpperCase(); });
  var plano = function (s) { return String(s).normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase(); };
  return txt(e.lugar) + (m && plano(e.lugar).indexOf(plano(m)) < 0 ? ' (' + txt(m) + ')' : '');
}
// Singular cuando la región tiene un solo estado (el Lago: Zulia).
function unEstado() { return (LUGAR && LUGAR.estados_sede || []).length === 1; }
function estadosDe(l) { return (unEstado() ? 'estado de ' : 'estados de ') + l; }
function susEstados() { return unEstado() ? 'su estado' : 'sus estados'; }
function listaY(xs) { return xs.length > 1 ? xs.slice(0, -1).join(', ') + ' o ' + xs[xs.length - 1] : (xs[0] || ''); }
function sedeLine(r) {
  var s = r.lugar_sede;
  if (!s) return '';
  return contraer(linea('&#128205; Sede', txt(s.estado) + ' (estado de ' + lugarNombre() + ')') + '<div style="' + SMALL + ';margin-top:2px">Su perfil no documenta trabajos en ' + lugarNombre() + ': aparece por su sede.</div>');
}
function lugarLine(r) {
  var e = r.lugar_evidencia;
  if (!e) return sedeLine(r);
  return '<div style="font-size:13px;color:' + DARK + ';margin-top:3px;line-height:1.45"><span style="color:' + TEXT + '">&#128205; En ' + donde(e) + ':</span> ' + calm(e.fragmento, 190) + '</div>';
}
// ── TASK-0040 (pedido del propietario, 2026-12-18): «operadores de la Faja» ───────────────────────
// Primero las operadoras verificadas (sector Operadores + experiencia que describe la operación de un campo o bloque
// del lugar), indicando cuál. Si no hay, se dice: ese espacio nunca se llena con contratistas. Después, aparte, los
// contratistas con trabajos documentados en el lugar: qué trabajo y para quién, cuando consta.
function opRow(r, idx, cuerpo) {
  var c = norm(r);
  var call = 'sendPrompt(' + JSON.stringify('dame información sobre la empresa ' + String(c.name).replace(/\\s+/g, ' ').trim() + idTag(c)) + ')';
  return '<div role="button" tabindex="0" onclick="' + esc(call) + '" onkeydown="' + esc("if(event.key==='Enter'&&event.target===this){" + call + '}') + '" '
    + 'style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:' + BG + ';border:0.5px solid ' + BORDER + ';border-radius:var(--border-radius-md);cursor:pointer">'
    + '<span style="font-size:12px;color:' + TEXT + ';min-width:18px;text-align:right;padding-top:2px">' + (idx + 1) + '</span>'
    + '<span style="flex:1;min-width:0;overflow-wrap:anywhere"><span style="font-size:14px;color:' + DARK + ';font-weight:600">' + txt(c.name) + '</span>' + voteBox(c.id) + cuerpo + '</span>'
    + '<span style="font-size:12px;color:' + GOLD + ';font-weight:500;white-space:nowrap;padding-top:2px">ver perfil &#8250;</span></div>';
}
function linea(rotulo, html) {
  return '<div style="font-size:13px;color:' + DARK + ';margin-top:3px;line-height:1.45"><span style="color:' + TEXT + '">' + rotulo + ':</span> ' + html + '</div>';
}
function seccion(titulo, html) {
  return '<div style="font-size:14px;font-weight:600;color:' + DARK + ';margin:14px 0 6px">' + titulo + '</div>' + html;
}
function renderOperadoras() {
  var ops = rows.filter(function (r) { return r.seccion === 'operadoras'; });
  var opsSede = rows.filter(function (r) { return r.seccion === 'operadoras_sede'; });
  var sedes = LUGAR.estados_sede || [];
  var cons = rows.filter(function (r) { return r.seccion === 'contratistas'; });
  var lugar = lugarNombre();
  var dir = LUGAR.operadoras_directorio || 0;
  var html = introHtml();
  if (LUGAR.modo === 'experiencia') {
    var bloqueOps;
    if (ops.length) {
      html += para(REVISE + ' y encontr&eacute; <strong>' + ops.length + ' ' + pl(ops.length, 'operadora', 'operadoras') + '</strong> con evidencia de operar en <strong>' + lugar + '</strong>.');
      bloqueOps = '<div style="display:flex;flex-direction:column;gap:6px">' + ops.map(function (r, i) {
        var e = r.lugar_evidencia;
        return opRow(r, i, linea('Opera en', donde(e)) + linea('Seg&uacute;n su perfil', calm(e.fragmento, 190)));
      }).join('') + '</div>';
    } else {
      html += para(REVISE + ' y no encontr&eacute; operadoras afiliadas con evidencia documentada de operar un campo o bloque de <strong>' + lugar + '</strong>.'
        + (opsSede.length ? ' S&iacute; hay <strong>' + opsSede.length + '</strong> ' + pl(opsSede.length, 'operadora', 'operadoras') + ' con sede en ' + susEstados() + '.' : ''));
      bloqueOps = notice(dir
        ? 'En el directorio hay ' + dir + ' ' + pl(dir, 'empresa', 'empresas') + ' del sector Operadores, pero ' + pl(dir, 'su perfil no documenta', 'sus perfiles no documentan') + ' que ' + pl(dir, 'opere', 'operen') + ' en ' + lugar + '.'
        : 'El directorio no tiene empresas afiliadas del sector Operadores.');
    }
    html += seccion('Operadoras en ' + lugar, bloqueOps);
    if (opsSede.length) {
      html += seccion('Operadoras con sede en ' + txt(listaY(sedes)) + ' (' + estadosDe(lugar) + ')',
        '<div style="' + SMALL + ';margin:0 0 6px">Son del sector Operadores y tienen su sede en ' + (unEstado() ? 'ese estado' : 'esos estados') + '; la sede sola no prueba que operen en ' + lugar + '.</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px">' + opsSede.map(function (r, i) {
          var c = norm(r), e = r.lugar_evidencia;
          return opRow(r, i, linea('Sede', txt([c.ciudad, c.estado].filter(Boolean).join(', ')))
            + (e ? linea('Trabajo documentado', calm(e.fragmento, 170)) + linea('D&oacute;nde', donde(e)) + (e.cliente ? linea('Para', txt(e.cliente)) : '') : ''));
        }).join('') + '</div>');
    }
    if (cons.length) {
      var total = LUGAR.contratistas_total || cons.length;
      html += seccion('Contratistas con trabajos documentados en ' + lugar,
        '<div style="' + SMALL + ';margin:0 0 6px">No son operadoras: son empresas que han trabajado all&iacute;' + (total > cons.length ? ' (te muestro ' + cons.length + ' de ' + total + ')' : '') + '. Toca una empresa para ver su perfil.</div>'
        + '<div style="display:flex;flex-direction:column;gap:6px">' + cons.map(function (r, i) {
          var e = r.lugar_evidencia;
          return opRow(r, i, linea('Trabajo', calm(e.fragmento, 190)) + linea('D&oacute;nde', donde(e)) + (e.cliente ? linea('Para', txt(e.cliente)) : ''));
        }).join('') + '</div>');
    }
    html += '<div style="' + SMALL + ';margin-top:10px">La evidencia sale de las experiencias registradas en el perfil de cada empresa; la sede no cuenta como prueba.</div>';
  } else {
    // Estado o ciudad: operadoras con sede allí; si no hay, las del sector en todo el directorio.
    html += LUGAR.respaldo
      ? para(REVISE + ' y no encontr&eacute; operadoras afiliadas con sede en <strong>' + lugar + '</strong>. Estas son las ' + ops.length + ' del sector Operadores en todo el directorio:')
      : para(REVISE + ' y encontr&eacute; <strong>' + ops.length + ' ' + pl(ops.length, 'operadora', 'operadoras') + '</strong> con sede en <strong>' + lugar + '</strong>:');
    html += '<div style="display:flex;flex-direction:column;gap:6px">' + ops.map(function (r, i) {
      var c = norm(r);
      return opRow(r, i, c.ciudad || c.estado ? linea('Sede', txt([c.ciudad, c.estado].filter(Boolean).join(', '))) : '');
    }).join('') + '</div>';
  }
  return '<div style="font-family:var(--font-sans);max-width:680px">' + html + suggestions() + resultVote() + '</div>';
}
// Búsqueda solo por lugar («quién ha trabajado en El Furrial»): una lista con el trabajo y el cliente de cada empresa.
function renderSoloLugar() {
  var lugar = lugarNombre();
  var n = rows.length;
  var nT = rows.filter(function (r) { return r.lugar_evidencia; }).length, nS = n - nT;
  var html = introHtml() + para(REVISE + ' y encontr&eacute; <strong>' + nT + ' ' + pl(nT, 'empresa', 'empresas') + '</strong> con trabajos documentados en <strong>' + lugar + '</strong>'
    + (nS ? ' y <strong>' + nS + '</strong> con sede en ' + susEstados() : '') + '. <span style="' + SMALL + '">Toca una empresa para ver su perfil.</span>');
  var grupo = (LUGAR.lugares || []).some(function (l) { return l.tipo === 'grupo'; });
  if (grupo) html += '<div style="' + SMALL + ';margin:0 0 6px">Si la experiencia no precisa Tierra o Lago, la marco &laquo;sin precisar&raquo;.</div>';
  var conTrabajo = rows.filter(function (r) { return r.lugar_evidencia; });
  var soloSede = rows.filter(function (r) { return !r.lugar_evidencia && r.lugar_sede; });
  html += '<div style="display:flex;flex-direction:column;gap:6px">' + conTrabajo.map(function (r, i) {
    var e = r.lugar_evidencia;
    return opRow(r, i, linea('Trabajo', calm(e.fragmento, 190)) + linea('D&oacute;nde', donde(e)) + (e.cliente ? linea('Para', txt(e.cliente)) : ''));
  }).join('') + '</div>';
  if (soloSede.length) {
    html += seccion('Con sede en ' + txt(listaY(LUGAR.estados_sede || [])) + ' (' + estadosDe(lugar) + ')',
      '<div style="' + SMALL + ';margin:0 0 6px">Sus perfiles no documentan trabajos en ' + lugar + ': aparecen por su sede.</div>'
      + '<div style="display:flex;flex-direction:column;gap:6px">' + soloSede.map(function (r, i) {
        var c = norm(r);
        return opRow(r, conTrabajo.length + i, linea('Sede', txt([c.ciudad, c.estado].filter(Boolean).join(', '))));
      }).join('') + '</div>');
  }
  html += '<div style="' + SMALL + ';margin-top:10px">La evidencia sale de las experiencias registradas en el perfil de cada empresa; la sede no cuenta como prueba. ' + EXP_NOTE + '</div>';
  return '<div style="font-family:var(--font-sans);max-width:680px">' + html + suggestions() + resultVote() + '</div>';
}
`;
function patchCards(code) {
	code = replaceOnce(code, 'var VOZ = parseNode.voz || {};', 'var VOZ = parseNode.voz || {};' + LUGAR_FN, 'cards lugar fn');
	code = replaceOnce(code, `  if (vista === 'cap') {
    body = capLine(capsOf(r)[0]) + expHint(r);
  } else {
    body = expLine((r.experiencias_relacionadas || [])[0], true)
      + (vista`, `  var primera = (r.experiencias_relacionadas || [])[0];
  var mismaExp = r.lugar_evidencia && primera && primera.experiencia_id === r.lugar_evidencia.experiencia_id;
  if (vista === 'cap') {
    body = capLine(capsOf(r)[0]) + lugarLine(r) + expHint(r);
  } else {
    body = (mismaExp ? lugarLine(r) : expLine(primera, true) + lugarLine(r))
      + (vista`, 'cards fila');
	code = replaceOnce(code, `  var head = introHtml() + para(lead + ' <span style="' + SMALL + '">Toca una empresa para ver su perfil.</span>');`,
		`  // TASK-0040: búsqueda solo por lugar (sin texto libre): el encabezado habla del lugar.
  var soloLugar = LUGAR && LUGAR.modo === 'experiencia' && !LUGAR.respaldo && !(parseNode.params && parseNode.params.query);
  if (soloLugar) {
    lead = REVISE + ' y encontr&eacute; <strong>' + nExp + ' ' + pl(nExp, 'empresa', 'empresas') + '</strong> con experiencias registradas en <strong>' + lugarNombre() + '</strong>.';
  }
  var head = introHtml() + (soloLugar ? '' : lugarAviso()) + para(lead + ' <span style="' + SMALL + '">Toca una empresa para ver su perfil.</span>');`, 'cards head');
	code = replaceOnce(code, `  output = '<div style="font-family:var(--font-sans);max-width:680px">' + introHtml() + para(headerHtml) + '<div style="display:flex;flex-direction:column;gap:6px">' + rowsHtml`,
		`  output = '<div style="font-family:var(--font-sans);max-width:680px">' + introHtml() + lugarAviso() + para(headerHtml) + '<div style="display:flex;flex-direction:column;gap:6px">' + rowsHtml`, 'cards lista');
	code = replaceOnce(code, `if (!isFullCard && GROUPED) {`, `if (!isFullCard && LUGAR && LUGAR.rol === 'operadoras') {
  output = contraer(renderOperadoras());
} else if (!isFullCard && LUGAR && LUGAR.modo === 'experiencia' && !LUGAR.respaldo && !(parseNode.params && parseNode.params.query) && rows.every(function (r) { return r.lugar_evidencia || r.lugar_sede; })) {
  output = contraer(renderSoloLugar());
} else if (!isFullCard && GROUPED) {`, 'cards operadoras');
	return code;
}

// ── Sin resultados: lugar ambiguo, pendiente o sin evidencia ─────────────────────────────────────
function patchSinResultados(code) {
	code = replaceOnce(code, `let inner;
if (isCompany && term) {`, `// TASK-0040: lugar resuelto por el Worker (ambiguo, pendiente o sin empresas con evidencia).
const lugar = $('Unwrap MCP Result').first().json.lugar || null;
const query = parse.params && parse.params.query ? String(parse.params.query) : '';
const OPCION = (o) => o.id.startsWith('estado:') ? 'el estado ' + o.nombre.replace(/^Estado /, '')
  : o.id.startsWith('area:') ? 'el bloque ' + o.nombre.replace(/^Área /, '').replace(/ \\(Faja\\)$/, '')
  : o.nombre;
const boton = (texto) => '<button type="button" onclick="' + esc('sendPrompt(' + JSON.stringify(texto) + ')') + '" style="border:0.5px solid ' + GOLD + ';background:#fff;border-radius:16px;padding:5px 12px;font-size:13px;cursor:pointer;margin:0 6px 6px 0">' + esc(texto) + '</button>';
const nombreLugar = lugar ? ((lugar.lugares || []).map((l) => l.nombre).join(' y ') || lugar.texto) : '';

let inner;
if (lugar && lugar.modo === 'ambiguo' && lugar.ambiguos && lugar.ambiguos.length) {
  const a = lugar.ambiguos[0];
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128205; ¿A qué lugar te refieres?</div>'
    + '<div style="color:#444;margin-bottom:10px"><strong>' + esc(a.texto.replace(/\\b\\w/g, (c) => c.toUpperCase())) + '</strong> puede ser más de un lugar. Elige uno y lo busco:</div>'
    + '<div>' + a.opciones.map((o) => boton(((query ? query + ' en ' : 'empresas en ') + OPCION(o)).trim())).join('') + '</div>';
} else if (lugar && lugar.modo === 'pendiente') {
  const nota = (lugar.lugares || []).map((l) => l.nota).filter(Boolean).join(' ');
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128205; Lugar por precisar</div>'
    + '<div style="color:#444;margin-bottom:8px">Todavía no tengo delimitado <strong>' + esc(nombreLugar) + '</strong> en el mapa de lugares de la Cámara' + (nota ? ' (' + esc(nota) + ')' : '') + ', así que no puedo afirmar quién ha trabajado allí.</div>'
    + '<div style="color:#444;margin-bottom:10px">Si quieres, búscalo por la zona:</div>'
    + '<div>' + boton((query ? query + ' en ' : 'empresas en ') + 'la faja') + boton((query ? query + ' en ' : 'empresas en ') + 'el bloque junin') + '</div>';
} else if (lugar && lugar.modo === 'experiencia' && (lugar.empresas_con_evidencia === 0 || lugar.rol === 'operadoras')) {
  inner = '<div style="font-weight:700;font-size:15px;color:#1a1a2e;margin-bottom:10px">&#128205; Sin experiencias registradas en ese lugar</div>'
    + '<div style="color:#444;margin-bottom:10px">Revisé el directorio y '
    + (lugar.rol === 'operadoras' ? 'no encontré operadoras ni contratistas afiliados con trabajos documentados' : 'ninguna empresa afiliada tiene experiencias registradas')
    + ' en <strong>' + esc(nombreLugar) + '</strong>. Esto no significa que nadie haya trabajado allí: solo que no figura en los perfiles. Prueba con la región o con un campo cercano.</div>'
    + contacto;
} else if (isCompany && term) {`, 'sin resultados lugar');
	return code;
}

let name = raw.name;
let hookPath = node('Webhook1').parameters.path;
if (variant === 'T40') {
	const bsp = node('Build System Prompt');
	bsp.parameters.jsCode = patchPrompt(bsp.parameters.jsCode);
	const parse = node('Parse Intent JSON3');
	parse.parameters.jsCode = patchParse(parse.parameters.jsCode);
	const unwrap = node('Unwrap MCP Result');
	unwrap.parameters.jsCode = patchUnwrap(unwrap.parameters.jsCode);
	const cards = node('Format Cards2');
	cards.parameters.jsCode = patchCards(cards.parameters.jsCode);
	const sr = node('Code in JavaScript1');
	sr.parameters.jsCode = patchSinResultados(sr.parameters.jsCode);
	const log = node('Build Search Log');
	log.parameters.jsCode = replaceOnce(log.parameters.jsCode, "const FLOW_REVISION = 'T30-B r2 + T32-ficha-id';", "const FLOW_REVISION = 'T30-B r2 + T32-ficha-id + T40-lugar';", 'revision');
	// Los nodos de código deben seguir siendo JS válido (cuerpo de función async, como en n8n).
	for (const n of [bsp, parse, unwrap, cards, sr, log]) new Function('$', '$input', '$json', '$execution', 'return (async () => {' + n.parameters.jsCode + '\n})');
}
if (mode === 'copy') {
	const hook = node('Webhook1');
	hook.parameters.path = crypto.randomUUID();
	hook.webhookId = crypto.randomUUID();
	hookPath = hook.parameters.path;
	node('Log Search').disabled = true;
	node("Call 'CIRA_log'").disabled = true;
	if (process.env.WORKER_URL) {
		if (!/^https:\/\/[\w.-]+\.workers\.dev\/mcp$/.test(process.env.WORKER_URL)) throw new Error('WORKER_URL inválida');
		node('Call MCP Empresas').parameters.url = process.env.WORKER_URL;
	}
	for (const x of w.nodes) if (x.id) x.id = crypto.randomUUID();
	name = `[PRUEBA TASK-0040] CIRA ${variant}`;
}
const settings = mode === 'live' ? (raw.settings ?? { executionOrder: 'v1' }) : { executionOrder: 'v1' };
const body = { name, nodes: w.nodes, connections: w.connections, settings };
fs.writeFileSync(out, JSON.stringify(body));
fs.writeFileSync(out + '.webhook_path.txt', hookPath);
console.log('ok', variant, mode, name, 'nodos', w.nodes.length);
