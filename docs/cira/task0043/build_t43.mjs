// TASK-0043: arma las variantes optimizadas del candidato a partir de la copia armada de C de TASK-0042 (fuera del repo),
// sin tocar C. Cada variante es un flujo nuevo con webhook propio, la misma copia aislada del Worker y el mismo catálogo.
//   O1 = C con prompt, contexto y salida compactos (salida expandida de forma determinista a t42-intencion-1); mismo nodo
//        de agente y mismo modelo que C.
//   O2 = O1 con la llamada al modelo hecha por HTTP (misma credencial, mismo modelo, JSON): una sola llamada, sin capa de
//        agente, y con el uso completo (tokens en caché y de razonamiento).
//   O3 = O2 con esfuerzo de razonamiento reducido (cambio adicional, medido por separado).
// Uso: node build_t43.mjs <t42_C.json> <dir salida fuera del repo> [esfuerzo O3, por defecto low]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const [rutaC, salida, esfuerzo = 'low'] = process.argv.slice(2);
const C = JSON.parse(fs.readFileSync(rutaC, 'utf8'));
const src = (f) => fs.readFileSync(path.join(aqui, 'o', f), 'utf8');
const clon = (x) => JSON.parse(JSON.stringify(x));
const uuid = () => crypto.randomUUID();
const nodo = (wf, n) => { const x = wf.nodes.find((y) => y.name === n); if (!x) throw new Error(`no existe el nodo ${n}`); return x; };
const reemplazar = (s, a, b) => { if (!s.includes(a)) throw new Error(`no encontré: ${a.slice(0, 60)}`); return s.replace(a, b); };
const MODELO = nodo(C, 'OpenAI Chat Model');
if (MODELO.parameters.model.value !== 'gpt-6-luna') throw new Error('modelo inesperado en C');

function base(nombre) {
	const wf = clon(C);
	wf.name = nombre;
	const wh = nodo(wf, 'Webhook');
	const hook = uuid();
	Object.assign(wh, { id: uuid(), webhookId: hook });
	wh.parameters = { ...wh.parameters, path: hook };
	for (const n of wf.nodes) if (n.name !== 'Webhook') n.id = uuid();
	// Contexto compacto.
	nodo(wf, 'Estado').parameters.jsCode = src('estado.js').replace('__PROMPT__', JSON.stringify(src('prompt_interprete.txt')));
	// Compilar: lee también la respuesta HTTP, distingue el fallo del intérprete y expande la salida compacta.
	let comp = nodo(wf, 'Compilar').parameters.jsCode;
	comp = reemplazar(comp, "const raw = String($input.first().json.output ?? $input.first().json.text ?? '');",
		"const _in = $input.first().json;\nconst raw = String(_in.output ?? _in.text ?? (_in.choices && _in.choices[0] && _in.choices[0].message && _in.choices[0].message.content) ?? '');");
	comp = reemplazar(comp, '// 1. Leer y validar la intención (esquema t42-intencion-1).',
		"// TASK-0043: si la llamada al intérprete falló (HTTP, cuota, tiempo), es un fallo técnico, no una búsqueda vacía.\nif (_in.error) return salida({ accion: 'fallo_tecnico', fallo: 'interprete_error', mensaje: 'Tuve un problema técnico al interpretar tu mensaje y no hice ninguna búsqueda. ¿Puedes escribirlo de nuevo?', intent: null });\n// 1. Leer y validar la intención (salida compacta t43-compacta-1, expandida a t42-intencion-1).");
	comp = reemplazar(comp, "const CLAVES = ['version',", "it = expandir(it);\nconst CLAVES = ['version',");
	nodo(wf, 'Compilar').parameters.jsCode = '// TASK-0043: salida compacta expandida antes de validar.\n' + src('expandir.js') + '\n' + comp;
	// Final: añade a la traza el uso del modelo cuando la llamada es HTTP.
	let fin = nodo(wf, 'Final').parameters.jsCode;
	fin = reemplazar(fin, 'const traza = {', "let uso = null;\ntry { const u = $('Intérprete').first().json.usage; if (u) uso = { entrada: u.prompt_tokens, salida: u.completion_tokens, cache: (u.prompt_tokens_details || {}).cached_tokens ?? null, razonamiento: (u.completion_tokens_details || {}).reasoning_tokens ?? null }; } catch (e) {}\nconst traza = {\n\tuso,");
	nodo(wf, 'Final').parameters.jsCode = fin;
	return { wf, hook };
}

function conHttp(wf, extra) {
	const ag = nodo(wf, 'Intérprete');
	const cuerpo = { model: 'gpt-6-luna', response_format: { type: 'json_object' }, ...extra };
	// «}}» dentro del literal cerraría la expresión de n8n: se separan las llaves.
	const expr = `={{ JSON.stringify(Object.assign(${JSON.stringify(cuerpo).replace(/\}\}/g, '} }')}, { messages: [{ role: "system", content: $json.systemPrompt }, { role: "user", content: $json.entrada }] })) }}`;
	const http = {
		id: uuid(), name: 'Intérprete', type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, position: ag.position, onError: 'continueRegularOutput',
		parameters: { method: 'POST', url: 'https://api.openai.com/v1/chat/completions', authentication: 'predefinedCredentialType', nodeCredentialType: 'openAiApi', sendBody: true, specifyBody: 'json', jsonBody: expr, options: { timeout: 60000 } },
		credentials: clon(MODELO.credentials),
	};
	wf.nodes = wf.nodes.filter((n) => n.name !== 'Intérprete' && n.name !== 'OpenAI Chat Model');
	wf.nodes.push(http);
	delete wf.connections['OpenAI Chat Model'];
	return wf;
}

const variantes = {};
{ const { wf, hook } = base('[PRUEBA TASK-0043] O1 · compacto (agente)'); variantes.O1 = { wf, hook }; }
{ const { wf, hook } = base('[PRUEBA TASK-0043] O2 · compacto (llamada directa)'); variantes.O2 = { wf: conHttp(wf, {}), hook }; }
{ const { wf, hook } = base(`[PRUEBA TASK-0043] O3 · compacto (llamada directa, razonamiento ${esfuerzo})`); variantes.O3 = { wf: conHttp(wf, { reasoning_effort: esfuerzo }), hook }; }

fs.mkdirSync(salida, { recursive: true });
const ganchos = {};
for (const [k, { wf, hook }] of Object.entries(variantes)) {
	const limpio = { name: wf.name, nodes: wf.nodes, connections: wf.connections, settings: { executionOrder: 'v1' } };
	fs.writeFileSync(path.join(salida, `t43_${k}.json`), JSON.stringify(limpio, null, 1));
	ganchos[k] = hook;
	const s = JSON.stringify(limpio);
	console.log(`${k}: ${limpio.nodes.length} nodos; Worker vivo: ${s.includes('perfilafiliados-mcp.sisteg')}; copia: ${s.includes('perfilafiliados-mcp-t42-prueba')}`);
}
const rutaG = path.join(salida, 'ganchos_nuevos.json');
const previos = fs.existsSync(rutaG) ? JSON.parse(fs.readFileSync(rutaG, 'utf8')) : {};
fs.writeFileSync(rutaG, JSON.stringify({ ...ganchos, ...previos }));
