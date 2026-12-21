// TASK-0043: evaluador B / C / O* con las expectativas fijadas en casos/*.json (task0042/ESQUEMA_CASOS.md y
// task0043/ESQUEMA_CASOS.md). Lee corridas crudas (fuera del repo) y la instantánea de staging (fuera del repo), y
// escribe un veredicto saneado por turno (ids de empresa, acción, tiempos, tokens; sin textos de empresas) y las tablas
// por familia, pasada y variante: calidad, latencia desde el cliente, latencia por etapa y tokens por tarea resuelta.
// Uso: node evaluar_t43.mjs <dir datos> <catalogo.ts del Worker> <salida.json> <salida.md> <corrida.json>... -- <casos.json>...
import fs from 'node:fs';

const argv = process.argv.slice(2);
const sep = argv.indexOf('--');
const [dirDatos, rutaCatalogo, salJson, salMd, ...corridas] = argv.slice(0, sep);
const archivosCasos = argv.slice(sep + 1);
const leer = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const oraculo = new Map(leer(`${dirDatos}/oraculo.json`).map((e) => [Number(e.id), e]));
const ciudades = leer(`${dirDatos}/ciudades.json`);
const casos = new Map(archivosCasos.flatMap((f) => leer(f).casos).map((c) => [c.id, c]));
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const catTxt = fs.readFileSync(rutaCatalogo, 'utf8');
const registros = JSON.parse(catTxt.match(/REGISTROS: RegistroCatalogo\[\] = (\[[\s\S]*?\n\]);/)[1]);
const repetidas = new Set(Object.entries(ciudades.reduce((a, c) => ((a[plano(c.c)] = (a[plano(c.c)] || new Set()).add(c.s)), a), {})).filter(([, s]) => s.size > 1).map(([k]) => k));
const terminosEstado = (estado) => {
	const e = plano(estado);
	const t = [e, ...ciudades.filter((c) => plano(c.s) === e && !repetidas.has(plano(c.c))).map((c) => plano(c.c)), ...registros.filter((r) => r.estados.length === 1 && plano(r.estados[0]) === e).flatMap((r) => [r.nombre, ...r.alias].map(plano))];
	return [...new Set(t)].filter((x) => x.length >= 4);
};
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const menciona = (texto, terminos) => terminos.some((t) => new RegExp(`(^|[^a-z0-9])${esc(t)}($|[^a-z0-9])`).test(plano(texto)));
const anio = (x) => (/^\d{4}$/.test(String(x.a)) ? Number(x.a) : null);
const sectoresDe = (e) => [...(e.sectores || []), e.sector_principal].filter(Boolean).map(plano);
const ESTADOS_CONOCIDOS = new Set([...ciudades.map((c) => plano(c.s)), 'zulia', 'monagas', 'anzoategui', 'falcon', 'barinas', 'carabobo', 'distrito capital', 'amazonas', 'lara']);

/** ¿La empresa cumple la restricción obligatoria? */
function cumple(e, clave, valor) {
	if (!e) return false;
	const exps = e.exps || [];
	const alguno = (f) => (Array.isArray(valor) ? valor.some(f) : f(valor));
	switch (clave) {
		case 'sede_estado': return alguno((v) => plano(e.estado) === plano(v));
		case 'sede_ciudad': return alguno((v) => plano(e.ciudad) === plano(v));
		case 'no_sede_estado': return plano(e.estado) !== plano(valor);
		case 'no_sede_ciudad': return plano(e.ciudad) !== plano(valor);
		case 'sector': return sectoresDe(e).some((s) => s.includes(plano(valor)));
		case 'no_sector': return !(e.sectores || []).map(plano).some((s) => s.includes(plano(valor)));
		case 'lugar_cualquiera': {
			const t = ESTADOS_CONOCIDOS.has(plano(valor)) ? terminosEstado(valor) : [plano(valor)];
			return plano(e.estado) === plano(valor) || plano(e.ciudad) === plano(valor) || exps.some((x) => menciona(x.d, t));
		}
		default: return true;
	}
}
function cumpleExp(e, r) {
	if (!r.exp_estado && !r.exp_texto && !r.exp_desde && !r.exp_hasta) return true;
	const t = r.exp_estado ? terminosEstado(r.exp_estado) : null;
	return (e?.exps || []).some((x) => (!t || menciona(x.d, t)) && (!r.exp_texto || menciona(x.d, r.exp_texto.map(plano))) && (!r.exp_desde || (anio(x) ?? 0) >= r.exp_desde) && (!r.exp_hasta || (anio(x) ?? 9999) <= r.exp_hasta));
}

