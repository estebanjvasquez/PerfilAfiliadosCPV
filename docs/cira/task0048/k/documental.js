// TASK-0048 · respuesta documental con respaldo (cira-fragmento-1). Se inserta en «Compilar». Publica una afirmación del modelo solo si cita
// fragmentos entregados en ESTE turno y esos fragmentos la sostienen. Lo demás se descarta y se dice qué dato falta.
const CONOC = (() => { for (const n of ['Componer 2', 'Componer']) try { const j = $(n).first().json; if (j && j.conocimiento) return j.conocimiento; } catch (e) {} return { estado: 'sin_consulta', fragmentos: [] }; })();
// Las fichas manuales del panel también se citan: mismo trato que un fragmento de la web.
const FRAG = new Map([...(est.fuentes || []).flatMap((f) => f.puntos.map((p) => [String(p.id), { id: p.id, titulo: f.titulo, seccion: p.tema, texto: p.texto, url: ((f.enlaces || [])[0] || {}).url || null, publicado: null, comprobado: f.consultada }])), ...(CONOC.fragmentos || []).map((f) => [String(f.id), f])]);
const NEUTRAS = new Set('SOBRE ENTRE DESDE HASTA PARA COMO CUANDO DONDE ESTA ESTE ESTOS ESTAS TAMBIEN ADEMAS PUEDE PUEDEN TIENE TIENEN SEGUN CAMARA EMPRESA EMPRESAS AFILIADA AFILIADAS AFILIADOS TODOS TODAS OTROS OTRAS MISMO MISMA FUERON FUERA SERIA CADA CUENTA PREVISTO PREVISTA TODAVIA PASADO PASADA AHORA FECHA CANTIDAD NUMERO TOTAL AUMENTO AUMENTARON CRECIO'.split(' '));
const quitaT = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
const raicesDe = (s) => quitaT(s).split(/[^A-Z0-9]+/).filter((w) => w.length >= 5 && !NEUTRAS.has(w)).map((w) => w.slice(0, 5));
const numerosDe = (s) => (String(s).match(/\d+(?:[.,:]\d+)*/g) || []).map((x) => x.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
const LETRAS = { DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5, SEIS: 6, SIETE: 7, OCHO: 8, NUEVE: 9, DIEZ: 10, ONCE: 11, DOCE: 12 };
const MESES = 'ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE'.split(' ');
const DIA = { MONDAY: 'LUNES', TUESDAY: 'MARTES', WEDNESDAY: 'MIERCOLES', THURSDAY: 'JUEVES', FRIDAY: 'VIERNES', SATURDAY: 'SABADO', SUNDAY: 'DOMINGO' };
const MES_EN = 'JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ');
// «No incluye», «no figura»: decir que la fuente no lo trae. Vale con la cita, salvo que la fuente sí traiga lo que se niega.
const AUSENCIA = /\bNO (?:LA |LO |LOS |LAS |SE |ME |TE )?(?:INCLUYE|FIGURA|APARECE|ESTA|CONSTA|INDICA|MENCIONA|DICE|ENUMERA|NOMBRA|ESPECIFICA|INFORMA|PRECISA|DETALLA|TENGO|ENCUENTRO|INCLUDE|LIST|MENTION)[NS]?\b/;
const HOY = pre.hoy || new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10);
const EN_INGLES = /\b(the|what|when|who|which|how|does|need|can)\b/i.test(pre.chatInput) && !/[áéíóúñ¿]|\b(que|cual|como|para|quien)\b/i.test(pre.chatInput);
function motivoSinRespaldo(dicho, fs, enOtroIdioma) {
	// La fecha de hoy la recibe el modelo aparte: nombrarla no es un dato sin fuente.
	const texto = dicho.replace(new RegExp(`${Number(HOY.slice(8))} de ${MESES[Number(HOY.slice(5, 7)) - 1]}(?: de ${HOY.slice(0, 4)})?`, 'i'), 'hoy');
	const base = fs.map((f) => [f.titulo, f.seccion, f.texto, f.publicado].join(' ')).join(' \n ');
	const B = quitaT(base), T = quitaT(texto);
	// La edad de algo se calcula con el año de hoy, que el modelo recibe aparte.
	const nb = [...numerosDe(base).map(Number), ...(/\bANOS\b|\bYEARS\b/.test(T) ? [Number(HOY.slice(0, 4))] : [])], conteos = new Set(base.split(/[.;\n]/).map((o) => o.split(/,| y | e /).filter((x) => x.trim()).length).filter((n) => n > 1));
	const deriva = (n) => nb.some((a, i) => nb.some((b, j) => i !== j && (a + b === n || a - b === n))) || conteos.has(n);
	// Un porcentaje vale si sale de dos cifras citadas. Un número en letras que ya venía en la pregunta («los dos cursos») no es un dato nuevo.
	const porcentajes = new Set((texto.match(/\d+(?:[.,]\d+)?(?= ?%)/g) || []).map((x) => Number(x.replace(',', '.')))), P = quitaT(pre.chatInput);
	const dichos = numerosDe(texto).map(Number).filter((x) => nb.includes(x)), op = new Set(dichos).size > 1 ? dichos : nb;
	const esPorcentaje = (n) => op.some((a) => op.some((b) => b > 0 && a !== b && (Math.abs(Math.abs(a - b) / b * 100 - n) < 1 || Math.abs(a / b * 100 - n) < 1)));
	const declarados = [...numerosDe(texto).filter((x) => !x.includes(':')).map(Number), ...T.split(/[^A-Z]+/).filter((w) => LETRAS[w] && !B.includes(w) && !new RegExp(`\\b${w}\\b`).test(P)).map((w) => LETRAS[w])];
	const ajeno = declarados.find((n) => !nb.includes(n) && !(porcentajes.has(n) ? esPorcentaje(n) : deriva(n)));
	if (ajeno !== undefined) return `cifra sin respaldo: ${ajeno}`;
	if ((texto.match(/\d+:\d+/g) || []).some((h) => !base.includes(h))) return 'hora sin respaldo';
	// Nombres propios que no están en lo citado ni en la pregunta.
	const conocidos = B + ' ' + quitaT(pre.chatInput) + ' CIRA VENEZUELA ' + (enOtroIdioma ? ' CHAMBER FORUM FAIR PETROLEUM MEMBERS MEMBERSHIP BOARD STATE COURSE CHAPTER ' + [...MES_EN.filter((_, i) => B.includes(MESES[i])), ...Object.keys(DIA).filter((d) => B.includes(DIA[d]))].join(' ') : '');
	const nombre = (texto.match(/(?<=[\p{L}\d,;] )\p{Lu}[\p{L}]{3,}/gu) || []).find((w) => !conocidos.includes(quitaT(w)));
	if (nombre) return `nombre sin respaldo: ${nombre}`;
	const aus = T.match(AUSENCIA);
	if (aus) {
		// Lo negado no puede estar en la fuente: «no incluye Falcón» cuando sí lo incluye.
		const negado = quitaT(texto).slice(aus.index + aus[0].length).split(/[.;]/)[0].split(/[^A-Z0-9]+/).filter((w) => w.length >= 4 && !NEUTRAS.has(w));
		if (negado.length && negado.every((w) => B.includes(w.slice(0, 6))) && !B.split(/[.;\n]/).some((o) => /\b(NO|NI|SIN)\b/.test(o) && negado.some((w) => o.includes(w.slice(0, 6))))) return 'niega algo que la fuente sí dice';
		return null;
	}
	const futura = [...T.matchAll(/(\d{1,2}) DE ([A-Z]+) DE (\d{4})/g)].some((m) => MESES.includes(m[2]) && `${m[3]}-${String(MESES.indexOf(m[2]) + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}` > HOY);
	if (!enOtroIdioma) {
		const r = raicesDe(texto), hay = new Set(raicesDe(base));
		if (r.length && r.filter((x) => hay.has(x)).length / r.length < 0.5) return 'contenido sin respaldo';
		if (/\b(NO|NUNCA|NINGUN[AO]?|JAMAS)\b/.test(T) && !/\b(NO|NUNCA|NINGUN[AO]?|SIN|SALVO|EXCEPTO|DISTINGUE|DIFERENCIA)\b/.test(B) && !(futura && /\b(TODAVIA|AUN) NO\b|^NO\b/.test(T))) return 'negación sin respaldo';
	}
	// Un evento pasado no se anuncia como futuro.
	for (const m of T.matchAll(/(\d{1,2})(?: AL \d{1,2})? DE ([A-Z]+)(?: DE (\d{4}))/g)) {
		const mes = MESES.indexOf(m[2]); if (mes < 0) continue;
		const f = `${m[3]}-${String(mes + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
		if (f < HOY && /\b(SERA|SERAN|EMPIEZA|COMIENZA|HABRA|ABRIRA|TENDRA|INICIARA|PROXIM[AO])\b/.test(T)) return 'fecha pasada anunciada como futura';
	}
	return null;
}
function documental(it) {
	// En una pregunta mixta el intérprete puede contestar con respuesta + puntos en vez de afirmaciones: vale igual.
	// En una orientación pasa lo mismo cuando los puntos son de la web: cada oración se comprueba y se cita por separado.
	const web = textos(it.puntos).map(String).filter((p) => (CONOC.fragmentos || []).some((f) => String(f.id) === p)), suelta = !(it.afirmaciones || []).length && typeof it.respuesta === 'string';
	const sueltas = suelta && it.tipo === 'busqueda' && textos(it.puntos).length ? [[it.respuesta, it.puntos]] : suelta && it.tipo === 'orientacion' && web.length ? it.respuesta.split(/(?<=[.;!?])\s+/).filter((o) => o.trim() && !/^¿/.test(o)).map((o) => [o.replace(/;$/, '.'), web]) : [];
	const pares = [...(Array.isArray(it.afirmaciones) ? it.afirmaciones : []), ...sueltas].map((x) => (Array.isArray(x) ? { texto: x[0], refs: x[1] } : x && typeof x === 'object' ? { texto: x.texto, refs: x.refs || x.fuentes } : null)).filter((x) => x && typeof x.texto === 'string');
	const buenas = [], malas = [];
	for (const p of pares.slice(0, 12)) {
		const texto = p.texto.replace(/https?:\/\/\S+/g, '').replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim();
		// El modelo a veces copia mal la huella del id: vale el fragmento de esa misma sección entregado en este turno. La frase se comprueba igual.
		const refs = textos(p.refs).map(String).map((r) => (FRAG.has(r) ? r : [...FRAG.keys()].find((k) => /-/.test(r) && k.replace(/-[^-]*$/, '') === r.replace(/-[^-]*$/, '')) || r)), fs = refs.map((r) => FRAG.get(r)).filter(Boolean);
		const motivo = !texto ? 'vacía' : !fs.length || fs.length < refs.length ? 'cita que no se entregó' : motivoSinRespaldo(texto, fs, EN_INGLES);
		if (motivo) malas.push({ motivo }); else buenas.push({ texto, refs, fuentes: fs.map((f) => ({ id: f.id, titulo: f.titulo, url: f.url, publicado: f.publicado || null })) });
	}
	const falta = textos(it.falta).map((x) => String(x).replace(/[<>{}]/g, '').replace(/\d+/g, '').replace(/\s+/g, ' ').trim().replace(/[.;:]+$/, '').replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (x) => x.toLowerCase())).filter((x) => x.length > 2).slice(0, 4);
	const pidio = pares.length > 0 || falta.length > 0;
	// Si se descartó todo o una parte, se dice: callarlo haría pasar por completa una respuesta incompleta.
	if (malas.length && !falta.length) falta.push(buenas.length ? 'el resto de lo que preguntaste' : 'esa información');
	if (malas.length) validacion.corregidos.push(`afirmaciones descartadas: ${malas.map((m) => m.motivo).join('; ')}`);
	return { pidio, afirmaciones: buenas, falta, descartadas: malas.length, fallo: CONOC.estado === 'fallo', fechas: [...new Set(buenas.flatMap((b) => b.fuentes.map((f) => f.publicado)).filter(Boolean))].sort() };
}
