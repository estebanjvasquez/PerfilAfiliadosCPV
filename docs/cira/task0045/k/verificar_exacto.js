		// TASK-0047 · condición exacta. «exactos» son las palabras que prueban el objeto pedido («PVC», no «tubería»). Cada fila queda en:
		// r = declara el objeto y la acción pedida (alquilar, fabricar…); e = declara el objeto; g = declara algo más general;
		// a = declara la acción sin decir de qué. Nunca se presenta «g» o «a» como si cumpliera.
		if ((B.exactos || []).length && !B.trabajos && B.relacion !== 'ha_ejecutado' && !f.experiencia) {
			// «CONSTRUCTORA» y «CONSTRUCCIÓN», «INSPECTOR» e «INSPECCIÓN»: la misma familia.
			const oficio = (w) => { const r = w.replace(/(CION(ES)?|TOR(ES|A|AS)?)$/, ''); return r.length >= 6 && r !== w ? r : null; };
			const raiz = (w) => (w.length <= 3 ? w : oficio(w) ? oficio(w) : w.replace(/ES$/, '').replace(/S$/, '').replace(/[AEO]$/, ''));
			const NADA = new Set(['DE', 'DEL', 'LA', 'LAS', 'EL', 'LOS', 'EN', 'Y', 'O', 'A', 'CON', 'PARA', 'POR', 'AL', 'SIN', 'OF', 'THE']);
			// «PROYECTO ZAPATO MATA R» es el nombre de un campo, no zapatos.
			const limpio = (s) => plano(s).replace(/([A-Z])(?=\d)|(\d)(?=[A-Z])/g, '$1$2 ').replace(/[«»]/g, '').replace(/\b(PROYECTO|CAMPO|BLOQUE)\s+(?!DE\b|DEL\b)[A-Z]+/g, '$1');
			const trozos = (s) => limpio(s).split(/[^A-Z0-9]+/).filter((w) => w && !NADA.has(w)).map(raiz);
			const dice = (texto, frase) => {
				const t = trozos(texto), p = trozos(frase);
				return p.length > 0 && t.some((w, i) => w === p[0] && p.every((q2) => t.slice(Math.max(0, i - 6), i + 7).includes(q2)));
			};
			// Exigencias que todas las palabras exactas llevan («API 6A»). Las demás ya se avisaron como no comprobables y no se afirman.
			const fichas = (s) => plano(s).split(/[^A-Z0-9]+/).filter((w) => /\d/.test(w) || w.length > 4);
			const probados = (B.otros || []).filter((o) => B.exactos.every((e) => fichas(o).some((w) => fichas(e).includes(w) && !fichas(B.actividad).includes(w))));
			const exacto = (texto) => B.exactos.some((e) => dice(texto, e));
			const fuentes = (x) => (x.explain && x.explain.fuentes) || [];
			const caps = (x) => (x.capacidades || (x.capacidad ? [x.capacidad] : [])).filter((k) => k.tipo !== 'sostenibilidad');
			const catalogo = (x) => [x.name, ...String(x.sectores || '').split(/,\s+/), ...String(x.servicios || '').split(/,\s+/), ...caps(x).filter((k) => k.tipo !== 'texto_perfil' && k.tipo !== 'nombre').map((k) => k.nombre)].filter(Boolean);
			const textosExp = (x) => [...(x.experiencias_relacionadas || []).map((e) => e.fragmento), ...fuentes(x).filter((s) => s.lista === 'lexical_experiencia' || s.lista === 'fulltext' && x.grupo === 'experiencia').map((s) => String(s.detalle || '').replace(/"[^"]*"/g, ' ').replace(/ solo por .*?\):| y tambi[eé]n con .*?\):/, ' '))].filter(Boolean); // sin la frase buscada, que no prueba nada
			const exs = new Set(B.exactos.map(plano));
			// La palabra pedida o su raíz («gandol» de «gandola»): el texto del perfil la contiene de verdad.
			const familia = (p) => !p.includes(' ') && [...exs].some((e) => e === p || !e.includes(' ') && p.length >= 5 && e.startsWith(p) && e.length - p.length <= 3);
			const sostenible = (x) => (x.capacidades || []).some((k) => k.tipo === 'sostenibilidad');
			const casi = (a, b) => { // a una letra de distancia: «KATERING» y «CATERING»
				if (a === b) return true;
				if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
				let i = 0; while (a[i] === b[i]) i++;
				let j = 0; while (j < Math.min(a.length, b.length) - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
				return Math.max(a.length, b.length) - i - j <= 1;
			};
			// Una frase de varias palabras hallada en el texto del perfil puede venir de campos distintos: solo una palabra prueba.
			const declara = (x) => catalogo(x).some(exacto)
				|| fuentes(x).some((s) => s.lista === 'name_typo' && !plano(s.frase).includes(' ') && plano(x.name).split(/[^A-Z0-9]+/).some((w) => casi(w, plano(s.frase))))
				|| x.grupo !== 'experiencia' && !sostenible(x) && fuentes(x).some((s) => s.lista === 'fulltext' && s.tipo === 'coincide' && familia(plano(s.frase)) && !/solo por/.test(s.detalle));
			// El fragmento puede venir cortado antes de la palabra: entonces vale que la búsqueda la haya encontrado en esa experiencia.
			const nombrada = (x) => textosExp(x).some((t) => B.exactos.some((e) => plano(t).includes(raiz(plano(e)))));
			const cubre = (frase) => { const p = plano(frase); return p.length >= 5 && B.exactos.some((e) => { const q2 = plano(e); return q2 === p || !q2.includes(' ') && q2.startsWith(p) || p.startsWith(q2 + ' '); }); };
			const hallada = (x) => fuentes(x).some((s) => s.lista === 'lexical_experiencia' && s.tipo === 'coincide' && cubre(s.frase));
			const menciona = (x) => textosExp(x).some(exacto) || !nombrada(x) && hallada(x);
			const soloNombre = (x) => fuentes(x).length > 0 && fuentes(x).every((s) => s.lista === 'name_typo') && !declara(x);
			const enganosa = (x) => soloNombre(x) || x.grupo === 'experiencia' && hallada(x) && nombrada(x) && !textosExp(x).some(exacto);
			// Más general: la palabra principal de lo pedido, o una categoría nombrada tal cual por el intérprete.
			const COMUN = /^(SERVICIO|EMPRESA|EQUIPO|INDUSTRI|MANTENIMIENTO|FABRICA|REPARACI|VENTA|ALQUILER|ARRENDAMIENTO|SUMINISTRO|MATERIAL|PRODUCTO|ACCESORIO|PROYECTO|OBRA|TRABAJO|TRATAMIENTO|TRANSPORTE|INSTALACI|CONTROL|SISTEMA|GESTION|ANALISIS|POZO|PETROLE|GAS$)/;
			const objeto = plano(B.actividad || '').replace(/^([A-Z]+ Y )?(VENTA|ALQUILER|ARRENDAMIENTO|FABRICACION|SUMINISTRO|REPARACION|MANTENIMIENTO|INSTALACION|TRANSPORTE)( Y [A-Z]+)? DE (LA |LAS |LOS |EL )?/, '');
			const ws = objeto.split(/[^A-Z0-9]+/).filter((w) => w.length > 2 && !NADA.has(w));
			// Principio de palabra que reconoce sus variantes («AGUA» en «AGUAS», «ELECTRIC» en «ELÉCTRICO» y «ELECTRICIDAD»).
			const inicio = (w) => { if (oficio(w)) return oficio(w); const s = w.replace(/([RLNDZ])ES$|([AEIOU])S$/, '$1$2'); const r = s.replace(/(IDAD|URA|OR|ION|IA|O|A|E)$/, ''); return r.length >= 5 ? r : s; };
			// La palabra principal es la primera que no es genérica; si sola no dice nada («protección», «levantamiento»), va con la siguiente.
			const n0 = ws.findIndex((w) => !COMUN.test(w));
			const cabeza = /^TRANSPORTE\b/.test(plano(B.actividad)) ? ['TRANSPORTE'] : n0 < 0 ? ws.slice(-1).map(inicio) : ws.slice(n0, n0 + (/^(PROTECCION|LEVANTAMIENTO|UNIDAD|PLANTA|LINEA|PRUEBA)/.test(ws[n0]) ? 2 : 1)).map(inicio);
			const enTexto = (x) => cabeza.length === 1 && !sostenible(x) && fuentes(x).some((s) => s.lista === 'fulltext' && s.tipo === 'coincide' && !plano(s.frase).includes(' ') && plano(s.frase).length >= 5 && plano(s.frase).slice(0, 5) === cabeza[0].slice(0, 5) && !(cabeza[0] === 'TRANSPORTE' && catalogo(x).some((t) => /TRANSPORTADOR/.test(plano(t)))));
			const nombrados = new Set((B.terminos || []).map(plano).filter((t) => !COMUN.test(t) || t.includes(' ') || t === 'TRANSPORTE'));
			const general = (texto) => !(B.relacion === 'vende' && /INSTALACI|MANTENIM|REPARACI|INSPECCI/.test(plano(texto))) && (nombrados.has(plano(texto)) || cabeza.length > 0 && cabeza.every((r) => limpio(texto).split(/[^A-Z0-9]+/).some((w) => (r.length >= 5 ? w.startsWith(r) : w === r || w === r + 'S'))));
			// Categorías vecinas que propuso el intérprete («Máquinas y accesorios» para una grúa): solo si casi no hay nada mejor.
			const vecinos = new Set((B.cercanos || []).map(plano).filter((t) => !nombrados.has(t)));
			const vecina = (x) => catalogo(x).some((t) => vecinos.has(plano(t)));
			const ACCION = { fabrica: /FABRIC|MANUFACT/, vende: /VENTA|VENDE|SUMINIST|DISTRIB|COMERCIALI|SUPLID|PROCURA/, alquila: /ALQUIL|ARREND|RENTAL/, repara: /REPAR|MANTEN|REHABIL/, transporta: /TRANSP|TRASLAD|LOGIST/, instala: /INSTAL|MONTAJE/ }[B.relacion];
			const SECTOR = { fabrica: /FABRICANTES/, vende: /SUPLIDORES|FABRICANTES/ }[B.relacion];
			const actua = (x) => !!ACCION && (!!SECTOR && SECTOR.test(plano(x.sectores)) || catalogo(x).some((t) => ACCION.test(plano(t))) || textosExp(x).some((t) => exacto(t) && ACCION.test(plano(t))));
			const clasifica = (x) => {
				if (x.grupo !== 'experiencia') {
					if (declara(x)) return actua(x) ? 'r' : 'e';
					if (menciona(x)) { x.grupo = 'experiencia'; return actua(x) ? 'r' : 'e'; }
					if (catalogo(x).some(general) || enTexto(x)) return 'g';
					if (B.relacion === 'alquila' && catalogo(x).slice(1).some((t) => ACCION.test(plano(t)))) return 'a';
					return vecina(x) ? 'v' : null;
				}
				if (menciona(x) || declara(x)) return actua(x) ? 'r' : 'e';
				return textosExp(x).some(general) ? 'g' : null;
			};
			const antes = rows;
			const cl = new Map(antes.map((x) => [x, clasifica(x)]));
			const de = (k, grupo) => antes.filter((x) => k.includes(cl.get(x)) && (!grupo || (x.grupo === 'experiencia') === (grupo === 'exp')));
			const ex = de('re'), genCap = de('g', 'cap'), genExp = de('g', 'exp'), acc = de('a');
			// Lo más general de los trabajos solo aparece si no hay otra cosa; la acción sin objeto, solo si nadie declara ambas.
			// Lo general que solo consta en el texto libre del perfil completa la lista, no la llena.
			const conCatalogo = genCap.filter((x) => catalogo(x).some(general)), soloLibre = genCap.filter((x) => !conCatalogo.includes(x)).slice(0, Math.max(0, 8 - conCatalogo.length));
			const quedan = new Set([...ex, ...conCatalogo, ...soloLibre, ...genExp.filter((x, i) => ex.length + genCap.length + i < 12 || ACCION && textosExp(x).some((t) => general(t) && ACCION.test(plano(t)))), ...(de('re', 'cap').length ? [] : acc.slice(0, 10))]);
			if (quedan.size < 3) for (const x of de('v').slice(0, 5)) { quedan.add(x); cl.set(x, 'g'); }
			if (!quedan.size) rows = antes.filter((x) => !enganosa(x) || (viol.push({ id: x.id, v: 'nombre_propio' }), false));
			else {
				for (const x of antes) if (!quedan.has(x)) viol.push({ id: x.id, v: 'no_prueba_lo_pedido' });
				const ORDEN = { r: 0, e: 1, g: 2, a: 3 };
				const soloTexto = (x) => (x.grupo !== 'experiencia' && ('re'.includes(cl.get(x)) && !catalogo(x).some(exacto) || cl.get(x) === 'g' && !conCatalogo.includes(x) || vecina(x) && !catalogo(x).some(general)) ? 1 : 0);
				rows = antes.filter((x) => quedan.has(x)).map((x, i) => [x, i]).sort((a, b) => (a[0].grupo === 'experiencia') - (b[0].grupo === 'experiencia') || ORDEN[cl.get(a[0])] - ORDEN[cl.get(b[0])] || soloTexto(a[0]) - soloTexto(b[0]) || a[1] - b[1]).map((p) => p[0]);
				for (const x of rows) {
					x._c = cl.get(x);
					// La tarjeta cita primero lo que prueba la condición, y solo las experiencias que la mencionan.
					if (x.grupo !== 'experiencia') {
						// Una frase hallada por palabras sueltas en el texto del perfil no se cita entera; una raíz («soldad») se escribe completa.
						const libre = (k) => String(k.nombre).replace(/^texto del perfil[^:]*:\s*/i, '').replace(/^"|"$/g, '');
						const entera = (r) => String(B.actividad || '').split(/[^\p{L}\p{N}]+/u).find((w) => plano(w).startsWith(plano(r)));
						const ks = caps(x).filter((k) => k.tipo !== 'texto_perfil' || x._c !== 'g' || !libre(k).includes(' ')).map((k) => (k.tipo === 'texto_perfil' && entera(libre(k)) ? { ...k, nombre: `texto del perfil: "${entera(libre(k)).toLowerCase()}"` } : /^coincide con la certificaci/i.test(k.nombre) ? { ...k, tipo: 'certificacion', nombre: String(k.nombre).replace(/^coincide con la certificaci[oó]n\s*/i, '') } : k));
						if (!ks.length && enTexto(x)) ks.push({ ...caps(x)[0], nombre: `texto del perfil: "${ws.find((w) => w.startsWith(cabeza[0].slice(0, 5))).toLowerCase()}"` });
						const peso = (k) => (exacto(k.nombre) ? 0 : x._c === 'g' ? (general(k.nombre) || vecinos.has(plano(k.nombre)) ? 1 : 2) : x._c === 'a' && ACCION.test(plano(k.nombre)) ? 1 : 2) + (k.origen === 'suggested' ? 0.5 : 0); // antes lo declarado que lo sugerido por el sistema
						if (ks.length) { x.capacidades = ks.map((k, i) => [k, i]).sort((a, b) => peso(a[0]) - peso(b[0]) || a[1] - b[1]).map((p) => p[0]); x.capacidad = x.capacidades[0]; }
						if (!B.trabajos) x.experiencias_relacionadas = (x.experiencias_relacionadas || []).filter((e) => exacto(e.fragmento));
					} else if ((x.experiencias_relacionadas || []).length > 1) {
						x.experiencias_relacionadas = [...x.experiencias_relacionadas].sort((a, b) => exacto(b.fragmento) - exacto(a.fragmento));
					}
				}
				const n = (k, g2) => rows.filter((x) => k.includes(x._c) && (x.grupo === 'experiencia') === (g2 === 'exp')).length;
				const frec = new Map();
				for (const x of rows.filter((y) => y._c === 'g' && y.grupo !== 'experiencia')) { const k = (x.capacidades || [])[0]; if (k && /categoria_cpv|servicio/.test(k.tipo) && String(k.nombre).length <= 70 && (general(k.nombre) || vecinos.has(plano(k.nombre)))) frec.set(k.nombre, (frec.get(k.nombre) || 0) + 1); }
				const cerca = avisosExtra.findIndex((a) => a.includes('empresas de categorías cercanas'));
				if (cerca >= 0) avisosExtra.splice(cerca, 1);
				matiz = { mas: c.cambio === 'mas', objeto: ((s) => (probados.length ? `${s} (${probados.join(', ')})` : s))(String(B.actividad || '').replace(/^(venta|alquiler|arrendamiento|fabricaci[oó]n|suministro) de /i, '').replace(B.relacion === 'repara' && !B.exactos.every((e) => /MANTEN|REPARA/.test(plano(e)) || /MAINTENANCE|REPAIR/.test(plano(e))) ? /^(?:\S+ y )?(?:mantenimiento|reparaci[oó]n)(?: y \S+)? de (?:la |las |los |el )?/i : /^$/, '')), relacion: ACCION ? B.relacion : null, capR: n('r', 'cap'), capE: n('re', 'cap'), capG: n('g', 'cap'), capA: n('a', 'cap'), expE: n('re', 'exp'), capConExp: rows.filter((x) => x.grupo !== 'experiencia' && (x.experiencias_relacionadas || []).length).length, expR: n('r', 'exp'), generales: [...frec].sort((a, b) => b[1] - a[1]).slice(0, 2).map((p) => p[0]) };
			}
		}