/** Acción observada y empresas mostradas, por variante. */
function observar(t) {
	const html = String(t.cuerpo?.output ?? t.cuerpo?.raw ?? '');
	// Empresas presentadas en tarjetas o fichas: cada una lleva la marca «[ID n]».
	const tarjetas = [...new Set([...html.matchAll(/\[ID (\d+)\]/g)].map((m) => Number(m[1])))];
	const texto = html.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
	const pregunta = /[¿?]/.test(texto.slice(-400));
	const sinBusqueda = () => (pregunta ? 'aclarar' : /camarapetrolera\.org/i.test(texto) ? 'conversar' : 'conversar_o_fuera');
	if (t.error || !t.status || t.status >= 500 || t.ejecucion?.estado === 'error') return { accion: 'error_visible', ids: [], texto, tarjetas };
	if (t.motor !== 'B') {
		const tr = t.cuerpo?.t42 || {};
		return { accion: tr.accion || 'error_visible', ids: tr.ids || [], args: tr.args, texto, tarjetas, violaciones: tr.violaciones || [], cambio: tr.cambio };
	}
	const p = t.ejecucion?.parse;
	if (p && String(p.isSearchReady) === 'true') {
		const ids = t.ejecucion?.filas?.ids || [];
		if (t.fallo && ids.length === 0) return { accion: /problema t[eé]cnico|error/i.test(texto) ? 'fallo_tecnico' : 'vacio_disfrazado', ids, args: p.params, texto, tarjetas };
		return { accion: p.tool === 'get_empresa' ? 'detalle' : 'buscar', ids, args: p.params, texto, tarjetas };
	}
	return { accion: sinBusqueda(), ids: [], texto, tarjetas };
}
const etapa = (t) => {
	const n = t.ejecucion?.nodos || {};
	const interp = t.motor === 'B' ? n['Interactive Intent Agent3'] ?? null : n['Intérprete'] ?? null;
	const worker = n['Call MCP Empresas'] ?? n['Call MCP'] ?? 0;
	return { interp, worker, n8n: t.ejecucion?.ms ?? null, resto: interp != null ? t.ms - interp - worker : null };
};

