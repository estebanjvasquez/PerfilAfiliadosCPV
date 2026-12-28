// TASK-0044: sonda de SOLO lectura contra la copia aislada del Worker (perfilafiliados-mcp-t42-prueba).
// Compara cómo cambia el recall de una búsqueda según cómo se arme la consulta (frase exacta, raíces, ampliación).
// Uso: node sonda_raices.mjs [salida.json]   (requiere CPV_MCP_TOKEN en el entorno; no se imprime)
import fs from 'node:fs';

const URL = 'https://perfilafiliados-mcp-t42-prueba.sisteg.workers.dev/mcp';
const out = process.argv[2];

// Caso N-01 «empresas de electricidad industrial con sede en Valencia».
// Esperadas según la revisión humana de Esteban (2026-12-28): las 4 que ya salían y las 3 que faltaron.
const casos = [
	{
		caso: 'N-01',
		pregunta: 'empresas de electricidad industrial con sede en Valencia',
		sede: ['VALENCIA'],
		faltantes: { 83: 'ELEKTROMEK', 401: 'INTERAMERICANA DE CABLES', 95: 'COSTEL' },
		variantes: [
			['V0 actual: frase exacta, sin ampliar', 'electricidad industrial', true],
			['V1 frase exacta, con ampliación', 'electricidad industrial', false],
			['V2 raíz «electric», sin ampliar', 'electric', true],
			['V3 raíz «electric», con ampliación', 'electric', false],
			['V4 raíces «electric industrial», sin ampliar', 'electric industrial', true],
			['V5 raíces «electric industrial», con ampliación', 'electric industrial', false],
			['V6 «electricidad», sin ampliar', 'electricidad', true],
			['V7 «electricidad», con ampliación', 'electricidad', false],
		],
	},
];

async function buscar(args) {
	const t = Date.now();
	const res = await fetch(URL, {
		method: 'POST',
		headers: { Authorization: 'Bearer ' + process.env.CPV_MCP_TOKEN.trim(), 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
		body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_empresas', arguments: { grupos: true, perfil: 'test', explain: true, queryIntent: 'SERVICE', ...args } } }),
	});
	const x = await res.text();
	const m = x.match(/data:\s*(\{[\s\S]*\})/);
	const j = JSON.parse(JSON.parse(m ? m[1] : x).result.content[0].text);
	const filas = Array.isArray(j) ? j : j.resultados || [];
	return { ms: Date.now() - t, filas, filtros: j.filtros ?? null };
}

const informe = [];
for (const c of casos) {
	console.log(`\n${c.caso} «${c.pregunta}»`);
	for (const [nombre, query, sinAmpliar] of c.variantes) {
		const filtros = { sede_ciudades: c.sede };
		if (sinAmpliar) filtros.sin_ampliar = true;
		const r = await buscar({ query, filtros });
		const ids = r.filas.map((f) => String(f.id));
		const hall = Object.entries(c.faltantes).map(([id, n]) => ({ id, nombre: n, posicion: ids.indexOf(id) + 1 || null }));
		const fuentes = [...new Set(r.filas.flatMap((f) => (f.match?.fuentes || f.explain?.fuentes || []).map((s) => s.lista)))];
		console.log(`${nombre}: ${ids.length} resultados; faltantes halladas ${hall.filter((h) => h.posicion).length}/3 ` +
			hall.map((h) => `${h.nombre}=${h.posicion ?? '-'}`).join(', ') + `; fuentes ${fuentes.join('+') || '-'}; ${r.ms} ms`);
		informe.push({ caso: c.caso, variante: nombre, query, sin_ampliar: sinAmpliar, total: ids.length, ids, nombres: r.filas.map((f) => f.name), faltantes: hall, fuentes, filtros_eco: r.filtros, ms: r.ms });
	}
}
if (out) fs.writeFileSync(out, JSON.stringify(informe, null, 2));
