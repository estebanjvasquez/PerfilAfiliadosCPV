// TASK-0042: construye el corpus visible (familias T, I, E3) a partir de sus fuentes, con la expectativa fijada antes
// de ajustar. Las familias D (diálogos) y R (lote reservado) se escriben a mano en archivos aparte.
// Uso: node build_casos.mjs <ruta regression-cases.json del Worker> > casos_visibles.json
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '../../../..');
const tecnicos = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const golden = JSON.parse(readFileSync(path.join(raiz, 'docs/uat/golden_set_lote001.json'), 'utf8'));
const t39 = JSON.parse(readFileSync(path.join(raiz, 'docs/cira/task0039/entradas_t39.json'), 'utf8'));

const casos = [];

// T: 32 casos técnicos. Expectativa mínima: una búsqueda con resultados, sin error. Los del grupo C fijan además la
// relación pedida (fabricante, mantenimiento, alquiler, transporte), que se revisa como dato, no como regla del motor.
const rel = (q) => (/^fabricantes? /.test(q) ? 'fabrica' : /^mantenimiento /.test(q) ? 'repara' : /^alquiler /.test(q) ? 'alquila' : /^transporte /.test(q) ? 'transporta' : null);
for (const [grupo, lista] of Object.entries(tecnicos.groups)) {
	lista.forEach((q, i) => {
		const espera = { accion: ['buscar'], cero: 'prohibido' };
		if (rel(q)) espera.relacion = rel(q);
		casos.push({ id: `T-${grupo[0]}${String(i + 1).padStart(2, '0')}`, familia: 'T', turnos: [{ m: q, espera }] });
	});
}

// I: 35 casos institucionales del lote 001 con los juicios del cliente (válidas y prohibidas por empresas.id).
const acc = { results: ['buscar'], clarification: ['aclarar'], no_results: ['fuera_alcance', 'buscar'], institutional_answer_no_companies: ['conversar'], out_of_scope_message: ['fuera_alcance', 'aclarar'] };
for (const c of golden.cases) {
	const espera = { accion: acc[c.expected_behavior], cero: c.expected_behavior === 'results' ? 'prohibido' : c.expected_behavior === 'no_results' ? 'esperado' : 'no_aplica' };
	const v = (c.relevant || []).map((r) => r.empresa_id).filter(Boolean);
	const p = (c.not_relevant || []).map((r) => r.empresa_id).filter(Boolean);
	if (v.length) espera.validas = v;
	if (p.length) espera.prohibidas = p;
	casos.push({ id: `I-${c.test_id}`, familia: 'I', turnos: [{ m: c.query, espera }] });
}

// E3: 9 consultas web aplicables (sin las repeticiones «-cache», que se generan al correr en caliente).
const e3 = { 'E3-A08': { accion: ['detalle', 'buscar'], cero: 'prohibido', nota: 'nombre de empresa afiliada: ficha o búsqueda por nombre' }, 'E3-A09': { accion: ['fuera_alcance', 'buscar'], cero: 'esperado' } };
const vistos = new Set();
for (const x of t39.corpus) {
	const id = x.id.replace(/-(frio|cache)$/, '');
	if (!id.startsWith('E3') || vistos.has(id)) continue;
	vistos.add(id);
	casos.push({ id, familia: 'E3', turnos: [{ m: x.input, espera: e3[id] || { accion: ['buscar'], cero: 'prohibido' } }] });
}

process.stdout.write(JSON.stringify({ version: 't42-casos-1', generado_desde: ['perfilafiliados-mcp scripts/fixtures/regression-cases.json', 'docs/uat/golden_set_lote001.json', 'docs/cira/task0039/entradas_t39.json'], casos }, null, 1) + '\n');