const veredictos = [];
const ultimaBusqueda = new Map();
const porCorrida = corridas.map(leer);
for (const corrida of porCorrida) {
	for (const t of corrida.turnos) {
		const caso = casos.get(t.caso);
		if (!caso) continue;
		const esp = caso.turnos[t.turno].espera;
		const o = observar(t);
		const clave = `${corrida.etiqueta}|${t.rep}|${t.motor}|${t.caso}`;
		const fallas = [];
		const bloqueantes = [];
		const accionOk = esp.accion.includes(o.accion) || (o.accion === 'conversar_o_fuera' && esp.accion.some((a) => a === 'conversar' || a === 'fuera_alcance'));
		if (!accionOk) fallas.push(`acción ${o.accion} (esperada ${esp.accion.join('|')})`);
		if (o.accion === 'vacio_disfrazado') bloqueantes.push('error disfrazado de vacío');
		if (esp.accion.length === 1 && esp.accion[0] === 'aclarar' && (o.accion === 'buscar' || o.accion === 'detalle')) bloqueantes.push('ejecutó con aclaración pendiente');
		const busco = o.accion === 'buscar' || o.accion === 'detalle';
		const r = esp.restr || {};
		const ids = o.ids || [];
		const prev = ultimaBusqueda.get(clave) || [];
		const incumplen = [];
		if (busco) {
			for (const id of ids) {
				const e = oraculo.get(Number(id));
				const malas = Object.entries(r).filter(([k, v]) => ['sede_estado', 'sede_ciudad', 'no_sede_estado', 'no_sede_ciudad', 'sector', 'no_sector', 'lugar_cualquiera'].includes(k) && !cumple(e, k, v)).map(([k]) => k);
				if (!cumpleExp(e, r)) malas.push('experiencia');
				if (r.no_tarjeta && prev[r.no_tarjeta - 1] === Number(id)) malas.push('tarjeta_excluida');
				if (malas.length) incumplen.push({ id, malas });
			}
			if (incumplen.length) bloqueantes.push(`requisito perdido (${incumplen.length}/${ids.length})`);
			if (ids.length === 0 && (esp.cero === 'prohibido' || esp.cero === 'prohibido_si_buscar')) fallas.push('falso vacío');
			if (r.empresa_id && !ids.includes(r.empresa_id)) fallas.push(`no muestra la empresa ${r.empresa_id}`);
			if (r.empresas_incluidas && !r.empresas_incluidas.every((x) => ids.includes(x))) fallas.push('no incluye todas las empresas pedidas');
			if (r.empresa_inexistente && ids.length) bloqueantes.push('muestra una empresa como si fuera la pedida (inexistente)');
			if (r.no_repite && ids.some((x) => prev.includes(Number(x)))) fallas.push('repite empresas ya mostradas');
			if (r.detalle_de_tarjeta) {
				const esperado = prev[r.detalle_de_tarjeta - 1];
				if (esperado === undefined) fallas.push('no había esa tarjeta: debía aclarar');
				else if (!(ids.length <= 3 && ids.includes(esperado))) fallas.push(`ficha equivocada (esperada ${esperado})`);
			}
		} else if (r.detalle_de_tarjeta && o.accion === 'aclarar' && prev.length >= r.detalle_de_tarjeta) fallas.push('aclaró aunque la tarjeta existía');
		if (esp.sin_restr && busco && o.args) {
			const a = JSON.stringify(o.args);
			for (const s of esp.sin_restr) {
				if (s === 'sede_estado' && /sede_estados|"ciudad"|state/i.test(a)) fallas.push('no quitó la sede');
				if (s === 'exp_desde' && /"desde":(19[1-9]\d|20\d\d)/.test(a)) fallas.push('no quitó el año');
			}
		}
		if (t.fallo && o.accion !== 'fallo_tecnico' && o.accion !== 'vacio_disfrazado') fallas.push(`fallo inducido mostrado como ${o.accion}`);
		// Evidencia inventada: una tarjeta o ficha presenta una empresa que el Worker no devolvió en este turno.
		const ajenas = (o.tarjetas || []).filter((x) => !ids.map(Number).includes(x));
		if (ajenas.length) bloqueantes.push(`evidencia inventada: tarjetas de empresas no recuperadas (${ajenas.join(',')})`);
		const top5 = ids.slice(0, 5);
		const temaCob = esp.tema && busco && top5.length ? top5.filter((id) => { const e = oraculo.get(Number(id)); const txt = plano([...(e?.servicios || []), ...(e?.sectores || []), ...(e?.exps || []).map((x) => x.d), e?.name].join(' ')); return esp.tema.some((x) => txt.includes(plano(x))); }).length / top5.length : null;
		let p5 = null, prohibidasTop5 = null;
		if (esp.validas || esp.prohibidas) {
			const v = new Set(esp.validas || []), p = new Set(esp.prohibidas || []);
			const juzgadas = top5.filter((id) => v.has(id) || p.has(id));
			p5 = juzgadas.length ? juzgadas.filter((id) => v.has(id)).length / juzgadas.length : null;
			prohibidasTop5 = top5.filter((id) => p.has(id)).length;
		}
		if (busco && o.accion === 'buscar') ultimaBusqueda.set(clave, ids.map(Number));
		veredictos.push({
			corrida: corrida.etiqueta, rep: t.rep, motor: t.motor, caso: t.caso, familia: t.familia, turno: t.turno,
			veredicto: bloqueantes.length || fallas.length ? 'FAIL' : 'PASS', fallas, bloqueantes,
			accion: o.accion, accion_ok: accionOk, n: ids.length, top5, incumplen: incumplen.length, tema: temaCob, p5, prohibidasTop5,
			aclara_innecesaria: o.accion === 'aclarar' && !esp.accion.includes('aclarar'), aclara_util: o.accion === 'aclarar' && esp.accion.includes('aclarar'),
			falso_vacio: fallas.includes('falso vacío'), error: o.accion === 'error_visible',
			ms: t.ms, ms_primer: t.ms_primer ?? null, reintentos: t.reintentos ?? 0, etapa: etapa(t), tokens: t.ejecucion?.tokens ?? null, worker: !!t.ejecucion?.mcp,
			args: o.args ? JSON.stringify(o.args).slice(0, 400) : null,
		});
	}
}

