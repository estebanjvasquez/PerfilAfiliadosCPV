// TASK-0048 · directorio sintético. Todas las empresas son ficticias. `buscar(args, empresas)` devuelve filas con la forma del
// buscador real (search_empresas con grupos + filtros). Coincidencia por texto, sin vectores ni pesos: basta para probar
// interpretación, dictamen y presentación. No mide la calidad de recuperación.
const plano = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
let _id = 9000;
const E = (nombre, ciudad, estado, sectores, servicios = [], cpv = [], exps = [], extra = {}) => ({ id: ++_id, nombre, ciudad, estado, sectores, servicios, cpv, exps, ...extra });
const PRIV = 'OPERADOR PRIVADO', PUB = 'OPERADOR PÚBLICO', OP = 'OPERADORES', SP = 'SERVICIOS A POZOS', FAB = 'FABRICANTES', SUP = 'SUPLIDORES', ING = 'INGENIERIA Y CONSTRUCCION';
const LUG = [['CARACAS', 'DISTRITO CAPITAL'], ['MARACAIBO', 'ZULIA'], ['MATURIN', 'MONAGAS'], ['ANACO', 'ANZOATEGUI']];

/** Instantánea del caso 39962: 9 con el servicio y 3 solo con el sector. */
export const OPERADORAS_12 = Array.from({ length: 12 }, (_, i) => E(`Ficticia Oriente ${i + 1}`, ...LUG[i % 4], [OP], i < 9 ? [PRIV] : []));
/** Escenario aparte: público, contratista, nombre engañoso, extranjera sin operación reciente y operación fechada. */
export const EXTRA_OPERADORAS = [
	E('Ficticia Estatal del Lago', 'MARACAIBO', 'ZULIA', [OP], [PUB]),
	E('Ficticia Contratista Apoyo', 'CABIMAS', 'ZULIA', [SP], ['SERVICIOS PARA OPERADORAS PETROLERAS'], [], [['Mantenimiento de pozos para operadora privada en Zulia', 2021]]),
	E('Ficticia Internacional de Uniformes', 'VALENCIA', 'CARABOBO', [SUP], ['UNIFORMES INDUSTRIALES']),
	E('Ficticia Nordik Energi', 'CARACAS', 'DISTRITO CAPITAL', [OP], [PRIV], [], [['Empresa de capital noruego. Operación de campo maduro', 2009]]),
	E('Ficticia Campo Activo', 'ANACO', 'ANZOATEGUI', [OP], [PRIV], [], [['Operación del campo Ficticio Norte, contrato vigente a 2026', 2026]]),
];
export const GENERAL = [
	E('Ficticia Válvulas del Zulia', 'MARACAIBO', 'ZULIA', [SUP], ['VENTA DE VALVULAS'], ['Válvulas', 'Válvulas de bola', 'Válvulas de macho']),
	E('Ficticia Macho y Bola', 'MATURIN', 'MONAGAS', [FAB], ['FABRICACION DE VALVULAS API 6A'], ['Válvulas de macho']),
	E('Ficticia Aceros', 'VALENCIA', 'CARABOBO', [SUP], ['TUBERIA DE ACERO INOXIDABLE'], ['Tuberías']),
	E('Ficticia Plásticos PVC', 'VALENCIA', 'CARABOBO', [FAB], ['TUBERIA DE PVC'], ['Tuberías']),
	E('Ficticia Tubería General', 'ANACO', 'ANZOATEGUI', [SUP], ['SUMINISTRO DE TUBERIAS'], ['Tuberías']),
	E('Ficticia Compresores Centro', 'VALENCIA', 'CARABOBO', [SP], ['REPARACION DE COMPRESORES'], ['Compresores'], [['Reparación de compresores en planta de gas de Carabobo', 2023]]),
	E('Ficticia Compresores Oriente', 'MATURIN', 'MONAGAS', [SUP], ['VENTA DE COMPRESORES'], ['Compresores'], [['Suministro de compresores para estación en Carabobo', 2018]]),
	E('Ficticia Grúas Alquila', 'EL TIGRE', 'ANZOATEGUI', [SP], ['ALQUILER DE GRUAS'], ['Grúas']),
	E('Ficticia Grúas Propias', 'PUNTO FIJO', 'FALCON', [ING], ['MONTAJE INDUSTRIAL'], [], [['Montaje con grúa propia de 100 toneladas en refinería', 2020]]),
	E('Ficticia Campamentos', 'EL TIGRE', 'ANZOATEGUI', [SP], ['CAMPAMENTO CON CAPACIDAD PARA 50 PERSONAS'], ['Alojamiento']),
	E('Ficticia Campamentos Dos', 'ANACO', 'ANZOATEGUI', [SP], ['CAMPAMENTO PETROLERO'], ['Alojamiento']),
	E('Ficticia Catering Llano', 'BARINAS', 'BARINAS', [SP], ['CATERING INDUSTRIAL'], ['Servicios de comedor']),
	E('Ficticia Gasoductos A', 'MATURIN', 'MONAGAS', [ING], ['CONSTRUCCION DE GASODUCTOS'], [], [['Construcción de gasoducto en Monagas', 2012], ['Mantenimiento de tanques en Zulia', 2022]]),
	E('Ficticia Gasoductos B', 'MARACAIBO', 'ZULIA', [ING], ['CONSTRUCCION DE GASODUCTOS'], [], [['Construcción de gasoducto en Zulia', 2021]]),
	E('Ficticia ISO Soldadura', 'LECHERIAS', 'ANZOATEGUI', [ING], ['SOLDADURA DE TUBERIAS ISO 9001'], ['Soldadura']),
	E('Ficticia Soldadura Simple', 'CARACAS', 'DISTRITO CAPITAL', [ING], ['SOLDADURA INDUSTRIAL'], ['Soldadura']),
	E('Ficticia Cabria Perforadora', 'BARINAS', 'BARINAS', [SP], ['PERFORACION DE POZOS'], ['Cabrias de perforación'], [['Perforación con cabria de 1500 HP en Barinas', 2024]]),
];

