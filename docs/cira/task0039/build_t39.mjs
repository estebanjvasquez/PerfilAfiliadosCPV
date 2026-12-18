// TASK-0039: arma la variante de CIRA con voz más cálida (A: plantilla; B: intro/tema/enfoque/sugerencias del agente).
// Parte del respaldo del flujo de CIRA Test (zbVLoCdR09IA9yQK), que vive FUERA del repo (contiene el prompt completo y
// el nodo «Admin Password»). La salida también contiene el flujo completo: se escribe FUERA del repo.
//
// Uso: node build_t39.mjs <respaldo.json> <V0|A|T39|P> <copy|live> <salida.json>
//   V0    línea base sin cambios
//   A     solo la capa A: plantilla, mensajes sin resultados y tono del texto libre (prompt sin voseo); el JSON de
//         búsqueda del agente no cambia y la plantilla usa su propio encabezado (sin intro ni sugerencias)
//   T39   A + B (el agente redacta intro, tema, enfoque y sugerencias en la misma llamada: +0,7–0,9 s, no publicada)
//   P     A + B en paralelo: la voz la redacta un flujo corto aparte (build_voz.mjs), en el mismo nodo HTTP que la
//         búsqueda; requiere VOZ_URL=<URL del webhook de la voz>
//   copy  copia aislada: otro nombre y webhook, `Log Search` y `Call 'CIRA_log'` desactivados, ids de nodo nuevos
//   live  mismo flujo (ids, webhook y registro intactos), listo para PUT en zbVLoCdR09IA9yQK
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [src, variant, mode, out] = process.argv.slice(2);
if (!(['V0', 'A', 'T39'].includes(variant) || /^P(-\w+)?$/.test(variant)) || !['copy', 'live'].includes(mode)) throw new Error('uso: <respaldo> <V0|A|T39|P> <copy|live> <salida>');
const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
const w = raw.activeVersion ?? raw;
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

// ── B: prompt ────────────────────────────────────────────────────────────────────────────────────
// El prompt es un template literal de JS: nada de comillas invertidas ni ${ en los textos agregados.
const TONO = `

== TONO Y VOZ (TASK-0039) ==
Hablas como alguien de la Camara Petrolera de Venezuela que conoce la industria: calido, cercano y
profesional, como en una buena conversacion. Espanol neutro (venezolano) y tuteo ("tu"); NUNCA voseo
("vos", "podes", "queres", "elegis"). En tus respuestas de TEXTO (saludo, aclaracion, temas que
gestiona la Camara, rechazo cortes): 1 a 3 frases claras, con tildes y signos de apertura (¿ ¡),
sin jerga interna del sistema (nunca digas "query", "tool", "JSON", "puntaje" ni "base de datos"),
y cierra ofreciendo el siguiente paso. Tu foco es SIEMPRE el directorio de empresas afiliadas a la
Camara: no des listas de empresas de memoria ni respondas cultura general.`;

const CAMPOS = `

== CAMPOS DE CONVERSACION DEL JSON (TASK-0039) ==
En TODO JSON de "search_empresas" incluye SIEMPRE estos cuatro campos (en "get_empresa", omitelos).
No cambian la busqueda: solo dan voz a la respuesta que vera el usuario.
  - "tema": solo el objeto de la busqueda, frase corta con tildes, tal como se leeria despues de
    "relacionadas con", sin "empresas", "experiencia" ni "que operan en" (ej. "la Faja Petrolífera
    del Orinoco", "transporte de gandolas", "construcción en Maracaibo", "operaciones costa afuera").
  - "enfoque": "experiencia" si el usuario pregunta DONDE operan o han trabajado las empresas, o por
    proyectos u obras en una zona, campo o cliente ("operan en", "trabajan en", "han trabajado en",
    "con experiencia en", "proyectos en"); "capacidad" en cualquier otro caso (lo que ofrecen).
  - "intro": UNA sola frase (maximo 130 caracteres), con tildes, que abre la respuesta con calidez y
    profesionalismo: un dato de contexto general y seguro sobre el tema (que es, para que sirve o
    donde esta) o, si no lo hay, un reconocimiento breve de la necesidad. No digas que revisaste el
    directorio: el sistema lo agrega. Reglas estrictas: NUNCA nombres de empresas, marcas, operadoras
    ni empresas mixtas; NUNCA digitos, cifras, cantidades, fechas ni porcentajes; NUNCA anticipes
    cuantas empresas hay ni afirmes que las hay; no empieces con "Hola" ni te presentes; sin comillas
    dobles dentro del texto. Las empresas y los conteos los agrega el sistema con los datos reales.
  - "sugerencias": hasta 2 busquedas de seguimiento (2 a 5 palabras cada una), escritas como las
    escribiria el usuario, que afinen la misma necesidad (un servicio mas puntual o una zona). Nunca
    nombres de empresas. Si no hay una buena sugerencia, usa [].`;

