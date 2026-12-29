// TASK-0048 · manifiesto saneado de una referencia (apartado F). No escribe rutas de webhooks, credenciales, tablas ni direcciones.
// Uso: node manifiesto.mjs <clave=flujo.json>... > manifiesto.json   (los flujos están fuera del repo)
import fs from 'node:fs'; import crypto from 'node:crypto';
const h = (x) => crypto.createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 16);
const flujos = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, f] = [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]; const w = JSON.parse(fs.readFileSync(f, 'utf8')); const n = (x) => w.nodes.find((y) => y.name === x);
	const cuerpo = n('Intérprete')?.parameters.jsonBody || ''; const modelo = n('Modelo');
	return [k, { flujo: w.id, version: w.versionId, actualizado: w.updatedAt, nodos: w.nodes.length,
		entradas: w.nodes.filter((x) => /webhook$/.test(x.type)).map((x) => ({ nodo: x.name, modo: x.parameters.responseMode })),
		responde_por_partes: n('Respond').parameters.options?.enableStreaming === true,
		interprete: { tipo: n('Intérprete').type.replace(/^.*\./, ''), modelo: modelo ? modelo.parameters.model.value : (cuerpo.match(/"model":"([^"]+)"/) || [])[1], esfuerzo_declarado: modelo ? modelo.parameters.options.reasoningEffort : (cuerpo.match(/"reasoning_effort":"([^"]+)"/) || [])[1], ...(modelo ? { nota: 'el nodo de n8n descarta este esfuerzo; el efectivo es el que el proveedor aplica por omisión' } : {}) },
		borradores: /const REVISION = true/.test(n('Estado').parameters.jsCode), interruptores_de_prueba: /_t42_fallo|_sin_atajo/.test(JSON.stringify(w.nodes)), registra_busquedas: !!n('Log Search'),
		despues_de_responder: (w.connections.Respond?.main?.[0] || []).map((d) => d.node),
		huellas: Object.fromEntries(['Estado', 'Compilar', 'Verificar', 'Format Cards', 'Final'].map((x) => [x, h(n(x).parameters.jsCode)])) }]; }));
process.stdout.write(JSON.stringify({ version: 't48-manifiesto-1', leido: '2026-12-29', flujos,
	codigo: { repositorio: '74017d5', buscador: '86d8a46 (desplegado d2a37660, según registros)', aplicacion: '4ded44a' },
	datos: { empresas: 402, fuentes_del_panel: '3, todas en borrador: el candidato público no usa ninguna' } }, null, 1) + '\n');
