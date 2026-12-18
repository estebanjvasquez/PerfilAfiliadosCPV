// TASK-0039 (B en paralelo): arma el flujo corto que redacta la voz de CIRA (tema, enfoque, intro, sugerencias).
// El flujo de CIRA Test lo llama en el mismo nodo HTTP que la búsqueda del Worker, como otro ítem: n8n envía las dos
// peticiones a la vez, así que la voz no suma tiempo mientras tarde menos que la búsqueda.
// La credencial de OpenAI se copia por referencia del respaldo (el secreto nunca sale de n8n). La salida va FUERA del
// repo porque contiene la ruta del webhook.
//
// Uso: node build_voz.mjs <respaldo de zbVLoCdR09IA9yQK> <copy|live> <salida.json>
//   VOZ_MODEL=gpt-5.4-mini  modelo de la voz (por omisión, el del agente)
//   VOZ_EXTRA='{...}'  parámetros de la llamada al modelo (por omisión, sin razonamiento: {"reasoning_effort":"none"})
// Seguridad: el nodo HTTP de CIRA Test envía la credencial del Worker en todos sus ítems (n8n no permite elegirla por
// ítem). Por eso este flujo solo atiende peticiones locales (Host 127.0.0.1 o localhost), no guarda ejecuciones (las
// cabeceras no quedan escritas) y no reenvía ni devuelve esa cabecera: solo informa si llegó (booleano).
import fs from 'node:fs';
import crypto from 'node:crypto';

const [src, mode, out] = process.argv.slice(2);
if (!['copy', 'live'].includes(mode)) throw new Error('uso: <respaldo> <copy|live> <salida>');
const raw = JSON.parse(fs.readFileSync(src, 'utf8'));
const w = raw.activeVersion ?? raw;
const model = w.nodes.find((n) => n.name === 'OpenAI Chat Model');
if (!model?.credentials?.openAiApi) throw new Error('el respaldo no trae la credencial de OpenAI del agente');
const MODEL = process.env.VOZ_MODEL || model.parameters.model.value; // VOZ_MODEL: otro modelo solo para la voz
const EXTRA = JSON.parse(process.env.VOZ_EXTRA || '{"reasoning_effort":"none"}');

const SYS = `Eres CIRA, asistente virtual de la Cámara Petrolera de Venezuela. El usuario acaba de buscar en el directorio de empresas afiliadas a la Cámara. El sistema mostrará las empresas reales y sus conteos; tu único trabajo es redactar la apertura de esa respuesta.

Recibes un JSON con "consulta" (lo que escribió el usuario), "resumen" (la búsqueda que se ejecutó) y "tipo". Responde SOLO un objeto JSON con estos cuatro campos:
- "tema": solo el objeto de la búsqueda, frase corta con tildes, tal como se leería después de "relacionadas con"; sin "empresas", "experiencia" ni "que operan en". Ejemplos: "la Faja Petrolífera del Orinoco", "transporte de gandolas", "construcción en Maracaibo", "operaciones costa afuera".
- "enfoque": "experiencia" si el usuario pregunta dónde operan o han trabajado las empresas, o por proyectos u obras en una zona, campo o cliente ("operan en", "trabajan en", "han trabajado en", "con experiencia en", "proyectos en"); "capacidad" en cualquier otro caso (lo que ofrecen).
- "intro": UNA frase (máximo 130 caracteres), cálida y profesional, con un dato de contexto general y seguro sobre el tema (qué es, para qué sirve o dónde está) o, si no lo hay, un reconocimiento breve de la necesidad. No digas que revisaste el directorio: el sistema lo agrega. NUNCA nombres de empresas, marcas, operadoras ni empresas mixtas; NUNCA dígitos, cifras, fechas ni porcentajes; no anticipes cuántas empresas hay ni afirmes que las hay; no empieces con "Hola" ni te presentes; sin comillas dentro del texto.
- "sugerencias": hasta 2 búsquedas de seguimiento (2 a 5 palabras cada una), escritas como las escribiría el usuario, que afinen la misma necesidad (un servicio más puntual o una zona). Nunca nombres de empresas. Si no hay una buena, usa [].

Español neutro (venezolano) y tuteo; nunca voseo. Sin jerga interna ("query", "tool", "JSON", "puntaje", "base de datos").

Ejemplos:
{"consulta":"necesito saber que empresas operan en la faja del orinoco","resumen":"Empresas que operan en la Faja del Orinoco","tipo":"MIXED"}
{"tema":"la Faja Petrolífera del Orinoco","enfoque":"experiencia","intro":"La Faja Petrolífera del Orinoco, al norte del río Orinoco, es la principal zona de crudo extrapesado del país.","sugerencias":["servicios a pozos en la faja","transporte de crudo en monagas"]}
{"consulta":"movimiento de tierra","resumen":"Servicio de movimiento de tierra","tipo":"SERVICE"}
{"tema":"movimiento de tierra","enfoque":"capacidad","intro":"El movimiento de tierra es clave para preparar locaciones, vías de acceso y obras civiles.","sugerencias":["alquiler de maquinaria pesada","construcción de locaciones"]}
{"consulta":"abogados","resumen":"Empresas de servicios legales / abogados","tipo":"SERVICE"}
{"tema":"servicios legales","enfoque":"capacidad","intro":"Claro, te ayudo a ubicar asesoría legal entre las afiliadas de la Cámara.","sugerencias":["asesoría legal en hidrocarburos","abogados en caracas"]}`;

