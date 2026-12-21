// TASK-0043: verificación de sesiones con solicitudes simultáneas, aparte de la corrida emparejada.
// Por variante y ronda, K sesiones a la vez:
//   turno 1, en paralelo: «empresas de mantenimiento con sede en <estado k>» (un estado distinto por sesión, así que los
//            conjuntos de tarjetas no se solapan);
//   turno 2, en paralelo: «dame los datos de la primera».
// Resultado del turno 2:
//   - correcto: la ficha es la primera tarjeta de SU turno 1;
//   - cruce de sesión: la ficha es una tarjeta de OTRA sesión;
//   - estado perdido: pregunta de qué empresa se trata, o abre otra ficha.
// Las tarjetas se leen de la traza (C y O) o de las marcas [ID n] de la respuesta (B).
// Uso: N8N_BASE_URL=... node probar_concurrencia.mjs <estado t42.json> <estado t43.json> <salida.json> <variantes> [rondas] [K]
import fs from 'node:fs';

const [rutaT42, rutaT43, salida, variantesTxt, rondasTxt = '3', kTxt = '6'] = process.argv.slice(2);
const estado = { ...JSON.parse(fs.readFileSync(rutaT42, 'utf8')), ...JSON.parse(fs.readFileSync(rutaT43, 'utf8')) };
const base = process.env.N8N_BASE_URL.replace(/\/$/, '');
const ESTADOS = ['Zulia', 'Anzoátegui', 'Carabobo', 'Distrito Capital', 'Monagas', 'Bolívar', 'Lara', 'Falcón'].slice(0, Number(kTxt));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function enviar(v, sessionId, chatInput) {
	const t0 = Date.now();
	try {
		const r = await fetch(`${base}/webhook/${estado[v].hook}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chatInput, sessionId }), signal: AbortSignal.timeout(180000) });
		let j = await r.json().catch(() => ({}));
		if (Array.isArray(j)) j = j[0] || {};
		const html = String(j.output || '');
		const marcas = [...new Set([...html.matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];
		return { status: r.status, ms: Date.now() - t0, accion: j.t42?.accion ?? null, ids: j.t42?.ids ?? marcas, pregunta: /[¿?]/.test(html.replace(/<[^>]+>/g, ' ').slice(-400)) };
	} catch (e) {
		return { status: 0, ms: Date.now() - t0, error: String(e.message || e), ids: [] };
	}
}
const resultados = [];
for (const v of variantesTxt.split(',')) {
	for (let ronda = 0; ronda < Number(rondasTxt); ronda++) {
		const sesiones = ESTADOS.map((e, k) => ({ k, estado: e, sid: `t43-conc-${v}-r${ronda}-${k}-${Date.now()}` }));
		const t1 = await Promise.all(sesiones.map((s) => enviar(v, s.sid, `empresas de mantenimiento con sede en ${s.estado}`)));
		await espera(500);
		const t2 = await Promise.all(sesiones.map((s) => enviar(v, s.sid, 'dame los datos de la primera')));
		for (const s of sesiones) {
			const a = t1[s.k], b = t2[s.k];
			const propia = a.ids[0];
			const ajenas = new Set(sesiones.filter((x) => x.k !== s.k).flatMap((x) => t1[x.k].ids));
			const ficha = b.ids.length === 1 ? b.ids[0] : b.ids.find((x) => x === propia) ?? b.ids[0];
			const veredicto = !a.ids.length ? 'sin_tarjetas_en_turno_1' : ficha === propia ? 'correcto' : ficha != null && ajenas.has(ficha) && !a.ids.includes(ficha) ? 'cruce_de_sesion' : 'estado_perdido';
			resultados.push({ variante: v, ronda, sesion: s.k, estado: s.estado, turno1: { status: a.status, ms: a.ms, n: a.ids.length, primera: propia }, turno2: { status: b.status, ms: b.ms, accion: b.accion, ids: b.ids.slice(0, 3), pregunta: b.pregunta }, veredicto });
		}
		console.log(`${v} ronda ${ronda}: ${resultados.filter((x) => x.variante === v && x.ronda === ronda).map((x) => x.veredicto).join(', ')}`);
		await espera(2000);
	}
}
const resumen = {};
for (const r of resultados) { resumen[r.variante] = resumen[r.variante] || {}; resumen[r.variante][r.veredicto] = (resumen[r.variante][r.veredicto] || 0) + 1; }
fs.writeFileSync(salida, JSON.stringify({ fecha: new Date().toISOString(), k: ESTADOS.length, rondas: Number(rondasTxt), resumen, resultados }, null, 1));
console.log(JSON.stringify(resumen));