// Ejemplos de búsqueda: los mismos params de siempre, con los campos nuevos al final.
const EJEMPLOS = [
	['"humanSummary":"Construccion en Maracaibo"}', '"humanSummary":"Construccion en Maracaibo","tema":"construcción en Maracaibo","enfoque":"capacidad","intro":"Con gusto te ayudo a ubicar empresas de construcción en Maracaibo.","sugerencias":["construcción de locaciones en zulia","mantenimiento de instalaciones en maracaibo"]}'],
	['"humanSummary":"Servicio de movimiento de tierra"}', '"humanSummary":"Servicio de movimiento de tierra","tema":"movimiento de tierra","enfoque":"capacidad","intro":"El movimiento de tierra es clave para preparar locaciones, vías de acceso y obras civiles.","sugerencias":["alquiler de maquinaria pesada","construcción de locaciones"]}'],
	['"humanSummary":"Sector Servicios a Pozos"}', '"humanSummary":"Sector Servicios a Pozos","tema":"servicios a pozos","enfoque":"capacidad","intro":"Servicios a pozos abarca desde la perforación y el reacondicionamiento hasta la evaluación de pozos.","sugerencias":["reacondicionamiento de pozos","registros eléctricos de pozos"]}'],
	['"humanSummary":"Empresas de servicios legales / abogados"}', '"humanSummary":"Empresas de servicios legales / abogados","tema":"servicios legales","enfoque":"capacidad","intro":"Claro, te ayudo a ubicar asesoría legal entre las afiliadas de la Cámara.","sugerencias":["asesoría legal en hidrocarburos","abogados en caracas"]}'],
	['"humanSummary":"Guayas (cables de acero)"}', '"humanSummary":"Guayas (cables de acero)","tema":"guayas (cables de acero)","enfoque":"capacidad","intro":"Las guayas o cables de acero se usan en izamiento, taladros y operaciones de pozo.","sugerencias":["guaya eléctrica","inspección de guayas"]}'],
];
// Voseo del prompt base → tuteo (texto ASCII, como el resto del prompt).
const DEVOSEO = [
	['(elegis UNA por busqueda)', '(eliges UNA por busqueda)'],
	['armes el OR vos, la tool', 'armes el OR tu, la tool'],
	['Podes combinar varios', 'Puedes combinar varios'],
	['sin normalizar vos (la tool', 'sin normalizarlo tu (la tool'],
	['la seguis haciendo con', 'la sigues haciendo con'],
	['con tu JSON: vos NO las\nllamas directamente', 'con tu JSON: tu NO las\nllamas directamente'],
	['solo porque a vos, con tu', 'solo porque a ti, con tu'],
	['NO la declines aca -', 'NO la declines aqui -'],
	['y segui el proceso de', 'y sigue el proceso de'],
];
const TEXTOS = [
	['Usuario: soldar tuberias de plastico para agua potable\nRespuesta: Para orientar bien la busqueda: es un servicio para una instalacion de la industria petrolera o energetica, o es una obra de plomeria general?',
		'Usuario: soldar tuberias de plastico para agua potable\nRespuesta: Para orientarte bien: ¿es un servicio para una instalación de la industria petrolera o energética, o una obra de plomería general?'],
	['Usuario: hola\nRespuesta: Hola! Soy el asistente de CIRA. Que tipo de empresa o servicio estas buscando? Puedo buscar por sector, servicio, ciudad, nombre o RIF.',
		'Usuario: hola\nRespuesta: ¡Hola! Soy CIRA, asistente virtual de la Cámara Petrolera de Venezuela. ¿Qué empresa, producto o servicio estás buscando? Puedo ayudarte por servicio, sector, ciudad, nombre o RIF.'],
	['  Responde en texto amigable. Pregunta que sector, servicio, empresa o ciudad busca.',
		'  Responde en texto calido y breve (ver TONO Y VOZ). Pregunta que sector, servicio, empresa o ciudad busca.'],
];

