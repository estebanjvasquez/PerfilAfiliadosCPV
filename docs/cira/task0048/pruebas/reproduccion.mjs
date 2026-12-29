// TASK-0048 · reproducción previa a la implementación (apartados G, I y J.1) sobre un flujo ensamblado. No modifica nada.
// Uso: node reproduccion.mjs <flujo.json fuera del repo> [salida.json]
import fs from 'node:fs';
import { Flujo } from '../banco/ejecutor.mjs';
import { servicios, texto, tarjetas, registroDe, Registro } from '../banco/servicios.mjs';
import { OPERADORAS_12, EXTRA_OPERADORAS, GENERAL } from '../banco/directorio.mjs';
const [ruta, salida] = process.argv.slice(2);
const wf = JSON.parse(fs.readFileSync(ruta, 'utf8'));
const out = [];
const anota = (id, dato) => { out.push({ id, ...dato }); console.log(`\n## ${id}\n${Object.entries(dato).map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`).join('\n')}`); };
const cierre = () => { let abre; const p = new Promise((r) => { abre = r; }); return [p, abre]; };
const tic = (ms) => new Promise((r) => setTimeout(r, ms));
const uno = async (m, sid, s) => { const f = new Flujo(wf, s); const t = f.turno({ chatInput: m, sessionId: sid }); const r = await t.respuesta; const ctx = await t.fin; return { f, r, ctx }; };
const base = { tipo: 'busqueda', cambio: 'nueva', actividad: 'operadoras', sector: 'OPERADORES', lugares: [['Venezuela', 'sin_precisar']], otros: 'internacionales que estén operando actualmente', buscar: ['operador', 'OPERADOR PRIVADO', 'OPERADOR PÚBLICO'], exacto: ['operadora internacional', 'operador internacional'] };
const M = 'quisiera saber que operadoras internacionales estan operando en venezuela';

for (const [n, otros] of [['cadena', base.otros], ['lista', ['internacionales', 'operando actualmente']], ['ausente', undefined], ['nulo', null], ['malformado', { x: 1 }]]) {
	const s = servicios({ modelo: () => ({ ...base, otros }), empresas: OPERADORAS_12 });
	const { r, ctx } = await uno(M, 'sint-39962-' + n, s); const m = ctx.corridas.Verificar[0].json.matiz;
	anota(`39962-${n}`, { tarjetas: tarjetas(r).length, capE: m?.capE, capG: m?.capG, texto: texto(r).slice(0, 420) });
}
const DOS = [OPERADORAS_12[0], OPERADORAS_12[11]];
for (const [n, mod] of [['actividad+exacto-base', { actividad: 'operadoras publicas', exacto: ['operadora', 'operador'] }], ['exacto-subtipos', { actividad: 'operadoras publicas', exacto: ['operador publico', 'operador privado'] }], ['calificativo-en-otros', { actividad: 'operadoras', otros: ['públicas'], exacto: ['operadora', 'operador'] }]]) {
	const s = servicios({ modelo: () => ({ ...base, lugares: [], otros: undefined, ...mod }), empresas: DOS });
	const { r, ctx } = await uno('solo operadoras públicas', 'sint-pub-' + n, s); const m = ctx.corridas.Verificar[0].json.matiz;
	anota(`publicas-${n}`, { tarjetas: tarjetas(r).length, capE: m?.capE, capG: m?.capG, texto: texto(r).slice(0, 330) });
}
for (const [n, m, o] of [['capacidad-50', 'campamento con capacidad para 50 personas', { actividad: 'campamentos', otros: ['capacidad para 50 personas'], exacto: ['campamento'], buscar: ['campament'] }], ['cobertura', 'catering con cobertura en todo el país', { actividad: 'catering', lugares: [['todo el país', 'zona_atendida']], exacto: ['catering'], buscar: ['catering'] }], ['cinco-condiciones', 'soldadura ISO 9001, con taller propio, 24 horas, personal certificado, inglés y crédito', { actividad: 'soldadura', otros: ['ISO 9001', 'taller propio', '24 horas', 'personal certificado', 'atención en inglés', 'crédito'], exacto: ['soldadura'], buscar: ['soldad'] }]]) {
	const s = servicios({ modelo: () => ({ tipo: 'busqueda', cambio: 'nueva', ...o }), empresas: GENERAL });
	const { r, ctx } = await uno(m, 'sint-g-' + n, s);
	anota(`atributos-${n}`, { otros: ctx.corridas.Compilar[0].json.busqueda?.otros, tarjetas: tarjetas(r).length, texto: texto(r).slice(0, 420) });
}
{ // Pregunta mixta de perfil y documento.
	const fuente = { id: 901, titulo: 'Afiliación (sintética)', ambito: 'afiliacion', resumen: null, estado: 'aprobada', activa: true, consultada: '2026-12-20', vence: '2027-12-31', puntos: [{ tema: 'Beneficios', texto: 'Los afiliados reciben el boletín sectorial y descuentos en ruedas de negocio.' }], enlaces: [{ url: 'https://ejemplo.test/afiliacion', corto: 'Afiliación' }] };
	const s = servicios({ modelo: () => ({ tipo: 'busqueda', cambio: 'nueva', actividad: 'reparación de compresores', relacion: 'repara', lugares: [['Carabobo', 'sin_precisar']], exacto: ['compresor'], buscar: ['compresor'], respuesta: 'Los afiliados reciben el boletín sectorial y descuentos en ruedas de negocio.', puntos: ['901.1'] }), empresas: GENERAL, fuentes: [fuente] });
	const { r, ctx } = await uno('¿Qué beneficios tiene afiliarme y quién repara compresores en Carabobo?', 'sint-mixta', s);
	anota('mixta', { ids: ctx.corridas.Estado[0].json.fuentes?.flatMap((f) => f.puntos.map((p) => p.id)), respondeBeneficios: /bolet/i.test(texto(r)), tarjetas: tarjetas(r).length, texto: texto(r).slice(0, 300) });
}
{ // Registro demorado: voto, evaluación y seguimiento inmediatos.
	const [reg, sueltaReg] = cierre(), [est, sueltaEst] = cierre(); const registro = new Registro();
	const s = servicios({ modelo: (c) => (/segunda|agrega/.test(c.messages[1].content) ? { tipo: 'busqueda', cambio: 'anadir', lugares: [['Zulia', 'sede']] } : { tipo: 'busqueda', cambio: 'nueva', actividad: 'válvulas', exacto: ['válvula'], buscar: ['valvul'] }), empresas: GENERAL, registro, barreras: { registro: reg, 'Guardar estado': est } });
	const f = new Flujo(wf, s); const sid = 'sint-demora'; const t = f.turno({ chatInput: 'válvulas', sessionId: sid });
	const r = await Promise.race([t.respuesta, tic(1500).then(() => null)]);
	if (!r) { anota('demora', { respuesta: 'retenida hasta guardar' }); sueltaEst(); sueltaReg(); await t.fin; } else {
		const log = registroDe(r), emp = tarjetas(r)[0];
		const voto = registro.votar({ search_log_id: log, empresa_id: emp, vote: 1, voter_ref: sid }), evaluable = registro.evaluable(log, sid);
		const t2 = f.turno({ chatInput: 'agrega que tengan sede en Zulia', sessionId: sid });
		await tic(50); const previo = (await Promise.race([t2.respuesta, tic(300).then(() => null)]));
		sueltaEst(); sueltaReg(); const [c1] = await Promise.all([t.fin, t2.fin]); const r2 = previo || await t2.respuesta;
		anota('demora', { voto_inmediato: voto, evaluacion_inmediata: evaluable, voto_despues: registro.votar({ search_log_id: log, empresa_id: emp, vote: 1, voter_ref: sid }), segundo_turno: texto(r2).slice(0, 200) });
	}
}
{ // Dos búsquedas distintas con el mismo número: a quién se asocia el voto.
	const registro = new Registro(); const ahora = Date.now, azar = Math.random; const fijo = Date.now(); Date.now = () => fijo; Math.random = () => 0.5;
	const s = servicios({ modelo: (c) => (/compresor/.test(c.messages[1].content) ? { tipo: 'busqueda', cambio: 'nueva', actividad: 'compresores', exacto: ['compresor'], buscar: ['compresor'] } : { tipo: 'busqueda', cambio: 'nueva', actividad: 'válvulas', exacto: ['válvula'], buscar: ['valvul'] }), empresas: GENERAL, registro });
	const a = await uno('válvulas', 'sint-A', s), b = await uno('compresores', 'sint-B', s); Date.now = ahora; Math.random = azar;
	anota('colision', { numero_A: registroDe(a.r) === registroDe(b.r) ? 'igual que B' : 'distinto', errores_B: b.ctx.errores, voto_de_B_sobre_el_resultado: registro.votar({ search_log_id: registroDe(b.r), empresa_id: null, vote: -1, voter_ref: 'sint-B' }), registro_pertenece_a: registro.filas.get(registroDe(b.r)).session_ref });
}
if (salida) fs.writeFileSync(salida, JSON.stringify(out, null, 1));