const contiene = (texto, frase) => { const t = plano(texto), f = plano(frase); return f.length >= 3 && t.includes(f); };
const enLugar = (texto, l) => new RegExp(`(^|[^A-Z])${plano(l)}($|[^A-Z])`).test(plano(texto));

/** Un hallazgo: qué lista lo aporta, con el detalle que trae el buscador real. */
function hallazgos(e, frases) {
	const caps = [], fuentes = [], exps = [];
	for (const f of frases) {
		const donde = [...e.servicios.filter((s) => contiene(s, f)).map((s) => ['servicio', s]), ...e.sectores.filter((s) => contiene(s, f)).map((s) => ['sector', s]), ...e.cpv.filter((s) => contiene(s, f)).map((s) => ['categoria_cpv', s]), ...(contiene(e.nombre, f) ? [['nombre', e.nombre]] : [])];
		for (const [tipo, nombre] of donde) if (!caps.some((c) => c.nombre === nombre)) caps.push({ tipo, coincidencia: 'directa', nombre, codigo: null, tipo_oferta: null, origen: 'perfil', lista: 'structured', rol: null });
		if (donde.length) fuentes.push({ lista: 'structured', tipo: 'coincide', frase: f, aporte: 0.04, detalle: `coincide con "${f}": ` + donde.map(([t, n]) => `${t} ${n}`).join('; ') });
		for (const [d, a] of e.exps) if (contiene(d, f)) { if (!exps.some((x) => x.fragmento === d)) exps.push({ fragmento: d, fecha: a, via: 'literal' }); fuentes.push({ lista: 'lexical_experiencia', tipo: 'coincide', frase: f, aporte: 0.02, detalle: `"${f}": ${d}` }); }
	}
	return { caps, fuentes, exps };
}

