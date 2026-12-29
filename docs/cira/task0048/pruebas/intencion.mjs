// TASK-0048 · los 149 casos de control con el modelo REAL y el buscador simulado: comprueba lo que depende del modelo y del compilador (acción,
// tema, relación y restricciones enviadas al buscador). Las empresas correctas y prohibidas necesitan el directorio real y no se miden aquí.
// Uso: node intencion.mjs <corrida.json> <casos149.json>
import fs from 'node:fs';
const [fr, fc] = process.argv.slice(2), R = JSON.parse(fs.readFileSync(fr)), C = new Map(JSON.parse(fs.readFileSync(fc)).casos.map((c) => [c.id, c])), Q = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const esta = (l, v) => (Array.isArray(l) ? l : l == null ? [] : [l]).some((x) => Q(x) === Q(v) || Q(x).includes(Q(v)) || Q(v).includes(Q(x)));
const M = { sede_estado: (f, v) => esta(f.sede_estados, v), sede_ciudad: (f, v) => esta(f.sede_ciudades, v), no_sede_estado: (f, v) => esta(f.excluir_sede_estados, v), no_sede_ciudad: (f, v) => esta(f.excluir_sede_ciudades, v), exp_estado: (f, v) => esta(f.experiencia?.estados, v) || esta(f.lugar_cualquiera, v), lugar_cualquiera: (f, v) => esta(f.lugar_cualquiera, v) || esta(f.sede_estados, v) || esta(f.sede_ciudades, v) || esta(f.experiencia?.estados, v), exp_desde: (f, v) => f.experiencia?.desde === v, exp_hasta: (f, v) => f.experiencia?.hasta === v, sector: (f, v) => esta(f.sectores, v), no_sector: (f, v) => esta(f.excluir_sectores, v), exp_texto: (f, v) => v.some((x) => esta(f.experiencia?.textos, x)) };
const T = {}, malos = {}; let sin = 0;
for (const x of R) { const t = C.get(x.caso).turnos[x.turno], e = t.espera, m = []; if (t.fallo) continue; if (!x.dentro) { sin++; continue; } const { accion, args = {} } = x.dentro, f = args?.filtros || {};
	if (!x.final) m.push('sin respuesta'); if (e.accion && !e.accion.includes(accion)) m.push(`acción ${accion}, esperada ${e.accion}`);
	if (accion === 'buscar') { const s = Q(JSON.stringify(args)); if (e.tema && !e.tema.some((w) => s.includes(Q(w)))) m.push('tema ' + e.tema); for (const [k, v] of Object.entries(e.restr || {})) if (M[k] && !M[k](f, v)) m.push(`${k}=${v} · filtros ${JSON.stringify(f).slice(0, 160)}`); }
	const b = (T[x.v] ??= [0, 0]); b[1]++; b[0] += !m.length; if (m.length) (malos[`${x.caso}#${x.turno}`] ??= { m: x.m })[x.v] = m.join(' | '); }
for (const v in T) console.log(v, T[v].join('/')); if (sin) console.log('sin detalle interno:', sin);
for (const [k, x] of Object.entries(malos)) { const { m, ...r } = x; console.log(`\n${k} «${m}»` + Object.entries(r).map(([v, y]) => `\n   ${v}: ${y}`).join('')); }
