// TASK-0042: reproduce con pruebas sintéticas los riesgos del comentario 7919814415, antes de corregir.
//  1-4: el nodo «Parse Intent JSON3» de B (código real tomado del respaldo del flujo, fuera del repo) con salidas
//       fabricadas del agente. 5-8: el Worker vivo (solo lectura, sin perfil y con perfil «test»).
// Uso: CPV_MCP_TOKEN=... node repro_riesgos.mjs <respaldo zbVLoCdR09IA9yQK.json> <salida.json>
import fs from 'node:fs';
const [bk, out] = process.argv.slice(2);
const raw = JSON.parse(fs.readFileSync(bk, 'utf8'));
const nodes = raw.activeVersion?.nodes ?? raw.nodes;
const parseCode = nodes.find((n) => n.name === 'Parse Intent JSON3').parameters.jsCode;
function correrParse(output, chatInput = 'consulta sintetica') {
	const $input = { item: { json: { output } }, first: () => ({ json: { output } }) };
	const $ = (n) => ({ first: () => ({ json: n === 'Pre-Procesing3' ? { chatInput } : {} }) });
	const r = new Function('$input', '$', parseCode)($input, $);
	return (Array.isArray(r) ? r[0] : r).json;
}
const casos = [];
const caso = (id, riesgo, entrada, obtenido, reproducido, nota) => { casos.push({ id, riesgo, entrada, obtenido, reproducido, nota }); console.log(reproducido ? 'REPRODUCIDO' : 'no reproducido', id, '-', riesgo); };

// 1. Aclaración contradictoria: el agente pide aclarar y a la vez marca la búsqueda como lista.
let o = '{"tool":"search_empresas","params":{"query":"bombas"},"queryIntent":"SERVICE","needsClarification":true,"isSearchReady":true,"humanSummary":"¿Bombas de qué tipo?"}';
let r = correrParse(o);
caso('P1', 'Parse acepta una búsqueda pese a needsClarification=true', o, { isSearchReady: r.isSearchReady, needsClarification: r.needsClarification, tool: r.tool }, r.isSearchReady === 'true', 'needsClarification no se lee: la salida fija needsClarification=false');
// 2. Clase ausente.
o = '{"tool":"search_empresas","params":{"query":"empresas en machiques"},"needsClarification":false,"isSearchReady":true,"humanSummary":"x"}';
r = correrParse(o);
caso('P2', 'Parse asume SERVICE si falta queryIntent', o, { queryIntent: r.queryIntent }, r.queryIntent === 'SERVICE');
// 3. Campos inventados en params llegan al Worker.
o = '{"tool":"search_empresas","params":{"query":"mantenimiento de compresores","desde":2022,"excluir_sector":"operadores"},"queryIntent":"SERVICE","needsClarification":false,"isSearchReady":true,"humanSummary":"x"}';
r = correrParse(o);
caso('P3', 'Parse deja pasar campos desconocidos en params', o, { params: r.params }, 'desde' in (r.params || {}) && 'excluir_sector' in (r.params || {}), 'el prompt los prohíbe, pero el código no los rechaza');
// 4. Salida mal formada con «tool»: se reconstruye sin parámetros y no busca (comportamiento seguro, se registra).
o = '{"tool":"search_empresas","params":{"query":"bombas" "lugar":"zulia"},"isSearchReady":true}';
r = correrParse(o);
caso('P4', 'JSON mal formado: Parse reconstruye con params vacíos y responde como conversación', o, { isSearchReady: r.isSearchReady, conversationalText: (r.conversationalText || '').slice(0, 120) }, r.isSearchReady === 'false', 'no busca, pero devuelve el texto crudo del modelo como respuesta al usuario');

// Worker vivo.
const URL = 'https://perfilafiliados-mcp.sisteg.workers.dev/mcp';
async function buscar(args) {
	const t = Date.now();
	const res = await fetch(URL, { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.CPV_MCP_TOKEN.trim(), 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_empresas', arguments: { grupos: true, perfil: 'test', ...args } } }) });
	const x = await res.text(); const m = x.match(/data:\s*(\{[\s\S]*\})/); const j = JSON.parse(JSON.parse(m ? m[1] : x).result.content[0].text);
	const filas = Array.isArray(j) ? j : j.resultados || [];
	return { ms: Date.now() - t, ids: filas.map((f) => String(f.id)), estados: [...new Set(filas.map((f) => f.state_name))], ciudades: [...new Set(filas.map((f) => f.city_name))].slice(0, 8), lugar: j.lugar ? { modo: j.lugar.modo, respaldo: j.lugar.respaldo, como_texto: j.lugar.como_texto || false, lugares: (j.lugar.lugares || []).map((l) => l.nombre + ':' + l.tipo), ambiguos: (j.lugar.ambiguos || []).length } : null, sectores_con_operadores: filas.filter((f) => /OPERADORES/i.test(f.sectores || '')).length };
}
const igual = (a, b) => a.ids.join() === b.ids.join();
let a = await buscar({ query: 'mantenimiento de compresores' }), b = await buscar({ query: 'mantenimiento de compresores', desde: 2022, excluir_sector: 'operadores' });
caso('W1', 'Worker descarta en silencio campos desconocidos (fecha y exclusión)', { con: { desde: 2022, excluir_sector: 'operadores' } }, { iguales: igual(a, b), n: a.ids.length, con_operadores: b.sectores_con_operadores }, igual(a, b), 'zod quita las claves que no conoce: la respuesta no avisa que la fecha y la exclusión se perdieron');
a = await buscar({ query: 'valvulas' }); b = await buscar({ query: 'valvulas', tipo_oferta: 'fabricante' });
caso('W2', 'tipo_oferta sin categoria_codigo no filtra', { tipo_oferta: 'fabricante' }, { iguales: igual(a, b), n: a.ids.length }, igual(a, b));
a = await buscar({ query: 'mantenimiento', lugar: 'machiques' });
caso('W3', 'Lugar sin empresas: el Worker amplía a todo el país (respaldo)', { query: 'mantenimiento', lugar: 'machiques' }, a, !!(a.lugar && a.lugar.respaldo && a.ids.length), 'la tarjeta muestra un aviso, pero presenta empresas de otros estados como resultado');
a = await buscar({ lugar: 'machiques' });
caso('W4', '«empresas en Machiques»: sin sede allí, busca el texto en los perfiles', { lugar: 'machiques' }, a, !!(a.lugar && a.lugar.como_texto), 'la coincidencia por texto no distingue sede, cobertura ni experiencia');
a = await buscar({ lugar: 'cabimas' }); b = await buscar({ query: 'mantenimiento', lugar: 'cabimas' });
caso('W5', '«empresas en Cabimas»: se lee como zona petrolera sin precisar y no como ciudad', { lugar: 'cabimas' }, { solo_lugar: a, con_servicio: b }, !!(a.lugar && a.lugar.modo === 'experiencia' && b.lugar && b.lugar.respaldo), 'Cabimas es ciudad (sede) y nombre de campo; el catálogo la toma como campo y no prueba la sede');
fs.writeFileSync(out, JSON.stringify({ fecha: new Date().toISOString(), worker: 'perfilafiliados-mcp (vivo)', casos }, null, 2));
console.log('reproducidos', casos.filter((c) => c.reproducido).length, 'de', casos.length);