/** Regiones, por estados: el buscador real las resuelve con sus tablas de lugares. Sin esto el banco dejaba pasar todo el país. */
const REGION = { ORIENTE: ['ANZOATEGUI', 'MONAGAS', 'SUCRE', 'DELTA AMACURO', 'NUEVA ESPARTA'], OCCIDENTE: ['ZULIA', 'FALCON', 'LARA', 'TRUJILLO', 'MERIDA', 'TACHIRA'], CENTRO: ['CARABOBO', 'ARAGUA', 'MIRANDA', 'DISTRITO CAPITAL', 'LA GUAIRA'], LAGO: ['ZULIA'], 'LAGO DE MARACAIBO': ['ZULIA'] };
export function buscar(args, empresas) {
	const region = args.lugar && REGION[plano(args.lugar).replace(/^(EL |LA )/, '')];
	const f = args.filtros || {}, frases = [args.query, ...(args.resolvedPhrases || [])].filter(Boolean);
	const lista = [];
	const tema = args.tema_proyecto || null;
	for (const e of empresas) {
		if (f.sectores && !f.sectores.some((s) => e.sectores.map(plano).includes(plano(s)))) continue;
		if (f.excluir_sectores && f.excluir_sectores.some((s) => e.sectores.map(plano).includes(plano(s)))) continue;
		if (f.sede_estados && !f.sede_estados.map(plano).includes(e.estado) || f.sede_ciudades && !f.sede_ciudades.map(plano).includes(e.ciudad)) continue;
		if (f.excluir_sede_estados && f.excluir_sede_estados.map(plano).includes(e.estado) || f.excluir_sede_ciudades && f.excluir_sede_ciudades.map(plano).includes(e.ciudad)) continue;
		if (f.excluir_ids && f.excluir_ids.includes(e.id)) continue;
		if (region && !region.some((l) => l === e.estado || e.exps.some(([d]) => enLugar(d, l)))) continue;
		if (f.lugar_cualquiera && !f.lugar_cualquiera.some((l) => plano(l) === e.estado || plano(l) === e.ciudad || e.exps.some(([d]) => enLugar(d, l)))) continue;
		let evidencia = null;
		if (f.experiencia) {
			const x = f.experiencia;
			const ok = e.exps.filter(([d, a]) => (!x.estados || x.estados.some((l) => enLugar(d, l))) && (!x.textos || x.textos.some((t) => contiene(d, t))) && (!x.desde || a >= x.desde) && (!x.hasta || a <= x.hasta));
			if (!ok.length) continue;
			evidencia = ok.map(([d, a]) => ({ fragmento: d, fecha: a })); if (tema) evidencia.mismo = ok.some(([d]) => tema.some((t) => contiene(d, t)));
		}
		const h = hallazgos(e, frases);
		if (frases.length && !h.fuentes.length) continue;
		const grupo = h.caps.length || !frases.length ? 'capacidad' : 'experiencia';
		lista.push({ id: String(e.id), rif: null, name: e.nombre, phone: null, website: null, city_name: e.ciudad, state_name: e.estado, sectores: e.sectores.join(', '), servicios: e.servicios.join(', '), grupo, match_type: 'exact', matched_via: null, match_level: 'declarado', capacidad: h.caps[0] || null, capacidades: h.caps, experiencias_relacionadas: h.exps, ...(evidencia ? { filtro_evidencia: evidencia, ...(tema ? { mismo_proyecto: evidencia.mismo } : {}) } : {}), explain: { puntaje: h.fuentes.length / 10, puntaje_relativo: 100, nivel: 'declarado', fuentes: h.fuentes } });
	}
	lista.sort((a, b) => (a.grupo === 'experiencia') - (b.grupo === 'experiencia') || b.explain.puntaje - a.explain.puntaje);
	return { resultados: lista.slice(0, args.limit || 60), filtros: f };
}
export function ficha(args, empresas) {
	const e = empresas.find((x) => args.id ? x.id === Number(args.id) : args.nombre ? contiene(x.nombre, args.nombre) : false);
	return e ? { id: String(e.id), name: e.nombre, city_name: e.ciudad, state_name: e.estado, sectores: e.sectores.join(', '), servicios: e.servicios.join(', ') } : { found: false };
}
