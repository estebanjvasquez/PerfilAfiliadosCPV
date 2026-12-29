// TASK-0048 · prueba de cada requisito con los datos de UNA empresa (cira-dictamen-1). Pura: no consulta ni decide qué se muestra.
// Devuelve [{ requisito, campo, estado, fuente, valor, … }]. «sin_dato» significa que el perfil no lo dice, no que sea falso.
const Q = (s) => plano(s).replace(/\s+/g, ' ');
const entradasDe = (x) => [...String(x.servicios || '').split(/,\s+/).filter(Boolean).map((v) => ['servicio', v]), ...String(x.sectores || '').split(/,\s+/).filter(Boolean).map((v) => ['sector', v]), ...(x.capacidades || (x.capacidad ? [x.capacidad] : [])).filter((k) => !['nombre', 'texto_perfil'].includes(k.tipo)).map((k) => [k.tipo, String(k.nombre)])].filter((e, i, xs) => xs.findIndex((y) => Q(y[1]) === Q(e[1])) === i);
// `comprobado` son los textos que el Worker halló para cada condición en experiencias y certificaciones; se juzgan igual que lo demás.
function probador(actividad, docs, relacion) {
	const entradas = entradasDe;
	const trabajos = (x) => { const v = new Map(); for (const e of [...(x.experiencias_relacionadas || []), ...(Array.isArray(x.filtro_evidencia) ? x.filtro_evidencia : x.filtro_evidencia ? [x.filtro_evidencia] : [])]) { const t = typeof e === 'string' ? e : e.fragmento || e.texto || e.descripcion; if (t) v.set(Q(t), { texto: String(t), fecha: String((e && (e.fecha || e.anio)) || '') }); } return [...v.values()]; };
	const raiz = (w) => w.replace(/(ES|S)$/, '').replace(/[AEO]$/, '');
	const LABORES = /^(MANTEN|SERVIC|CONSTRU|REPARA|INSTAL|FABRIC|ALQUIL|VENTA|SUMINI|TRANSP|INSPEC|LIMPIE|RECARG|EMPRES)/, palabras = Q(actividad || '').split(/[^A-Z0-9]+/).filter((w) => w.length > 3), objeto = (palabras.some((w) => !LABORES.test(w)) ? palabras.filter((w) => !LABORES.test(w)) : palabras).map(raiz);
	const nombraObjeto = (t) => !objeto.length || objeto.some((w) => Q(t).includes(w));
	const ANIO = Number(new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 4));
	const si = (fuente, valor, extra) => ({ estado: 'confirmado', fuente, valor: String(valor).slice(0, 140), ...extra }), no = (fuente, valor) => ({ estado: 'contradicho', fuente, valor: String(valor).slice(0, 140) }), nada = { estado: 'sin_dato' };
	// Un documento autorizado que nombra a la empresa también prueba, con su referencia.
	
	const enDocumento = (x, re) => { const n = Q(x.name).replace(/,?\s*(C\.?A\.?|S\.?A\.?|S\.?R\.?L\.?)$/, ''); if (n.length < 5) return null; for (const f of docs) for (const o of String(f.texto).split(/(?<=[.;])\s+/)) if (Q(o).includes(n) && re.test(Q(o))) return si('documento', o, { ref: f.id }); return null; };
	const TIT = { publica: /\b(PUBLIC[AO]S?|ESTATAL(ES)?|DEL ESTADO)\b/, privada: /\bPRIVAD[AO]S?\b/, mixta: /\bMIXT[AO]S?\b/ };
	const probar = {
		titularidad: (x, r) => {
			const de = (v) => { for (const [f, t] of entradas(x)) if (/\b(OPERADOR|EMPRESA|COMPANIA|CAPITAL)/.test(Q(t)) && TIT[v].test(Q(t))) return si(f, t); return enDocumento(x, TIT[v]); };
			for (const v of r.valores) { const e = de(v); if (e) return e; }
			for (const v of Object.keys(TIT)) if (!r.valores.includes(v)) { const e = de(v); if (e) return no(e.fuente, e.valor); }
			return nada;
		},
		alcance_internacional: (x, r) => {
			const v = r.valores[0], re = v === 'capital_extranjero' ? /\bCAPITAL (?!VENEZOLAN|NACIONAL|SOCIAL|PROPIO|HUMANO|PRIVADO|DE )[A-Z]+/ : v === 'varios_paises' ? /\b(VARIOS|OTROS|\d+) PAISES\b/ : null;
			if (!re) return { estado: 'pendiente_aclaracion' }; // el nombre «Internacional» no prueba nada
			for (const t of trabajos(x)) if (re.test(Q(t.texto))) return si('experiencia', t.texto, { fecha: t.fecha || null });
			return enDocumento(x, re) || nada;
		},
		operacion_actual: (x) => {
			for (const t of trabajos(x)) { const T = Q(t.texto), a = [...T.matchAll(/\b(20\d\d)\b/g)].map((m) => Number(m[1])); if (/\b(VIGENTE|EN CURSO|ACTUALMENTE|EN EJECUCION|HASTA)\b/.test(T) && /\bOPERA/.test(T) && a.some((n) => n >= ANIO)) return si('experiencia', t.texto, { fecha: t.fecha || null }); }
			const d = enDocumento(x, new RegExp(`\\bOPERA[A-Z]*\\b.*\\b(${ANIO})\\b`)); return d || nada;
		},
		cobertura: (x) => { for (const [f, t] of entradas(x)) if (/\b(TODO EL PAIS|COBERTURA NACIONAL|NIVEL NACIONAL)\b/.test(Q(t))) return si(f, t); return enDocumento(x, /\b(TODO EL PAIS|COBERTURA NACIONAL)\b/) || nada; },
		norma: (x, r) => {
			const j = (s) => Q(s).replace(/[^A-Z0-9]/g, '');
			for (const v of r.valores) {
				const n = j(v), gestion = /^(ISO|OHSAS)/.test(n), re = new RegExp(n + '(?!\\d)');
				for (const [f, t] of entradas(x)) if (re.test(j(t)) && (gestion || nombraObjeto(t))) return si(f, t);
				for (const t of trabajos(x)) if (!gestion && re.test(j(t.texto)) && nombraObjeto(t.texto)) return si('experiencia', t.texto, { fecha: t.fecha || null });
				const d = enDocumento(x, new RegExp(Q(v).replace(/\s+/g, '[\\s-]*') + '(?!\\d)')); if (d) return d;
			}
			return nada;
		},
		// El material tiene que constar junto al objeto: «tubería» en una línea y «láminas de PVC» en otra no hacen tubería de PVC.
		material: (x, r) => { const re = new RegExp(`\\b(${r.valores.map(Q).join('|')})\\b`); for (const [f, t] of entradas(x)) if (re.test(Q(t)) && nombraObjeto(t)) return si(f, t); for (const t of trabajos(x)) if (re.test(Q(t.texto)) && nombraObjeto(t.texto)) return si('experiencia', t.texto, { fecha: t.fecha || null }); return nada; },
		capacidad: (x, r) => {
			const [, n, mil, u] = Q(r.valores[0]).match(/^([\d.,]+)\s*(?:(MIL(?:LONES)?)\s+(?:DE\s+)?)?([A-Z0-9]+)/) || []; if (!u) return nada;
			const num = (s, m) => Number(String(s).replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.')) * (m === 'MIL' ? 1e3 : m ? 1e6 : 1), re = new RegExp(`(\\d[\\d.,]*)\\s*(?:(MIL(?:LONES)?)\\s+)?(?:DE\\s+)?${u.replace(/(ES|S)$/, '')}`, 'g'), pide = num(n, mil);
			// Un diámetro o un largo no es una capacidad: tener otro mayor no lo cumple, ni uno distinto lo contradice.
			const medida = /^(PULGADA|PIE)/.test(u), sirve = (v) => (medida ? v === pide : r.tope ? v <= pide : v >= pide);
			let otra = null;
			for (const [f, t] of [...entradas(x), ...trabajos(x).map((e) => ['experiencia', e.texto])]) if (nombraObjeto(t)) for (const m of Q(t).matchAll(re)) { if (sirve(num(m[1], m[2]))) return si(f, t); if (!medida && f !== 'experiencia') otra = no(f, t); }
			return otra || nada;
		},
		// Para quién trabaja: lo dicen sus servicios o sus obras, nunca que ella misma sea operadora.
		clientela: (x, r) => {
			const re = r.valores[0] === 'PDVSA' ? /\bPDVSA\b/ : r.valores[0] === 'empresas mixtas' ? /\bEMPRESAS? MIXTAS?\b/ : /\bOPERADORAS?\b(?! DE )|\bPDVSA\b|\bEMPRESAS? MIXTAS?\b/;
			const dichas = [...entradas(x).filter(([f, t]) => f !== 'sector' && !/^OPERADOR/.test(Q(t))).map(([f, t]) => [f, t]), ...trabajos(x).map((t) => ['experiencia', t.texto, t.fecha])].filter(([, t]) => re.test(Q(t)));
			// «Una operadora privada»: vale más quien lo dice así que quien solo dice «operadoras».
			const justa = r.tipo && dichas.find(([, t]) => new RegExp(`\\b(OPERADORAS?|PETROLERAS)( PETROLERAS?)? ${r.tipo === 'privada' ? 'PRIVADAS?' : '(PUBLICAS?|ESTATAL(ES)?|DEL (ESTADO|GOBIERNO))'}\\b`).test(Q(t)) || r.tipo === 'publica' && /\bPDVSA\b/.test(Q(t))), d = justa || dichas[0]; if (!d) return nada;
			return si(d[0], d[1], { ...(d[0] === 'experiencia' ? { fecha: d[2] || null } : {}), ...(justa ? { exacta: true } : {}) });
		},
		// Acción rechazada («que no la venda»). «confirmado» = con ese objeto solo consta lo rechazado. Si también consta lo pedido, no estorba.
		accion_ajena: (x, r) => {
			const A = { vende: /VENTA|VENDE|SUMINIST|DISTRIB|COMERCIALI|SUPLID|PROCURA/, repara: /REPAR|MANTEN|REHABIL/, alquila: /ALQUIL|ARREND|RENTAL/, fabrica: /FABRIC|MANUFACT/, instala: /INSTAL|MONTAJE/, transporta: /TRANSP|TRASLAD/ };
			const suyas = [...entradas(x).filter((e) => e[0] !== 'sector'), ...trabajos(x).map((e) => ['experiencia', e.texto])].filter(([, t]) => nombraObjeto(t)), hace = (k) => suyas.find(([, t]) => A[k].test(Q(t)));
			const pedida = relacion && A[relacion] && (hace(relacion) || relacion === 'fabrica' && /FABRICANTES/.test(Q(x.sectores)) || relacion === 'vende' && /SUPLIDORES|FABRICANTES/.test(Q(x.sectores)));
			const mala = hace(r.valores[0]) || (r.deltodo && r.valores[0] === 'fabrica' && !hace('vende') && /FABRICANTES/.test(Q(x.sectores)) ? ['sector', 'Fabricantes'] : null); if (!mala || !r.deltodo && pedida || !r.deltodo && Object.keys(A).some((k) => k !== r.valores[0] && hace(k))) return nada;
			return si(...mala);
		},
		// Acción con la que hay que quedarse («las que los construyen») o que se prefiere («alquiler o venta»), sobre el mismo objeto.
		accion: (x, r) => {
			const A = { vende: /VENTA|VENDE|SUMINIST|DISTRIB|COMERCIALI|SUPLID|PROCURA/, repara: /REPAR|MANTEN|REHABIL/, alquila: /ALQUIL|ARREND|RENTAL/, fabrica: /FABRIC|MANUFACT/, instala: /INSTAL|MONTAJE/, construye: /CONSTRU|FABRIC/, limpia: /LIMPI/, recarga: /RECARG|RELLEN/, transporta: /TRANSP|TRASLAD/, inspecciona: /INSPEC/ };
			if (r.ambas) { const suyas = r.valores.map((v) => probar.accion(x, { valores: [v] })); return suyas.every((e) => e.estado === 'confirmado') ? suyas[0] : nada; }
			for (const v of r.valores) for (const [f, t] of [...entradas(x).filter((e) => e[0] !== 'sector'), ...trabajos(x).map((e) => ['experiencia', e.texto])]) if (nombraObjeto(t) && A[v].test(Q(t))) return si(f, t);
			return nada;
		},
		valoracion: () => nada,
		otro: (x, r) => { const ws = Q(r.valores[0]).split(/[^A-Z0-9]+/).filter((w) => w.length > 2 && !/^(CON|QUE|PARA|LAS|LOS|DEL|TENGAN?|SEAN?|CUENTEN?|UNA?)$/.test(w)).map((w) => (/\d/.test(w) ? w : raiz(w))); if (!ws.length) return nada; for (const [f, t] of [...entradas(x), ...trabajos(x).map((e) => ['experiencia', e.texto])]) if (ws.every((w) => Q(t).includes(w))) return si(f, t); return nada; },
	};
	return (x0, r) => {
		const c = (x0.comprobado || {})[r.id] || [], x = c.length ? { ...x0, experiencias_relacionadas: [...(x0.experiencias_relacionadas || []), ...c.filter((e) => e.fuente === 'experiencia').map((e) => ({ fragmento: e.texto, fecha: e.fecha }))], capacidades: [...(x0.capacidades || (x0.capacidad ? [x0.capacidad] : [])), ...c.filter((e) => e.fuente !== 'experiencia').map((e) => ({ tipo: e.fuente, nombre: e.texto }))] } : x0;
		let e = (probar[r.campo] || probar.otro)(x, r);
		if (r.modo === 'exclusion') e = e.estado === 'confirmado' ? { ...e, estado: 'contradicho' } : e.estado === 'contradicho' ? { ...e, estado: 'confirmado' } : e;
		return { requisito: r.id, campo: r.campo, ...e };
	};
}