function patchPrompt({ campos = true } = {}) {
	const n = node('Build System Prompt');
	let c = n.parameters.jsCode;
	c = replaceOnce(c, 'Ayudas a los usuarios a encontrar empresas afiliadas en nuestra base de datos.',
		'Ayudas a los usuarios a encontrar empresas afiliadas en nuestra base de datos.' + TONO, 'tono');
	for (const [a, b] of DEVOSEO) c = replaceOnce(c, a, b, 'voseo ' + a);
	for (const [a, b] of TEXTOS) c = replaceOnce(c, a, b, 'texto ' + a.slice(0, 30));
	if (campos) c = replaceOnce(c, '"humanSummary":"<descripcion breve>"}',
		'"humanSummary":"<descripcion breve>","tema":"<frase corta con tildes>","enfoque":"<capacidad|experiencia>","intro":"<1 o 2 frases>","sugerencias":["<busqueda>","<busqueda>"]}' + CAMPOS, 'formato');
	if (campos) for (const [a, b] of EJEMPLOS) c = replaceOnce(c, a, b, 'ejemplo ' + a.slice(0, 40));
	c = replaceOnce(c, "promptVersion: 'TASK-0013-step1-v2+explain+votos+T32-v1b'", "promptVersion: 'TASK-0013-step1-v2+explain+votos+T32-v1b+T39-" + (campos ? 'voz' : 'A') + "'", 'promptVersion');
	n.parameters.jsCode = c;
}

// ── B: parseo ────────────────────────────────────────────────────────────────────────────────────
// Los campos de voz no tocan params. Se validan aquí; lo que no pasa, se descarta y la plantilla usa su texto.
const VOZ_FN = `
// TASK-0039: campos de voz del agente (tema, enfoque, intro, sugerencias). No cambian la búsqueda.
// Operadoras y empresas mixtas que el modelo podría nombrar de memoria (la intro nunca nombra empresas).
const OPERADORAS = /\\b(pdvsa|chevron|repsol|eni|cnpc|rosneft|roszarubezhneft|equinor|statoil|total(energies)?|shell|ongc|exxon\\w*|conoco\\w*|halliburton|schlumberger|slb|weatherford|baker hughes|petropiar|petromonagas|petrocede[ñn]o|petrosanf[eé]lix|sinovensa|petromiranda|petroj[uú]n[ií]n|petrocarabobo|petroindependencia|petrobosc[aá]n|petroquiriquire|petroz[aá]mora|petroperij[aá]|petrourdaneta|petrowarao)\\b/i;
function vozDelAgente(p) {
  const s = (v, max) => (typeof v === 'string' ? v.replace(/[\\n\\r\\t]+/g, ' ').replace(/\\s+/g, ' ').trim() : '').slice(0, max);
  const out = { tema: null, enfoque: 'capacidad', intro: null, introDescartada: null, sugerencias: [] };
  if (!p || p.tool !== 'search_empresas') return out;
  const tema = s(p.tema, 90);
  if (tema && !/[<>{}]/.test(tema)) out.tema = tema;
  if (String(p.enfoque || '').toLowerCase().trim() === 'experiencia') out.enfoque = 'experiencia';
  const intro = s(p.intro, 400);
  if (intro) {
    // Rechazo: muy larga, dígitos, marcado, comillas, saludo, o una palabra de 4+ letras en MAYÚSCULAS (nombres de empresas).
    const motivo = intro.length > 200 ? 'larga' : /\\d/.test(intro) ? 'digitos' : /[<>{}"\\u201c\\u201d]/.test(intro) ? 'marcado'
      : /^\\s*[¡!]?\\s*hola\\b/i.test(intro) ? 'saludo' : /\\b[A-ZÁÉÍÓÚÑ]{4,}\\b/.test(intro) ? 'mayusculas'
      : /\\b(C\\.?\\s?A\\.?|S\\.?\\s?A\\.?|S\\.?R\\.?L\\.?)(?=[\\s,.;]|$)/.test(intro) ? 'sufijo_legal'
      : OPERADORAS.test(intro) ? 'operadora' : null;
    if (motivo) out.introDescartada = motivo; else out.intro = intro;
  }
  if (Array.isArray(p.sugerencias)) {
    out.sugerencias = p.sugerencias.map((x) => s(x, 70)).filter((x) => {
      const n = x.split(' ').length;
      return x && n >= 1 && n <= 8 && !/[<>{}"\\u201c\\u201d]/.test(x) && !/\\b(C\\.?\\s?A\\.?|S\\.?\\s?A\\.?)$/.test(x) && !/\\b[A-ZÁÉÍÓÚÑ]{4,}\\b/.test(x);
    }).slice(0, 2);
  }
  return out;
}
`;
function patchParse() {
	const n = node('Parse Intent JSON3');
	let c = n.parameters.jsCode;
	c = VOZ_FN + c;
	// El extractor de respaldo (JSON roto) conoce solo los campos de siempre: sin voz, la plantilla usa su texto.
	c = replaceOnce(c, "      humanSummary: (parsed.humanSummary || 'Búsqueda de empresas').replace(/[\\n\\r]/g, '').trim()\n    }",
		"      humanSummary: (parsed.humanSummary || 'Búsqueda de empresas').replace(/[\\n\\r]/g, '').trim(),\n      voz: vozDelAgente(parsed)\n    }", 'salida del parseo');
	n.parameters.jsCode = c;
}

