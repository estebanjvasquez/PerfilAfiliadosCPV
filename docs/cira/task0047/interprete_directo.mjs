// TASK-0047 · el intérprete llama al modelo directamente. El nodo de modelo de n8n (lmChatOpenAi 1.3) descarta `reasoningEffort` para
// gpt-6-luna sin avisar: K y K2 corrían con el razonamiento por omisión (unos 490 tokens por respuesta, de los que sobran 350).
// Uso como módulo: directo(wf, 'low' | 'none'). Como orden: node interprete_directo.mjs <flujo.json> <esfuerzo> <nombre> <salida.json>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export function directo(wf, esfuerzo) {
	const i = wf.nodes.find((n) => n.name === 'Intérprete'), m = wf.nodes.find((n) => n.name === 'Modelo');
	if (!i || !m) throw new Error('no están los nodos Intérprete y Modelo');
	const cuerpo = { model: m.parameters.model.value, response_format: { type: 'json_object' }, reasoning_effort: esfuerzo };
	Object.assign(i, { type: 'n8n-nodes-base.httpRequest', typeVersion: 4.2, credentials: { openAiApi: m.credentials.openAiApi }, onError: 'continueRegularOutput', parameters: {
		method: 'POST', url: 'https://api.openai.com/v1/chat/completions', authentication: 'predefinedCredentialType', nodeCredentialType: 'openAiApi', sendBody: true, specifyBody: 'json',
		jsonBody: `={{ JSON.stringify(Object.assign(${JSON.stringify(cuerpo)}, { messages: [{ role: "system", content: $json.systemPrompt }, { role: "user", content: $json.entrada }] })) }}`, options: { timeout: 30000 } } });
	wf.nodes = wf.nodes.filter((n) => n !== m && n.name !== 'Webhook vivo'); // sin agente no hay transmisión por partes
	delete wf.connections.Modelo; delete wf.connections['Webhook vivo'];
	const r = wf.nodes.find((n) => n.name === 'Respond'); r.parameters.options = {};
	return wf;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [ent, esfuerzo, nombre, sal] = process.argv.slice(2);
	const wf = directo(JSON.parse(fs.readFileSync(ent, 'utf8')), esfuerzo); wf.name = nombre; fs.writeFileSync(sal, JSON.stringify(wf)); console.log(`${nombre}: ${wf.nodes.length} nodos`);
}
