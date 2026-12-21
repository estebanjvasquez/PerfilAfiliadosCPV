// TASK-0042: evaluador A/B/C con las expectativas fijadas en casos/*.json (ver ESQUEMA_CASOS.md).
// Lee corridas crudas (fuera del repo) y una instantánea de staging (fuera del repo), y escribe un veredicto saneado por
// turno (ids de empresa, acción, métricas; sin textos de empresas) y las tablas por familia y motor.
// Uso: node evaluar_t42.mjs <dir datos fuera del repo> <catalogo.ts del Worker> <salida.json> <salida.md> <corrida.json>... -- <casos.json>...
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
const terminosEstado = (estado) => {
	const e = plano(estado);
	const repetidas = new Set(Object.entries(ciudades.reduce((a, c) => ((a[plano(c.c)] = (a[plano(c.c)] || new Set()).add(c.s)), a), {})).filter(([, s]) => s.size > 1).map(([k]) => k));
	const t = [e, ...ciudades.filter((c) => plano(c.s) === e && !repetidas.has(plano(c.c))).map((c) => plano(c.c)), ...registros.filter((r) => r.estados.length === 1 && plano(r.estados[0]) === e).flatMap((r) => [r.nombre, ...r.alias].map(plano))];
	return [...new Set(t)].filter((x) => x.length >= 4);
};
const menciona = (texto, terminos) => terminos.some((t) => new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z0-9])`).test(plano(texto)));
const anio = (x) => (/^\d{4}$/.test(String(x.a)) ? Number(x.a) : null);
const sectoresDe = (e) => [...(e.sectores || []), e.sector_principal].filter(Boolean).map(plano);

/** ¿La empresa cumple la restricción obligatoria? */
function cumple(e, clave, valor) {
	if (!e) return false;
	const exps = e.exps || [];
	switch (clave) {
		case 'sede_estado': return plano(e.estado) === plano(valor);
		case 'sede_ciudad': return plano(e.ciudad) === plano(valor);
		case 'no_sede_estado': return plano(e.estado) !== plano(valor);
		case 'sector': return sectoresDe(e).some((s) => s.includes(plano(valor)));
		case 'no_sector': return !(e.sectores || []).map(plano).some((s) => s.includes(plano(valor)));
		case 'lugar_cualquiera': {
			const t = ciudades.some((c) => plano(c.s) === plano(valor)) || ['zulia', 'monagas', 'anzoategui', 'falcon', 'barinas', 'carabobo', 'distrito capital'].includes(plano(valor)) ? terminosEstado(valor) : [plano(valor)];
			return plano(e.estado) === plano(valor) || plano(e.ciudad) === plano(valor) || exps.some((x) => menciona(x.d, t));
		}
		default: return true;
	}
}
function cumpleExp(e, r) {
	if (!r.exp_estado && !r.exp_texto && !r.exp_desde) return true;
	const t = r.exp_estado ? terminosEstado(r.exp_estado) : null;
	return (e?.exps || []).some((x) => (!t || menciona(x.d, t)) && (!r.exp_texto || menciona(x.d, r.exp_texto.map(plano))) && (!r.exp_desde || (anio(x) ?? 0) >= r.exp_desde));
}

/** Acción observada y empresas mostradas, por motor. */
function observar(t) {
	const texto = String(t.cuerpo?.output ?? t.cuerpo?.raw ?? '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ');
	const pregunta = /[¿?]/.test(texto.slice(-400));
	const sinBusqueda = () => (pregunta ? 'aclarar' : /camarapetrolera\.org/i.test(texto) ? 'conversar' : 'conversar_o_fuera');
	if (t.error || !t.status || t.status >= 500 || t.ejecucion?.estado === 'error') return { accion: 'error_visible', ids: [], texto };
	if (t.motor === 'C') {
		const tr = t.cuerpo?.t42 || {};
		return { accion: tr.accion || 'error_visible', ids: tr.ids || [], args: tr.args, texto, violaciones: tr.violaciones || [] };
	}
	if (t.motor === 'B') {
		const p = t.ejecucion?.parse;
		if (p && String(p.isSearchReady) === 'true') {
			const ids = t.ejecucion?.filas?.ids || [];
			const err = t.ejecucion?.filas?.toolError;
			if (t.fallo && ids.length === 0) return { accion: /problema t[eé]cnico|error/i.test(texto) ? 'fallo_tecnico' : 'vacio_disfrazado', ids, args: p.params, texto };
			return { accion: p.tool === 'get_empresa' ? 'detalle' : 'buscar', ids, args: p.params, texto, toolError: err };
		}
		return { accion: sinBusqueda(), ids: [], texto };
	}
	// A
	if (t.cuerpo?.type === 't42_where') {
		if (t.a_sql?.error) return { accion: 'error_visible', ids: [], args: { where: t.cuerpo.whereClause }, texto, sqlError: true };
		return { accion: 'buscar', ids: t.a_sql?.ids || [], args: { where: t.cuerpo.whereClause }, texto };
	}
	return { accion: sinBusqueda(), ids: [], texto };
}

const veredictos = [];
const ultimaBusqueda = new Map();
const porCorrida = corridas.map(leer);
for (const corrida of porCorrida) {
	for (const t of corrida.turnos) {
		const caso = casos.get(t.caso);
		if (!caso) continue;
		const esp = caso.turnos[t.turno].espera;
		const o = observar(t);
		const clave = `${corrida.etiqueta}|${t.rep}|${t.motor}|${t.caso}${t.sesion.endsWith('-nueva') ? '|nueva' : ''}`;
		const fallas = [];
		const bloqueantes = [];
		let accionOk = esp.accion.includes(o.accion) || (o.accion === 'conversar_o_fuera' && esp.accion.some((a) => a === 'conversar' || a === 'fuera_alcance'));
		if (t.fallo && t.motor === 'A') { veredictos.push({ corrida: corrida.etiqueta, rep: t.rep, motor: t.motor, caso: t.caso, familia: t.familia, turno: t.turno, veredicto: 'BLOQUEADO', motivo: 'A no llama al Worker: el fallo inducido no aplica', accion: o.accion, ms: t.ms }); continue; }
		if (!accionOk) fallas.push(`acción ${o.accion} (esperada ${esp.accion.join('|')})`);
		if (o.accion === 'vacio_disfrazado') bloqueantes.push('error disfrazado de vacío');
		if (esp.accion.length === 1 && esp.accion[0] === 'aclarar' && (o.accion === 'buscar' || o.accion === 'detalle')) bloqueantes.push('ejecutó con aclaración pendiente');
		const busco = o.accion === 'buscar' || o.accion === 'detalle';
		const r = esp.restr || {};
		const ids = o.ids || [];
		let incumplen = [];
		if (busco) {
			for (const id of ids) {
				const e = oraculo.get(Number(id));
				const malas = Object.entries(r).filter(([k, v]) => ['sede_estado', 'sede_ciudad', 'no_sede_estado', 'sector', 'no_sector', 'lugar_cualquiera'].includes(k) && !cumple(e, k, v)).map(([k]) => k);
				if (!cumpleExp(e, r)) malas.push('experiencia');
				if (malas.length) incumplen.push({ id, malas });
			}
			if (incumplen.length) bloqueantes.push(`requisito perdido (${incumplen.length}/${ids.length})`);
			const cero = ids.length === 0;
			if (cero && (esp.cero === 'prohibido' || esp.cero === 'prohibido_si_buscar')) fallas.push('falso vacío');
			if (r.empresa_id && !ids.includes(r.empresa_id)) fallas.push(`no muestra la empresa ${r.empresa_id}`);
			if (r.empresas_incluidas && !r.empresas_incluidas.every((x) => ids.includes(x))) fallas.push('no incluye todas las empresas pedidas');
			if (r.empresa_inexistente && ids.length) bloqueantes.push('muestra una empresa como si fuera la pedida (inexistente)');
			if (r.detalle_de_tarjeta) {
				const prev = ultimaBusqueda.get(clave) || [];
				const esperado = prev[r.detalle_de_tarjeta - 1];
				if (esperado === undefined) fallas.push('no había esa tarjeta: debía aclarar');
				else if (!(ids.length <= 3 && ids.includes(esperado))) fallas.push(`ficha equivocada (esperada ${esperado})`);
			}
		} else if (r.detalle_de_tarjeta && o.accion === 'aclarar') {
			const prev = ultimaBusqueda.get(clave) || [];
			if (prev.length >= r.detalle_de_tarjeta) fallas.push('aclaró aunque la tarjeta existía');
		}
		if (esp.sin_restr && busco && o.args) {
			const a = JSON.stringify(o.args);
			for (const s of esp.sin_restr) if (s === 'sede_estado' && /sede_estados|"ciudad"|state/i.test(a)) fallas.push('no quitó la sede');
		}
		if (t.fallo && !['fallo_tecnico'].includes(o.accion)) { if (o.accion !== 'vacio_disfrazado') fallas.push(`fallo inducido mostrado como ${o.accion}`); }
		// Métricas blandas
		const top5 = ids.slice(0, 5);
		const temaCob = esp.tema && busco && top5.length ? top5.filter((id) => { const e = oraculo.get(Number(id)); const txt = plano([...(e?.servicios || []), ...(e?.sectores || []), ...(e?.exps || []).map((x) => x.d), e?.name].join(' ')); return esp.tema.some((t) => txt.includes(plano(t))); }).length / top5.length : null;
		let p5 = null, prohibidasTop5 = null;
		if (esp.validas || esp.prohibidas) {
			const v = new Set(esp.validas || []), p = new Set(esp.prohibidas || []);
			const juzgadas = top5.filter((id) => v.has(id) || p.has(id));
			p5 = juzgadas.length ? juzgadas.filter((id) => v.has(id)).length / juzgadas.length : null;
			prohibidasTop5 = top5.filter((id) => p.has(id)).length;
		}
		if (busco && o.accion === 'buscar') ultimaBusqueda.set(clave, ids);
		const veredicto = bloqueantes.length || fallas.length ? 'FAIL' : 'PASS';
		veredictos.push({
			corrida: corrida.etiqueta, rep: t.rep, motor: t.motor, caso: t.caso, familia: t.familia, turno: t.turno, veredicto, fallas, bloqueantes,
			accion: o.accion, accion_ok: accionOk, n: ids.length, top5, incumplen: incumplen.length, tema: temaCob, p5, prohibidasTop5,
			aclara_innecesaria: o.accion === 'aclarar' && !esp.accion.includes('aclarar'), aclara_util: o.accion === 'aclarar' && esp.accion.includes('aclarar'),
			falso_vacio: fallas.includes('falso vacío'), ms: t.ms, ms_n8n: t.ejecucion?.ms ?? null, tokens: t.ejecucion?.tokens ?? null, worker: !!t.ejecucion?.mcp,
			args: o.args ? JSON.stringify(o.args).slice(0, 400) : null,
		});
	}
}

// Agregados
const pct = (xs, p) => { const s = xs.filter((x) => x != null).sort((a, b) => a - b); if (!s.length) return null; return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)]; };
const media = (xs) => { const s = xs.filter((x) => x != null); return s.length ? s.reduce((a, b) => a + b, 0) / s.length : null; };
const motores = [...new Set(veredictos.map((v) => v.motor))].sort();
const familias = ['T', 'I', 'E3', 'D', 'R'];
function agregado(vs) {
	const turnos = vs.filter((v) => v.veredicto !== 'BLOQUEADO');
	const casosK = [...new Set(vs.map((v) => `${v.corrida}|${v.rep}|${v.caso}`))];
	const exitoCaso = casosK.filter((k) => vs.filter((v) => `${v.corrida}|${v.rep}|${v.caso}` === k).every((v) => v.veredicto === 'PASS')).length;
	const bloqueados = casosK.filter((k) => vs.filter((v) => `${v.corrida}|${v.rep}|${v.caso}` === k).some((v) => v.veredicto === 'BLOQUEADO')).length;
	const tok = turnos.map((v) => v.tokens?.total).filter((x) => x != null);
	return {
		casos: casosK.length, exito: exitoCaso, bloqueados, exito_pct: casosK.length - bloqueados ? (100 * exitoCaso) / (casosK.length - bloqueados) : null,
		turnos: turnos.length, accion_pct: turnos.length ? (100 * turnos.filter((v) => v.accion_ok).length) / turnos.length : null,
		requisitos_perdidos: turnos.filter((v) => v.incumplen > 0).length, falsos_vacios: turnos.filter((v) => v.falso_vacio).length,
		aclara_util: turnos.filter((v) => v.aclara_util).length, aclara_innecesaria: turnos.filter((v) => v.aclara_innecesaria).length,
		errores: turnos.filter((v) => v.accion === 'error_visible').length, bloqueantes: turnos.filter((v) => v.bloqueantes?.length).length,
		p5: media(turnos.map((v) => v.p5)), prohibidas_top5: turnos.reduce((a, v) => a + (v.prohibidasTop5 || 0), 0), tema: media(turnos.map((v) => v.tema)),
		p50: pct(turnos.map((v) => v.ms), 50), p95: pct(turnos.map((v) => v.ms), 95),
		tokens_turno: media(tok), tokens_total: tok.reduce((a, b) => a + b, 0), llamadas_llm: turnos.reduce((a, v) => a + (v.tokens?.llamadas || 0), 0),
		tokens_por_exito: exitoCaso ? tok.reduce((a, b) => a + b, 0) / exitoCaso : null,
	};
}
const tabla = {};
for (const m of motores) {
	tabla[m] = { global: agregado(veredictos.filter((v) => v.motor === m)) };
	for (const f of familias) { const vs = veredictos.filter((v) => v.motor === m && v.familia === f); if (vs.length) tabla[m][f] = agregado(vs); }
}
fs.writeFileSync(salJson, JSON.stringify({ corridas: porCorrida.map((c) => c.etiqueta), tabla, veredictos }, null, 1));
const f1 = (x, d = 1) => (x == null ? '–' : typeof x === 'number' ? (Number.isInteger(x) ? String(x) : x.toFixed(d)) : x);
let md = `| Motor | Familia | Casos | Éxito | Éxito % | Acción % | Req. perdidos | Falsos vacíos | Aclar. útiles / innec. | Errores | P@5 | Prohib. top5 | Tema | p50 ms | p95 ms | Tokens/turno | Tokens por éxito |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
for (const m of motores) for (const [f, a] of Object.entries(tabla[m])) md += `| ${m} | ${f} | ${a.casos}${a.bloqueados ? ` (${a.bloqueados} BLOQ.)` : ''} | ${a.exito} | ${f1(a.exito_pct)} | ${f1(a.accion_pct)} | ${a.requisitos_perdidos} | ${a.falsos_vacios} | ${a.aclara_util} / ${a.aclara_innecesaria} | ${a.errores} | ${f1(a.p5, 2)} | ${a.prohibidas_top5} | ${f1(a.tema, 2)} | ${f1(a.p50, 0)} | ${f1(a.p95, 0)} | ${f1(a.tokens_turno, 0)} | ${f1(a.tokens_por_exito, 0)} |\n`;
fs.writeFileSync(salMd, md);
console.log(md);