// ── A: plantilla y mensajes sin resultados ───────────────────────────────────────────────────────
function patchTemplates() {
	node('Format Cards2').parameters.jsCode = fs.readFileSync(path.join(here, 'format_cards2_t39.js'), 'utf8');
	node('Code in JavaScript1').parameters.jsCode = fs.readFileSync(path.join(here, 'sin_resultados_t39.js'), 'utf8');
}

// ── B en paralelo (P): la voz es otro ítem del mismo nodo HTTP que la búsqueda ─────────────────────
// n8n ejecuta los nodos de uno en uno, pero el nodo HTTP envía a la vez las peticiones de todos sus ítems.
// n8n no acepta la autenticación por ítem: la credencial del Worker viaja también en la petición de la voz. Por eso la
// voz se llama por la red interna del servidor (VOZ_URL = http://127.0.0.1:5678/webhook/...), su flujo no guarda
// ejecuciones y solo atiende peticiones locales (build_voz.mjs).
const PREPARAR = (url) => `// TASK-0039: un ítem para la voz (flujo corto aparte) y otro para la búsqueda; el nodo HTTP los envía a la vez.
const p = $input.first().json;
const items = [];
if (p.tool === 'search_empresas') {
  const pre = $('Pre-Procesing3').first().json;
  items.push({ json: { _voz: { url: ${JSON.stringify(url)}, body: { consulta: pre.chatInput, resumen: p.humanSummary, tipo: p.queryIntent } } }, pairedItem: { item: 0 } });
}
items.push({ json: p, pairedItem: { item: 0 } });
return items;`;
const SEPARAR = VOZ_FN + `
// TASK-0039: separa la respuesta de la búsqueda (sigue al flujo de siempre) y la voz validada (la usa Format Cards2).
const conVoz = $('Preparar voz').all().length === 2;
const items = $input.all();
const search = items[conVoz ? 1 : 0];
// Si la búsqueda falla, el flujo falla como antes (el nodo HTTP sigue solo para no perder la búsqueda si falla la voz).
if (!search || search.json.error) throw new Error('Búsqueda en el Worker: ' + (search && search.json.error ? (search.json.error.message || 'error') : 'sin respuesta'));
let voz = null;
const info = { conVoz };
if (conVoz) {
  try {
    const v = items[0].json;
    if (v.error) throw new Error('llamada a la voz');
    const r = typeof v.data === 'string' ? JSON.parse(v.data) : v.data;
    Object.assign(info, { auth: r.auth, tokens: r.tokens, razonamiento: r.razonamiento, error: r.error });
    if (r.content) voz = vozDelAgente(Object.assign({}, JSON.parse(r.content), { tool: 'search_empresas' }));
  } catch (e) {
    info.error = info.error || String(e.message || e).slice(0, 80);
  }
}
return [{ json: Object.assign({}, search.json, { _voz: voz, _vozInfo: info }), pairedItem: { item: conVoz ? 1 : 0 } }];`;
function patchParallel(vozUrl) {
	if (!/^https?:\/\/\S+\/webhook\/[0-9a-f-]{36}$/.test(vozUrl || '')) throw new Error('VOZ_URL: falta la URL del webhook de la voz');
	const call = node('Call MCP Empresas');
	const p = call.parameters;
	const workerUrl = String(p.url).replace(/^=/, '');
	if (/\{\{/.test(workerUrl)) throw new Error('la URL del Worker ya es una expresión');
	p.url = `={{ $json._voz ? $json._voz.url : ${JSON.stringify(workerUrl)} }}`;
	p.jsonBody = replaceOnce(p.jsonBody, '={{ JSON.stringify(', '={{ $json._voz ? JSON.stringify($json._voz.body) : JSON.stringify(', 'cuerpo de la búsqueda');
	call.onError = 'continueRegularOutput';
	const [x, y] = call.position;
	w.nodes.push({ id: crypto.randomUUID(), name: 'Preparar voz', type: 'n8n-nodes-base.code', typeVersion: 2, position: [x - 200, y + 160], parameters: { jsCode: PREPARAR(vozUrl) } });
	w.nodes.push({ id: crypto.randomUUID(), name: 'Separar voz', type: 'n8n-nodes-base.code', typeVersion: 2, position: [x + 200, y + 160], parameters: { jsCode: SEPARAR } });
	const c = w.connections;
	const ready = c['Is Search Ready?3'].main[0];
	if (ready.length !== 1 || ready[0].node !== 'Call MCP Empresas') throw new Error('conexión inesperada en Is Search Ready?3');
	ready[0] = { node: 'Preparar voz', type: 'main', index: 0 };
	c['Preparar voz'] = { main: [[{ node: 'Call MCP Empresas', type: 'main', index: 0 }]] };
	c['Separar voz'] = c['Call MCP Empresas'];
	c['Call MCP Empresas'] = { main: [[{ node: 'Separar voz', type: 'main', index: 0 }]] };
	const fc = node('Format Cards2');
	fc.parameters.jsCode = replaceOnce(fc.parameters.jsCode, 'var VOZ = parseNode.voz || {};',
		"var VOZ = (function () { try { var v = $('Separar voz').first().json._voz; if (v) return v; } catch (e) {} return parseNode.voz || {}; })();", 'voz en la plantilla');
}

if (variant.startsWith('P')) { // P, P-mini, P-nano...: el modelo de la voz lo fija su flujo (build_voz.mjs)
	patchPrompt({ campos: false });
	patchParse();
	patchTemplates();
	patchParallel(process.env.VOZ_URL);
} else if (variant === 'T39') {
	patchPrompt();
	patchParse();
	patchTemplates();
} else if (variant === 'A') {
	// El parseo queda listo para recibir los campos de voz (B), pero el agente no los genera: la plantilla usa su texto.
	patchPrompt({ campos: false });
	patchParse();
	patchTemplates();
}

let name = raw.name ?? w.name;
let hookPath = node('Webhook1').parameters.path;
if (mode === 'copy') {
	const hook = node('Webhook1');
	hook.parameters.path = crypto.randomUUID();
	hook.webhookId = crypto.randomUUID();
	hookPath = hook.parameters.path;
	node('Log Search').disabled = true;
	node("Call 'CIRA_log'").disabled = true;
	for (const x of w.nodes) if (x.id) x.id = crypto.randomUUID();
	name = `[PRUEBA TASK-0039] CIRA ${variant}`;
}
const settings = mode === 'live' ? (raw.settings ?? { executionOrder: 'v1' }) : { executionOrder: 'v1' };
const body = { name, nodes: w.nodes, connections: w.connections, settings };
fs.writeFileSync(out, JSON.stringify(body));
fs.writeFileSync(out + '.webhook_path.txt', hookPath);
console.log('ok', variant, mode, name, 'nodos', w.nodes.length);