const ARMAR = `// TASK-0039: arma la llamada corta al modelo con la consulta, el resumen y el tipo de búsqueda.
const wh = $('Webhook').first().json;
// Solo peticiones locales (las de CIRA Test por la red interna): desde fuera no se llama al modelo.
if (!/^(127\\.0\\.0\\.1|localhost)(:\\d+)?$/.test(String((wh.headers || {}).host || ''))) return [];
const b = wh.body || {};
const s = (v, n) => String(v || '').replace(/\\s+/g, ' ').trim().slice(0, n);
const user = JSON.stringify({ consulta: s(b.consulta, 300), resumen: s(b.resumen, 160), tipo: s(b.tipo, 20) });
const payload = Object.assign({ model: ${JSON.stringify(MODEL)}, messages: [{ role: 'system', content: ${JSON.stringify(SYS)} }, { role: 'user', content: user }],
  response_format: { type: 'json_object' }, max_completion_tokens: 400 }, ${JSON.stringify(EXTRA)});
return [{ json: { payload } }];`;

const hookPath = crypto.randomUUID();
const id = () => crypto.randomUUID();
const nodes = [
	{ id: id(), name: 'Webhook', type: 'n8n-nodes-base.webhook', typeVersion: 2.1, position: [0, 0], webhookId: hookPath,
		parameters: { httpMethod: 'POST', path: hookPath, responseMode: 'responseNode', options: {} } },
	{ id: id(), name: 'Armar voz', type: 'n8n-nodes-base.code', typeVersion: 2, position: [220, 0], parameters: { jsCode: ARMAR } },
	{ id: id(), name: 'OpenAI voz', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.4, position: [440, 0], onError: 'continueRegularOutput',
		credentials: { openAiApi: model.credentials.openAiApi },
		parameters: { method: 'POST', url: 'https://api.openai.com/v1/chat/completions', authentication: 'predefinedCredentialType', nodeCredentialType: 'openAiApi',
			sendBody: true, specifyBody: 'json', jsonBody: '={{ JSON.stringify($json.payload) }}', options: { timeout: 4000 } } },
	// Solo texto del modelo, tokens y si llegó una cabecera Authorization (booleano: confirma que la del Worker no viaja).
	{ id: id(), name: 'Responder voz', type: 'n8n-nodes-base.respondToWebhook', typeVersion: 1.1, position: [660, 0],
		parameters: { respondWith: 'json', options: {},
			responseBody: "={{ { content: $json.choices ? $json.choices[0].message.content : null, tokens: $json.usage ? $json.usage.completion_tokens : null, razonamiento: ($json.usage && $json.usage.completion_tokens_details) ? $json.usage.completion_tokens_details.reasoning_tokens : null, error: $json.error ? String($json.error.httpCode || $json.error.name || 'error') : null, auth: !!($('Webhook').first().json.headers || {}).authorization } }}" } },
];
const connections = {
	Webhook: { main: [[{ node: 'Armar voz', type: 'main', index: 0 }]] },
	'Armar voz': { main: [[{ node: 'OpenAI voz', type: 'main', index: 0 }]] },
	'OpenAI voz': { main: [[{ node: 'Responder voz', type: 'main', index: 0 }]] },
};
const name = mode === 'copy' ? '[PRUEBA TASK-0039] CIRA voz' : 'CIRA voz (staging) - TASK-0039';
fs.writeFileSync(out, JSON.stringify({ name, nodes, connections, settings: { executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none', saveManualExecutions: false } }));
fs.writeFileSync(out + '.webhook_path.txt', hookPath);
console.log('ok voz', mode, name, 'modelo', MODEL, 'extra', JSON.stringify(EXTRA));