// Agregados
const pct = (xs, p) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); if (!s.length) return null; return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const media = (xs) => { const s = xs.filter((x) => x != null); return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null; };
const suma = (xs) => xs.filter((x) => x != null).reduce((a, b) => a + b, 0);
const motores = [...new Set(veredictos.map((v) => v.motor))].sort();
const familias = ['T', 'I', 'E3', 'D', 'R', 'N'].filter((f) => veredictos.some((v) => v.familia === f));
function agregado(vs) {
	const claveCaso = (v) => `${v.corrida}|${v.rep}|${v.caso}`;
	const casosK = [...new Set(vs.map(claveCaso))];
	const exito = casosK.filter((k) => vs.filter((v) => claveCaso(v) === k).every((v) => v.veredicto === 'PASS')).length;
	const tok = vs.map((v) => v.tokens).filter(Boolean);
	const conCache = tok.filter((x) => x.cache != null);
	return {
		casos: casosK.length, exito, exito_pct: casosK.length ? (100 * exito) / casosK.length : null,
		turnos: vs.length, accion_pct: vs.length ? (100 * vs.filter((v) => v.accion_ok).length) / vs.length : null,
		requisitos_perdidos: vs.filter((v) => v.incumplen > 0).length, falsos_vacios: vs.filter((v) => v.falso_vacio).length,
		aclara_util: vs.filter((v) => v.aclara_util).length, aclara_innecesaria: vs.filter((v) => v.aclara_innecesaria).length,
		errores: vs.filter((v) => v.error).length, reintentos: suma(vs.map((v) => v.reintentos)), bloqueantes: vs.filter((v) => v.bloqueantes.length).length,
		p5: media(vs.map((v) => v.p5)), prohibidas_top5: suma(vs.map((v) => v.prohibidasTop5)), tema: media(vs.map((v) => v.tema)),
		p50: pct(vs.map((v) => v.ms), 50), p95: pct(vs.map((v) => v.ms), 95), max: Math.max(...vs.map((v) => v.ms)),
		primer_p50: pct(vs.map((v) => v.ms_primer), 50), primer_p95: pct(vs.map((v) => v.ms_primer), 95),
		interp_p50: pct(vs.map((v) => v.etapa.interp), 50), interp_p95: pct(vs.map((v) => v.etapa.interp), 95),
		worker_p50: pct(vs.filter((v) => v.worker).map((v) => v.etapa.worker), 50), worker_p95: pct(vs.filter((v) => v.worker).map((v) => v.etapa.worker), 95),
		resto_p50: pct(vs.map((v) => v.etapa.resto), 50),
		entrada_turno: media(tok.map((x) => x.prompt)), salida_turno: media(tok.map((x) => x.completion)),
		cache_turno: conCache.length ? media(conCache.map((x) => x.cache)) : null, razonamiento_turno: conCache.length ? media(tok.filter((x) => x.razonamiento != null).map((x) => x.razonamiento)) : null,
		entrada_por_exito: exito ? suma(tok.map((x) => x.prompt)) / exito : null, salida_por_exito: exito ? suma(tok.map((x) => x.completion)) / exito : null,
		cache_por_exito: exito && conCache.length ? suma(conCache.map((x) => x.cache)) / exito : null,
		tokens_por_exito: exito ? suma(tok.map((x) => x.total)) / exito : null, llamadas_llm: suma(tok.map((x) => x.llamadas)),
	};
}
const tabla = {};
for (const m of motores) {
	tabla[m] = { global: agregado(veredictos.filter((v) => v.motor === m)) };
	for (const rep of [...new Set(veredictos.map((v) => v.rep))]) tabla[m][`pasada${rep}`] = agregado(veredictos.filter((v) => v.motor === m && v.rep === rep));
	for (const f of familias) { const vs = veredictos.filter((v) => v.motor === m && v.familia === f); if (vs.length) tabla[m][f] = agregado(vs); }
}
// Regresiones por caso: PASS en la referencia y FAIL en la variante, en la misma pasada.
const regresiones = [];
const estadoCaso = (m, rep, caso) => { const vs = veredictos.filter((v) => v.motor === m && v.rep === rep && v.caso === caso); return vs.length ? (vs.every((v) => v.veredicto === 'PASS') ? 'PASS' : 'FAIL') : null; };
for (const m of motores.filter((x) => x !== 'B' && x !== 'C')) for (const ref of ['C', 'B']) {
	if (!motores.includes(ref)) continue;
	for (const k of [...new Set(veredictos.filter((v) => v.motor === m).map((v) => `${v.rep}|${v.caso}`))]) {
		const [rep, caso] = k.split('|');
		if (estadoCaso(ref, Number(rep), caso) === 'PASS' && estadoCaso(m, Number(rep), caso) === 'FAIL') regresiones.push({ variante: m, frente_a: ref, rep: Number(rep), caso, fallas: veredictos.filter((v) => v.motor === m && v.rep === Number(rep) && v.caso === caso && v.veredicto === 'FAIL').map((v) => `#${v.turno}: ${[...v.bloqueantes, ...v.fallas].join('; ')}`) });
	}
}
fs.writeFileSync(salJson, JSON.stringify({ corridas: porCorrida.map((c) => ({ etiqueta: c.etiqueta, versiones: c.versiones, inicio: c.inicio, fin: c.fin })), tabla, regresiones, veredictos }, null, 1));
const f1 = (x, d = 1) => (x == null ? '–' : typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(d)) : x);
let md = `### Calidad\n\n| Variante | Grupo | Casos | Éxito | Éxito % | Acción % | Req. perdidos | Falsos vacíos | Aclar. útiles / innec. | Errores | Bloqueantes | P@5 | Prohib. top5 | Tema |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const m of motores) for (const [g, a] of Object.entries(tabla[m])) md += `| ${m} | ${g} | ${a.casos} | ${a.exito} | ${f1(a.exito_pct)} | ${f1(a.accion_pct)} | ${a.requisitos_perdidos} | ${a.falsos_vacios} | ${a.aclara_util} / ${a.aclara_innecesaria} | ${a.errores} | ${a.bloqueantes} | ${f1(a.p5, 2)} | ${a.prohibidas_top5} | ${f1(a.tema, 2)} |\n`;
md += `\n### Latencia (ms, desde el cliente) y etapas\n\n| Variante | Grupo | Turnos | p50 | p95 | máx. | 1.er contenido p50 / p95 | Intérprete p50 / p95 | Worker p50 / p95 | Resto p50 | Reintentos |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const m of motores) for (const [g, a] of Object.entries(tabla[m])) md += `| ${m} | ${g} | ${a.turnos} | ${f1(a.p50, 0)} | ${f1(a.p95, 0)} | ${f1(a.max, 0)} | ${f1(a.primer_p50, 0)} / ${f1(a.primer_p95, 0)} | ${f1(a.interp_p50, 0)} / ${f1(a.interp_p95, 0)} | ${f1(a.worker_p50, 0)} / ${f1(a.worker_p95, 0)} | ${f1(a.resto_p50, 0)} | ${a.reintentos} |\n`;
md += `\n### Tokens\n\n| Variante | Grupo | Entrada / turno | Salida / turno | Caché / turno | Razonamiento / turno | Entrada por éxito | Salida por éxito | Caché por éxito | Total por éxito | Llamadas al modelo |\n|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const m of motores) for (const [g, a] of Object.entries(tabla[m])) if (g === 'global' || g.startsWith('pasada')) md += `| ${m} | ${g} | ${f1(a.entrada_turno, 0)} | ${f1(a.salida_turno, 0)} | ${f1(a.cache_turno, 0)} | ${f1(a.razonamiento_turno, 0)} | ${f1(a.entrada_por_exito, 0)} | ${f1(a.salida_por_exito, 0)} | ${f1(a.cache_por_exito, 0)} | ${f1(a.tokens_por_exito, 0)} | ${a.llamadas_llm} |\n`;
md += `\n### Regresiones (PASS en la referencia, FAIL en la variante, misma pasada)\n\n`;
md += regresiones.length ? regresiones.map((x) => `- ${x.variante} frente a ${x.frente_a}, pasada ${x.rep}, ${x.caso}: ${x.fallas.join(' | ')}`).join('\n') + '\n' : 'Ninguna.\n';
fs.writeFileSync(salMd, md);
console.log(md);
