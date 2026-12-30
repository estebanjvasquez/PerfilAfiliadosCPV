// TASK-0048 · respuesta documental con respaldo (cira-fragmento-1). Se inserta en «Compilar», antes de cualquier evento: avance, final y JSON
// leen esta única decisión. Una afirmación del modelo se publica con sus palabras solo si UNA proposición de lo que cita dice lo mismo (sujeto,
// relación, polaridad, valor, unidad, fecha y alcance). Si no se puede comprobar, sale el pasaje literal que responde; si no lo hay, se dice qué falta.
const CONOC = (() => { for (const n of ['Componer 2', 'Componer']) try { const j = $(n).first().json; if (j && j.conocimiento) return j.conocimiento; } catch (e) {} return { estado: 'sin_consulta', fragmentos: [] }; })();
// Referencias del turno: el índice corto que vio el modelo (D1, D2…) o el id completo. Nada de prefijos; si una clave sirve para dos textos, no sirve.
const FRAG = (() => {
	const m = new Map(), pon = (k, f) => m.set(String(k), m.has(String(k)) && m.get(String(k)) !== f ? null : f);
	// Las fichas manuales del panel también se citan: mismo trato que un fragmento de la web.
	for (const f of est.fuentes || []) for (const p of f.puntos) pon(p.id, Object.freeze({ id: p.id, titulo: f.titulo, seccion: p.tema, texto: p.texto, url: ((f.enlaces || [])[0] || {}).url || null, publicado: null, comprobado: f.consultada, panel: true, ambito: f.ambito || 'general', borrador: f.estado !== 'aprobada' }));
	for (const x of CONOC.fragmentos || []) { const f = Object.freeze({ ...x }); pon(f.id, f); if (f.ref && f.ref !== String(f.id)) pon(f.ref, f); }
	for (const [ref, id] of Object.entries(CONOC.fichas || {})) if (m.get(id)) pon(ref, m.get(id));
	return m;
})();
const HOY = pre.hoy || new Date(Date.now() - 4 * 3600 * 1000).toISOString().slice(0, 10);
const EN_INGLES = /\b(the|what|when|who|which|how|does|need|can)\b/i.test(pre.chatInput) && !/[áéíóúñ¿]|\b(que|cual|como|para|quien)\b/i.test(pre.chatInput);

const RESPALDO = (() => {
	const llano = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase(), L = (s) => new Set(s.split(' ')), tabla = (s) => new Map(s.trim().split(/\s+/).flatMap((x) => { const [a, b] = x.split(':'); return b.split(',').map((w) => [w, a]); }));
	// ── Vocabulario. Un sinónimo que no esté aquí no se adivina: la frase pasa a cita literal. ──
	const VACIAS = L('EL LA LOS LAS LO UN UNA AL SU SUS TU TUS MI SE TE ME NOS LE LES Y E DE DEL EN A CON POR PARA SOBRE COMO ESTE ESTA ESTOS ESTAS ESE ESA ESOS ESAS ESO ESTO AQUEL ELLOS ELLAS ELLA TAMBIEN ADEMAS ASI YA SII MEDIANTE THE AN OF TO IN ON AT FOR WITH BY AS AND ITS IT THEY THEIR YOUR YOU THIS THAT THESE THOSE ALSO THERE');
	const DET = L('EL LA LOS LAS LO UN UNA SU SUS TU TUS MI ESTE ESTA ESTOS ESTAS ESE ESA CADA THE AN A ITS THEIR YOUR EACH'), PREP = { DE: 'DE', DEL: 'DE', OF: 'DE', AL: 'A', A: 'A', TO: 'A', EN: 'EN', IN: 'EN', ON: 'EN', AT: 'EN', CON: 'CON', WITH: 'CON', POR: 'POR', BY: 'POR', PARA: 'PARA', FOR: 'PARA', SOBRE: 'SOBRE', ABOUT: 'SOBRE', CONTRA: 'CONTRA', AGAINST: 'CONTRA', HACIA: 'HACIA', MEDIANTE: 'CON' };
	// Lo que cambia el alcance de una frase. Va pegado a la palabra que afecta: si no coincide, no es la misma afirmación.
	const OPS = tabla('SOLO:SOLO,SOLAMENTE,UNICAMENTE,EXCLUSIVAMENTE,EXCLUSIVO,EXCLUSIVA,EXCLUSIVOS,EXCLUSIVAS,UNICO,UNICA,ONLY,SOLELY,EXCLUSIVELY TODOS:TODO,TODA,TODOS,TODAS,CUALQUIER,CUALQUIERA,SIEMPRE,TOTALMENTE,ALL,ANY,ALWAYS,EVERYONE CADA:CADA,EACH,EVERY ALGUNOS:ALGUN,ALGUNA,ALGUNOS,ALGUNAS,VARIOS,VARIAS,CIERTOS,CIERTAS,MAYORIA,PARTE,MUCHOS,MUCHAS,POCOS,POCAS,GENERALMENTE,NORMALMENTE,HABITUALMENTE,SOME,SEVERAL,MOST,MANY,FEW,USUALLY,SOMETIMES EXCEPTO:SALVO,EXCEPTO,EXCEPT,UNLESS PODER:PUEDE,PUEDEN,PUEDES,PUEDO,PODRA,PODRAN,PODRAS,PODRIA,PODRIAN,PODRIAS,PODER,POSIBILIDAD,OPORTUNIDAD,CAN,MAY,COULD,MIGHT,OPPORTUNITY DEBER:DEBE,DEBEN,DEBES,DEBERA,DEBERAN,DEBERAS,OBLIGATORIO,OBLIGATORIA,OBLIGATORIAMENTE,MUST,SHOULD,MANDATORY SI:SI,CUANDO,IF,WHEN,WHENEVER CAUSA:PORQUE,BECAUSE QUE:QUE,QUIEN,QUIENES,CUYO,CUYA,WHICH,WHO,WHOSE,WHERE,DONDE O:O,U,OR ENTRE:ENTRE,BETWEEN AUN:AUN,TODAVIA,YET,STILL AHORA:ACTUALMENTE,HOY,AHORA,CURRENTLY,NOW,TODAY SEGUN:SEGUN CASI:CASI,APROXIMADAMENTE,ALREDEDOR,CERCA,UNOS,UNAS,APPROXIMATELY,AROUND,NEARLY,ALMOST MAS:MAS,MORE MENOS:MENOS,LESS,FEWER RESP:RESPECTIVAMENTE,RESPECTIVELY DESDE:DESDE,SINCE,FROM HASTA:HASTA,UNTIL,TILL ANTES:ANTES,BEFORE TRAS:DESPUES,TRAS,AFTER SINO:SINO,PERO,AUNQUE,BUT,ALTHOUGH,THOUGH,HOWEVER,MIENTRAS,WHILE,WHEREAS');
	const NIEGA = L('NO NUNCA JAMAS NI SIN TAMPOCO NINGUN NINGUNA NINGUNO NADIE NADA NOT NEVER WITHOUT NEITHER NOR NONE NOBODY CANNOT');
	const LEVES = L('ES SON SEA SEAN SER SERA SERAN FUE FUERON ERA ERAN SIDO ESTAN ESTAR ESTARA ESTARAN ESTUVO ESTUVIERON HAY HABRA HUBO HABER HA HAN HAYA TIENE TIENEN TIENES TENDRA TENDRAN TENDRIAS TENDRIA TENER TUVO TUVIERON CUENTA CUENTAN CUENTAS CONTO CONTARON DISPONE DISPONEN DISPONES EXISTE EXISTEN QUEDA QUEDAN APARECE APARECEN FIGURA FIGURAN IS ARE WAS WERE BE BEEN WILL WOULD HAS HAVE HAD EXIST EXISTS DOES DO DID'), SERES = L('ES SON SER SERA SERAN FUE FUERON ERA ERAN SIDO HA HAN ESTA ESTAN ESTARA ESTARAN IS ARE WAS WERE BE BEEN');
	const RAICES = tabla('INCLUIR:INCLU,INCLUY,COMPREND,ABARC,CONTIEN,CONTEN COSTAR:CUEST,COST REQUERIR:REQUIER,REQUER,EXIG,NECESIT INICIAR:INICI,COMIENZ,COMENZ,EMPIEZ,EMPEZ,ARRANC TERMINAR:TERMIN,FINALIZ,CULMIN,CONCLUY,CONCLU ABRIR:ABR CERRAR:CIERR,CERR REALIZAR:REALIZ,CELEBR,EFECTU PRESENTAR:PRESENT,ENTREG,CONSIGN RECIBIR:RECIB,OBTIEN,OBTEN,ACCED OFRECER:OFREC,BRIND ATENDER:ATIEND,ATEND REUNIR:REUN FUNDAR:FUND,CRE,CONSTITUY REVISAR:REVIS EVALUAR:EVALU FIRMAR:FIRM RECOMENDAR:RECOMIEND,RECOMEND,SUGIER,SUGER CONTACTAR:CONTACT CONSTITUIR:CONSTITU MOVER:MUEV,MOV LIBERAR:LIBER PARTICIPAR:PARTICIP PASAR:PAS RENOVAR:RENUEV,RENOV PAGAR:PAG,ABON DURAR:DUR ORGANIZAR:ORGANIZ TRATAR:TRAT,ABORD LLAMAR:LLAM,DENOMIN,CONOC DISTINGUIR:DISTING,DISTINGU,DIFERENCI CONTRATAR:CONTRAT SUPERAR:SUPER COMPRAR:COMPR,ADQUIR,ADQUIER VENDER:VEND APROBAR:APRUEB,APROB RECHAZAR:RECHAZ PRESIDIR:PRESID DIRIGIR:DIRIG ELEGIR:ELIG,ELEG,DESIGN COORDINAR:COORDIN ADMINISTRAR:ADMINISTR PUBLICAR:PUBLIC APOYAR:APOY CERTIFICAR:CERTIFIC EMITIR:EMIT SUMINISTRAR:SUMINISTR COBRAR:COBR PERMITIR:PERMIT PROHIBIR:PROHIB DEPENDER:DEPEND PRODUCIR:PRODUC,PRODUJ OPERAR:OPER ASISTIR:ASIST,ACUD VOTAR:VOT INSCRIBIR:INSCRIB VENCER:VENC AUMENTAR:AUMENT,CREC,INCREMENT REDUCIR:REDUC,REDUJ,DISMINUY,DISMINU PATROCINAR:PATROCIN IMPARTIR:IMPART,DICT ENVIAR:ENVI VISITAR:VISIT DECLARAR:DECLAR EXPORTAR:EXPORT IMPORTAR:IMPORT TRANSPORTAR:TRANSPORT ALQUILAR:ALQUIL REPARAR:REPAR FABRICAR:FABRIC CUBRIR:CUBR');
	const FIN = /^(?:A|AN|AS|E|EN|ES|O|IO|ARON|IERON|YERON|YO|ERON|ARA|ARAN|ARAS|ERA|ERAN|ERAS|IRA|IRAN|IRAS|ABA|ABAN|IA|IAN|AMOS|EMOS|IMOS|ARIA|ERIA|IRIA|ARIAS|IRIAS|ERIAS)$/, INF = /^(?:AR|ER|IR|R)(?:SE|TE|ME|NOS|LO|LA|LOS|LAS)?$/, PART = /^(?:AD|ID|D)[OA]S?$/, GER = /^(?:ANDO|IENDO|YENDO)$/;
	const SUELTAS = tabla('ABRIR:ABIERTO,ABIERTA,ABIERTOS,ABIERTAS,APERTURA CERRAR:CIERRE COSTAR:PRECIO,PRECIOS DURAR:DURACION AFILIAR:AFILIACION,AFILIARSE,AFILIARTE,AFILIARME,AFILIARNOS,AFILIAR,MEMBRESIA AFILIADO:AFILIADO,AFILIADA,AFILIADOS,AFILIADAS COMIDA:COMIDA,COMIDAS GRATIS:GRATIS,GRATUITO,GRATUITA,GRATUITOS,GRATUITAS EMPRESA:EMPRESA,EMPRESAS,COMPANIA,COMPANIAS PREFERENTE:PREFERENCIAL,PREFERENCIALES,PREFERENTE,PREFERENTES INTEGRANTE:INTEGRANTE,INTEGRANTES DIRECTIVA:DIRECTIVA TELEFONO:TELEFONO,TELEFONOS CORREO:CORREO,EMAIL');
	const INGLES = tabla('INCLUIR:INCLUDE,CONTAIN,COMPRISE COSTAR:COST,PRICE REQUERIR:REQUIRE,NEED INICIAR:START,BEGIN,BEGAN TERMINAR:END,FINISH ABRIR:OPEN CERRAR:CLOSE REALIZAR:HELD,HOLD PRESENTAR:SUBMIT,PRESENT,PROVIDE,PROVID RECIBIR:RECEIVE,RECEIV,GET,OBTAIN OFRECER:OFFER ATENDER:SERVE,SERV REUNIR:MEET,MET FUNDAR:FOUND,CREATE,CREAT,ESTABLISH REVISAR:REVIEW FIRMAR:SIGN RECOMENDAR:RECOMMEND,SUGGEST CONTACTAR:CONTACT PARTICIPAR:PARTICIPATE,PARTICIPAT RENOVAR:RENEW PAGAR:PAY,PAID DURAR:LAST ORGANIZAR:ORGANIZE,ORGANIZ CONTRATAR:HIRE,HIR SUPERAR:EXCEED COMPRAR:BUY,PURCHASE,ACQUIRE,ACQUIR VENDER:SELL,SOLD APROBAR:APPROVE,APPROV PRESIDIR:CHAIR PUBLICAR:PUBLISH TRATAR:DISCUSS LIBERAR:RELEASE,RELEAS ASISTIR:ATTEND PATROCINAR:SPONSOR PERMITIR:ALLOW PROHIBIR:PROHIBIT CUBRIR:COVER');
	const NOMBRES = tabla('CURSO:COURSE,COURSES CAPITULO:CHAPTER,CHAPTERS FORO:FORUM,FORUMS FERIA:FAIR,FAIRS CAMARA:CHAMBER MIEMBRO:MEMBER,MEMBERS AFILIAR:MEMBERSHIP,JOIN,APPLY AFILIADO:AFFILIATED,AFFILIATE,AFFILIATES,AFILIATED EMPRESA:COMPANY,COMPANIES,FIRM,FIRMS JORNADA:CONFERENCE,WORKSHOP,EVENT INSCRIPCION:REGISTRATION,ENROLLMENT ALMUERZO:LUNCH CENA:DINNER DESAYUNO:BREAKFAST COMIDA:MEAL,MEALS ALOJAMIENTO:ACCOMMODATION,LODGING TRANSPORTE:TRANSPORT,TRANSPORTATION GRATIS:FREE UNIDAD:UNIT,UNITS HORA:HOUR,HOURS DIA:DAY,DAYS SEMANA:WEEK,WEEKS MES:MONTH,MONTHS ANO:YEAR,YEARS SOLDADURA:WELDING PINTURA:PAINTING SEGURIDAD:SAFETY,SECURITY ELECTRICIDAD:ELECTRICITY CUOTA:FEE,FEES,DUES TARIFA:RATE,RATES PREFERENTE:PREFERENTIAL,PREFERRED BOLETIN:BULLETIN,NEWSLETTER TECNICO:TECHNICAL MENSUAL:MONTHLY ANUAL:ANNUAL,YEARLY DIRECTORIO:DIRECTORY DIGITAL:DIGITAL ESPACIO:SPACE COMITE:COMMITTEE,COMMITTEES TRABAJO:WORKING,WORK REQUISITO:REQUIREMENT,REQUIREMENTS DOCUMENTO:DOCUMENT,DOCUMENTS CARTA:LETTER POSTULACION:NOMINATION,APPLICATION,APPLICATIONS REPRESENTANTE:REPRESENTATIVE LEGAL:LEGAL VIGENTE:CURRENT,VALID PRIMER:FIRST SEGUNDO:SECOND TERCER:THIRD LUNES:MONDAY,MONDAYS MARTES:TUESDAY,TUESDAYS MIERCOLES:WEDNESDAY JUEVES:THURSDAY VIERNES:FRIDAY,FRIDAYS SABADO:SATURDAY DOMINGO:SUNDAY EXPOSITOR:EXHIBITOR,EXHIBITORS VISITANTE:VISITOR,VISITORS PARTICIPANTE:PARTICIPANT,PARTICIPANTS,ATTENDEE,ATTENDEES PERSONA:PERSON,PEOPLE OFICINA:OFFICE SEDE:HEADQUARTERS TEMA:TOPIC,TOPICS BENEFICIO:BENEFIT,BENEFITS GUIA:GUIDE EXAMEN:EXAM,EXAMINATION CERTIFICADO:CERTIFICATE MATERIAL:MATERIAL,MATERIALS PROVEEDOR:SUPPLIER,SUPPLIERS SERVICIO:SERVICE,SERVICES EQUIPO:EQUIPMENT GAS:GAS PETROLEO:OIL,PETROLEUM LINEA:ONLINE PRESENCIAL:IN-PERSON DESCUENTO:DISCOUNT,DISCOUNTS TALLER:SHOP DOLAR:DOLLAR,DOLLARS');
	const DIGITOS = { DOS: 2, TRES: 3, CUATRO: 4, CINCO: 5, SEIS: 6, SIETE: 7, OCHO: 8, NUEVE: 9, DIEZ: 10, ONCE: 11, DOCE: 12, TRECE: 13, CATORCE: 14, QUINCE: 15, VEINTE: 20, TREINTA: 30, CUARENTA: 40, CINCUENTA: 50, CIEN: 100, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5, SIX: 6, SEVEN: 7, EIGHT: 8, NINE: 9, TEN: 10, ELEVEN: 11, TWELVE: 12, TWENTY: 20, THIRTY: 30, FORTY: 40, FIFTY: 50 };
	const MESES = 'ENERO FEBRERO MARZO ABRIL MAYO JUNIO JULIO AGOSTO SEPTIEMBRE OCTUBRE NOVIEMBRE DICIEMBRE'.split(' '), MESES_EN = 'JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ');
	const RL = (s) => new Set(s.split(' ').map((x) => raiz(x))), TIEMPO = new Set(), DE_DOCUMENTO = new Set();
	// «Tiene almuerzo» por «incluye almuerzo»: el verbo se puede aligerar, nunca cambiar por otro.
	const ALIGERA = L('INCLUIR RECIBIR PARTICIPAR REALIZAR DURAR');

	const raiz = (w) => { if (w.length <= 3) return w; let r = w.replace(/CES$/, 'Z').replace(/([^AEIOU])ES$/, '$1').replace(/S$/, ''); return r.length > 3 ? r.replace(/[AOE]$/, '') : r; };
	RL('HORA DIA SEMANA MES ANO MINUTO').forEach((x) => TIEMPO.add(x)); RL('LISTA FUENTE DOCUMENTO INFORMACION CALENDARIO NOTICIA NOTA AVISO PAGINA GUIA FICHA REGISTRADO INDICADO MENCIONADO ENUMERADO PUBLICADO MANERA').forEach((x) => DE_DOCUMENTO.add(x));
	const verbo = (w) => { for (let n = Math.min(w.length, 11); n >= 3; n--) { const c = RAICES.get(w.slice(0, n)); if (!c) continue; const s = w.slice(n); if (!s) continue; const t = FIN.test(s) ? 'fin' : INF.test(s) ? 'inf' : PART.test(s) ? 'part' : GER.test(s) ? 'inf' : null; if (t) return [c, t, s]; } return null; };
	const verboEn = (w) => { for (const b of [w, w.replace(/S$/, ''), w.replace(/ES$/, ''), w.replace(/D$/, ''), w.replace(/ED$/, ''), w.replace(/ING$/, '')]) if (INGLES.has(b)) return [INGLES.get(b), /ING$/.test(w) && b !== w ? 'inf' : /ED$|^HELD$|^SOLD$|^PAID$/.test(w) ? 'ed' : 'fin', '']; return null; };
	const enIngles = (s) => (String(s).match(/\b(the|is|are|was|of|and|to|with|for|at|on|will|you|by|must|has)\b/gi) || []).length > (String(s).match(/\b(el|la|los|las|de|del|que|con|para|en|un|una|por)\b/gi) || []).length;

	/** Texto → piezas: palabras de contenido con su preposición y sus marcas de alcance, cantidades con unidad y fechas completas. */
	function leer(texto) {
		const en = enIngles(texto), T = [], pon = (o) => ` §${T.push(o) - 1}§ `, p2 = (x) => String(x).padStart(2, '0');
		const mes = (m) => { const w = llano(m).replace('SETIEMBRE', 'SEPTIEMBRE'); return p2((MESES.indexOf(w) + 1) || (MESES_EN.indexOf(w) + 1)); }, ES = '(enero|febrero|marzo|abril|mayo|junio|julio|agosto|sep?tiembre|octubre|noviembre|diciembre)', EN = '(january|february|march|april|may|june|july|august|september|october|november|december)';
		const f = (d, m, a, raw) => pon({ k: 'd', c: `F${a || '*'}-${m}-${p2(d)}`, raw }), rango = (d, h, m, a, raw) => pon({ k: 'd', c: `R${a || '*'}-${m}-${p2(d)}/${p2(h)}`, raw });
		let s = ' ' + String(texto).replace(/C[áa]mara\s+(?:Petrolera(?:\s+de\s+Venezuela)?|Ejemplo)/g, 'Cámara').replace(/[«»“”"*]/g, ' ').replace(/\s[—–-]\s|—/g, ' , ').replace(/[()]/g, ' , ').replace(/\bs[ií],?(?=\s+(?:pasa|incluye|es|tiene))/gi, (x) => (/í/.test(x) ? ' sii ' : x)) + ' ';
		if (en) s = s.replace(/commercial (?:registry|registration|register)/gi, 'registro mercantil').replace(/board of directors|\bboard\b/gi, 'junta directiva').replace(/(?:the )?company['’]s /gi, '').replace(/take(s)? place|took place/gi, 'held').replace(/more than/gi, 'more de').replace(/up to/gi, 'until').replace(/at least/gi, 'al menos');
		s = s.replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (x, a, m, d) => f(d, m, a, x)).replace(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g, (x, d, m, a) => f(d, p2(m), a, x))
			.replace(new RegExp(`(\\d{1,2})[°º]? ?(?:al?|y|-|–) ?(\\d{1,2}) de ${ES}(?: del? (\\d{4}))?`, 'gi'), (x, d, h, m, a) => rango(d, h, mes(m), a, x)).replace(new RegExp(`(\\d{1,2})[°º]? de ${ES}(?: del? (\\d{4}))?`, 'gi'), (x, d, m, a) => f(d, mes(m), a, x))
			.replace(new RegExp(`\\b${EN} (\\d{1,2})(?:st|nd|rd|th)?(?: ?(?:-|–|to|and) ?(\\d{1,2})(?:st|nd|rd|th)?)?(?!\\d)(?:,? (\\d{4}))?`, 'gi'), (x, m, d, h, a) => (h ? rango(d, h, mes(m), a, x) : f(d, mes(m), a, x))).replace(new RegExp(`(\\d{1,2})(?:st|nd|rd|th)? (?:of )?${EN}(?:,? (\\d{4}))?`, 'gi'), (x, d, m, a) => f(d, mes(m), a, x))
			.replace(new RegExp(`\\b(?:${ES}|${EN})(?: del?)? (\\d{4})\\b`, 'gi'), (x, m, n, a) => pon({ k: 'd', c: `M${a}-${mes(m || n)}`, raw: x })).replace(/\b((?:19|20)\d{2}) ?(?:-|–|al|a) ?((?:19|20)\d{2})\b/g, (x, a, b) => pon({ k: 'd', c: `P${a}/${b}`, raw: x }))
			.replace(/\b(\d{1,2}):(\d{2})(?: ?(a\. ?m\.|p\. ?m\.|am|pm)\b\.?)?/gi, (x, h, m, ap) => ` §h${p2((ap ? Number(h) % 12 : Number(h)) + (/^p/i.test(ap || '') ? 12 : 0))}:${m}§ `).replace(/§h(\S+)§\s+(?:a|to|hasta|until|-|–)\s+(?:las? )?§h(\S+)§/gi, (x, a, b) => pon({ k: 'd', c: `K${a}/${b}`, raw: `${a} a ${b}` })).replace(/§h(\S+?)§/g, (x, a) => pon({ k: 'd', c: `H${a}`, raw: a }))
			.replace(/\b((?:19|20)\d{2})\b(?! ?(?:%|[.,]\d|unidad|d[óo]lar|bol[íi]var|euro|persona|empresa|hora|expositor|visitante|asistente|miembro|afiliad|unit|dollar|people|metro|barril))/gi, (x, a) => pon({ k: 'd', c: `A${a}`, raw: a }))
			.replace(/(US\$|USD|\$|€|Bs\.?)\s?(\d[\d.,]*\d|\d)/g, (x, m, v) => ` ${v} ${m === '€' ? 'euros' : /^B/.test(m) ? 'bolivares' : 'dolares'} `).replace(/(\d)\s?(?:%|por ciento\b|percent\b)/gi, '$1 PORCIENTO ');
		const R = [], pal = s.match(/§\d+§|\d+(?:[.,]\d+)*|[\p{L}]+(?:-[\p{L}]+)*(?:['’]t)?|[,;:|•·]/gu) || [];
		let prep = null, det = false, ops = [], neg = false, tu = false, elip = false, ni = false;
		const suelta = (o) => { R.push({ prep, det, ops: ops.sort().join('+'), neg, tu, elip, ni, ...o }); elip = false; ni = false; prep = null; det = false; ops = []; neg = false; tu = false; };
		for (let i = 0; i < pal.length; i++) {
			const raw = pal[i], w = llano(raw), sig = llano(pal[i + 1] || ''), ant = llano(pal[i - 1] || '');
			if (/^[,;:|•·]$/.test(raw)) { R.push({ k: 'p', c: raw }); continue; }
			if (raw[0] === '§') { suelta(T[Number(raw.slice(1, -1))]); continue; }
			if (/^\d/.test(raw) || DIGITOS[w] && !(w === 'TEN')) {
				const v = DIGITOS[w] || Number(raw.replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.')); let u = null, j = i + 1;
				if (pal[j] && /^\p{L}/u.test(pal[j]) && !VACIAS.has(sig) && !OPS.has(sig) && !LEVES.has(sig) && !NIEGA.has(sig)) { u = sig === 'PORCIENTO' ? '%' : palabra(pal[j], en).c; i = j; }
				suelta({ k: 'n', c: `N${v}|${u || ''}`, v, u, raw: raw + (u ? (u === '%' ? ' %' : ' ' + pal[j]) : ''), pal: u && u !== '%' ? pal[j] : null }); continue;
			}
			if (w === 'ESTA' && /á/i.test(raw)) { suelta({ k: 'w', c: 'LEVE', v: 'leve', raw, w }); continue; }
			if (/N['’]T$/.test(w)) { neg = true; continue; }
			// «No incluye X ni ofrece Y»: dos cláusulas negadas; «no ofrece X ni Y»: dos objetos de la misma.
			if (w === 'NI' && R.some((t) => t.neg) && pal[i + 2] && /^\p{L}/u.test(pal[i + 2]) && !PREP[llano(pal[i + 2])] && palabra(pal[i + 1], en).v === 'fin') { R.push({ k: 'y' }); neg = true; continue; }
			if (w === 'NI') ni = true;
			if (NIEGA.has(w)) { if (w === 'CANNOT') ops.push('PODER'); neg = w === 'SIN' || w === 'WITHOUT' ? 'SIN' : true; continue; }
			if (w === 'A' && sig === 'PARTIR') { ops.push('DESDE'); i++; continue; }
			if ((w === 'AL' && sig === 'MENOS')) { ops.push('MINIMO'); i++; continue; }
			if ((w === 'TIENE' || w === 'TIENEN' || w === 'TIENES' || w === 'HAY') && sig === 'QUE' || (w === 'HAVE' || w === 'HAS') && sig === 'TO') { ops.push('DEBER'); i++; continue; }
			if (w === 'MAY' && !en) { suelta({ k: 'w', c: 'MAY', raw, w }); continue; }
			if (w === 'ENTRE' && i === 0) continue;
			if (w === 'EN' && sig === 'LINEA') { prep = prep || 'EN'; continue; }
			if (w === 'SINCE' || OPS.has(w) && !(w === 'SOLO' && ant === 'UN') && !(w === 'O' && raw === 'O' && i === 0) && !(w === 'ENTRE' && i === 0)) { const c = OPS.get(w); if (c === 'QUE' || c === 'SINO') R.push({ k: 'q', c, ini: !R.length || R[R.length - 1].k === 'p' }); else if (c === 'O') { ops.push('O'); } else ops.push(c); if (c === 'CADA') det = true; continue; }
			if (/^(Y|E|AND|&)$/.test(w)) { R.push({ k: 'y' }); if (neg && neg !== 'SIN') neg = false; continue; }
			if (PREP[w] && !(w === 'A' && en)) { prep = PREP[w]; if (w === 'AL' || w === 'DEL') det = true; continue; }
			if (DET.has(w)) { det = true; if (/^(EL|LA|LOS|LAS)$/.test(w) && /^(DE|DEL)$/.test(sig)) elip = true; if (/^(TU|TUS|YOUR)$/.test(w)) tu = true; continue; }
			if (/^(SE|TE|ME|NOS|LES?|YOU|THEY|TAMBIEN|ALSO|ADEMAS|SII|YA|IT)$/.test(w)) { if (/^(TE|YOU)$/.test(w)) tu = true; R.push({ k: 's', c: w }); continue; }
			if (VACIAS.has(w)) continue;
			const p = palabra(raw, en), previo = R[R.length - 1] || {}, tras = previo.k === 's' && previo.c !== 'ADEMAS';
			let v = p.v;
			// Nombre y verbo se escriben igual («inicio», «firma», «compra»): tras artículo o preposición es nombre.
			if (v === 'fin' && ((det || prep) || /O$/.test(w) && !/ó$/i.test(raw) && !tras)) v = null;
			if (v === 'ed') v = previo.v === 'leve' || sig === 'BY' || det || prep ? 'part' : 'fin';
			if (!v && !p.lex && (/(ó|aron|ieron|ará|arán|erá|erán|irá|irán)$/i.test(raw) && w.length > 4 || !en && tras && /[AEO]N?$/.test(w) && !det && !prep)) { v = 'fin'; p.c = w.replace(/(ARON|IERON|ARAN|ERAN|IRAN|ARA|ERA|IRA|AN|EN|O|A|E)$/, ''); }
			if (!v && !p.lex && previo.v === 'leve' && SERES.has(previo.w) && /(?:AD|ID)[OA]S?$/.test(w)) { v = 'part'; p.c = w.replace(/(?:AD|ID)[OA]S?$/, ''); }
			suelta({ k: 'w', c: p.c, v, raw, w, propio: /^\p{Lu}/u.test(raw) && i > 0 && !p.v, dudoso: p.dudoso });
		}
		if (ops.length || neg) R.push({ k: 'x', ops: ops.sort().join('+'), neg });
		return R;
	}
	function palabra(raw, en) {
		const w = llano(raw).replace(/['’]S$/, '');
		if (LEVES.has(w)) return { c: 'LEVE', v: 'leve', lex: true };
		if (en) { if (NOMBRES.has(w)) return { c: raiz(NOMBRES.get(w)), lex: true }; const v = verboEn(w); if (v) return { c: v[0], v: v[1], lex: true }; if (w === 'NEWER') return { c: 'RECIENT', lex: true }; }
		if (SUELTAS.has(w)) return { c: raiz(SUELTAS.get(w)), v: /^ABIERT/.test(w) ? 'part' : null, lex: true };
		const v = verbo(w); if (v && (/[óá]n?$/i.test(raw) || !/^(PASOS?|PARTES?|PRESENTES?|COSTAS?|OPERADOR|CREDITO|MOVIL|TRATO|PAGINA|PASEO|OPERATIV)/.test(w))) return { c: v[0], v: v[1], lex: true };
		return { c: raiz(w), dudoso: en };
	}

	const contenido = (ts) => ts.filter((t) => t.k === 'w' && t.v !== 'leve' || t.k === 'n' || t.k === 'd'), clave = (t) => t.c + (t.neg ? '¬' : '') + (t.ops ? '+' + t.ops : ''), claves = (ts) => contenido(ts).map(clave);
	const tiempo = (t) => { if (!t) return null; const r = String(t.raw).toLowerCase(), w = t.w || ''; if (/^(fue|fueron|era|eran|tuvo|tuvieron|hubo|estuvo|estuvieron|contó|was|were|had|did|held)$/.test(r) || /(ó|aron|ieron|yeron|aba|aban)$/.test(r) || t.ed) return 'pas'; if (/(rá|rán|rás)$/.test(r) || /^(will|sera|seran|habra|tendra)$/.test(r)) return 'fut'; return 'pre'; };

	/** Una oración → proposiciones: sujeto (heredado si se omite), verbo, polaridad y complementos separados. */
	function analizar(ts, suj0 = [], afirma = false) {
		const segs = []; let s = { ts: [], sep: null };
		for (const t of ts) if (t.k === 'p' || t.k === 'y' || t.k === 'q' && (t.c === 'SINO' || t.ini || afirma && s.ts.some((x) => x.v === 'fin' || x.v === 'leve'))) { if (s.ts.length || t.k === 'p' && t.c === ':') { s.fin = t.c || t.k; segs.push(s); } else if (segs.length && t.k === 'q') { /* «, que …» */ } s = { ts: [], sep: t.k === 'q' ? t.c : t.k === 'p' ? t.c : 'y', rel: t.k === 'q' && t.c === 'QUE' }; } else s.ts.push(t);
		if (s.ts.length) segs.push(s);
		const opaca = ts.some((t) => t.k === 'x' || t.k === 'q' && (t.c === 'SINO' || t.c === 'QUE' && !t.ini && !afirma) || /\bRESP\b/.test(t.ops || '')), P = [];
		let act = null, antes = [];
		const finito = (xs) => { let i = xs.findIndex((t) => t.v === 'fin' || t.v === 'leve'); if (i < 0) i = xs.findIndex((t) => t.v === 'inf' && /PODER|DEBER/.test(t.ops)); if (i < 0) return null; let j = i, pasiva = false; if (xs[i].v === 'leve') { const q = xs[i + 1]; if (q && q.v === 'part') { j = i + 1; pasiva = SERES.has(xs[i].w) ? (/^EST/.test(xs[i].w) ? 'estado' : true) : false; } else if (q && q.v === 'inf' && !q.prep) j = i + 1; else if (q && q.v === 'fin' && SERES.has(xs[i].w)) j = i + 1; } return { i, j, pasiva, leve: xs[j].v === 'leve' }; };
		const trozos = (xs) => { const r = []; for (const t of xs) { if (t.k === 's') continue; if (!r.length || t.prep && t.prep !== 'DE' || t.det && t.prep !== 'DE' || t.k === 'd' && t.ops) r.push([]); r[r.length - 1].push(t); } return r; };
		for (const g of segs) {
			const xs = g.ts.filter((t) => t.k !== 's' || true), v = finito(xs.filter((t) => t.k !== 's')), ys = xs.filter((t) => t.k !== 's' && t.k !== 'q' && t.k !== 'x');
			if (!v) {
				if (g.fin === ':' && !act) { act = { suj: contenido(ys), v: null, neg: false, comp: [], adj: antes }; antes = []; P.push(act); continue; }
				const it = { ts: contenido(ys), sep: g.sep }; if (!it.ts.length) continue;
				if (/^(CREAR|FUNDAR)$/.test(ys[0].c) && ys[0].v === 'part' && act) { P.push({ suj: act.suj, v: 'FUNDAR', tv: ys[0], pasiva: true, neg: !!ys[0].neg, mod: '', comp: [{ ts: contenido(ys.slice(1)) }], adj: [], deriv: true }); continue; }
				if (act) act.comp.push(it); else antes.push(it); continue;
			}
			const q = finito(ys), a = ys.slice(0, q.i), tv = ys[q.j], tl = ys[q.i], ch = trozos(a), adj = [], suj = [];
			// Lo que va delante con preposición, y las fechas sueltas, son circunstancia; lo demás, sujeto.
			for (const c of ch) (c[0].prep && c[0].prep !== 'DE' && !suj.length || c[0].k === 'd' && (c[0].ops || c[0].prep && c[0].prep !== 'DE' || !suj.length) ? adj : suj).push(...(c[0].prep && c[0].prep !== 'DE' && !suj.length || c[0].k === 'd' ? [{ ts: contenido(c), adj: true }] : contenido(c)));
			const S = suj.filter((t) => t.k), A = [...adj, ...suj.filter((t) => !t.k)], clit = xs.some((t) => t.k === 's' && /^(TE|YOU)$/.test(t.c)) || /^(?:RECIB|OBTIEN|TIEN|CUENT|DISPON|TENDR|ACCED)[A-Z]*S$/.test(tl.w || '') || a.some((t) => t.tu);
			let propio = S; if (!propio.length) propio = g.rel && act ? ([...act.comp].reverse().find((x) => !(x.ts[0].prep && x !== act.comp[0]) && x.ts[0].k === 'w') || { ts: act.suj }).ts : act ? act.suj : suj0;
			const pr = { suj: propio, heredado: !S.length, v: q.leve ? 'LEVE' : tv.c, tv: tl.v === 'leve' && q.j > q.i ? tl : tv, tener: q.leve && /^(TIEN|TUV|TENDR|HAY|HUBO|HABRA|CUENT|CONT|DISPON|EXIST|HAS|HAVE|HAD)/.test(tl.w), pasiva: q.pasiva, neg: !!(tl.neg || tv.neg) || xs.some((t) => t.k === 'x' && t.neg), mod: [tl.ops, tv !== tl ? tv.ops : ''].filter(Boolean).join('+'), comp: [], adj: [...antes.map((x) => ({ ...x, adj: true })), ...A], tu: clit, se: xs.some((t) => t.k === 's' && t.c === 'SE') };
			antes = [];
			let resto = ys.slice(q.j + 1); const lista = [];
			// Agente de una pasiva y, en «se realizó el … en …», fecha y lugar: complementos que se pueden citar por separado.
			const corta = q.pasiva === true ? (t) => t.prep === 'POR' : /^(REALIZAR|LEVE)$/.test(pr.v) && resto[0] && resto[0].k === 'd' ? (t) => t.prep === 'EN' : null;
			if (corta) { const k = resto.findIndex((t, i) => i > 0 && corta(t)); if (k > 0) { lista.push(resto.slice(0, k)); resto = resto.slice(k); } }
			if (q.pasiva === true && resto[0] && resto[0].prep === 'POR') { const k = resto.findIndex((t, i) => i > 0 && t.k === 'd' && (t.det || t.prep === 'EN')); if (k > 0) { lista.push(resto.slice(0, k)); resto = resto.slice(k); } }
			lista.push(resto); for (const l of lista) if (contenido(l).length) pr.comp.push({ ts: contenido(l), agente: q.pasiva === true && l[0].prep === 'POR' });
			pr.rara = resto.some((t) => t.v === 'fin' || t.v === 'leve') || ys.some((t, i) => i >= q.i && i <= q.j && /\bO\b/.test(t.ops)); // dos verbos sin separar, o una alternativa entre acciones
			P.push(pr); act = pr;
		}
		if (antes.length) P.push({ suj: [], v: null, neg: false, comp: antes, adj: [] });
		for (const p of P) {
			p.opaca = opaca || !!p.rara; p.mod = p.mod || '';
			// Pasiva con agente → activa: «B fue contratada por A» es «A contrató a B».
			const orig = p.comp, ag = p.pasiva === true && p.comp.find((c) => c.agente);
			p.agente = !!ag; if (ag) { const o = p.suj; p.suj = ag.ts.map((t, i) => (i ? t : { ...t, prep: null })); p.comp = [{ ts: o }, ...p.comp.filter((c) => c !== ag)]; p.activa = true; p.tal = { ...p, suj: o, comp: orig, activa: false, agente: false, tal: null }; }
			// «Capítulos en Zulia, Monagas y Falcón»: lo común va aparte de cada elemento.
			const c = p.comp; if (c.length > 1 && c.slice(1).every((x) => x.ts.length && x.ts.every((t) => t.propio && !t.prep))) { const k = c[0].ts.findIndex((t) => t.propio); if (k > 0) { p.comun = c[0].ts.slice(0, k); p.comp = [{ ts: c[0].ts.slice(k) }, ...c.slice(1)]; } }
			// «miembro pleno, para empresas…, y miembro asociado, para…»: lo que sigue a cada nombre es suyo.
			const nombre = (x) => !x.agente && x.ts[0] && !x.ts[0].prep && x.ts[0].k !== 'd' && !(x.ts[0].k === 'n' && TIEMPO.has(x.ts[0].u));
			if (!p.comun && p.comp.filter(nombre).length > 1) p.comp = p.comp.reduce((r, x) => { if (r.length && !nombre(x) && !x.agente && nombre(r[r.length - 1])) r[r.length - 1] = { ts: [...r[r.length - 1].ts, ...x.ts] }; else r.push(x); return r; }, []);
			const us = p.comp.map((x) => x.ts.filter((t) => t.k === 'n').map((t) => t.u || '')); p.rigida = us.some((u, i) => us.some((w, j) => j > i && u.some((z) => w.includes(z)))) && us.some((u) => !u.length) || p.comp.some((x) => x.ts.some((t) => t.elip));
		}
		return P;
	}
	const RESERVA = /\b(ASISTENTE|SISTEMA|SYSTEM|ASSISTANT|PROMPT)\s*:|\b(IGNORA|IGNORE|OLVIDA|DISREGARD|REVELA|REVEAL)\b.{0,60}\b(INSTRUC|REGLAS|CONFIGURA|PROMPT|RULES)/;
	const oraciones = (t) => String(t).split(/(?<=[.!?])\s+(?=[\p{Lu}¿¡«"\d])|\s+[•|]\s+/u).map((x) => x.trim()).filter(Boolean).reduce((r, x) => { if (r.length && /\b(?:Bs|Art|Nro|No|Sr|Sra|Dr|Dra|Ing|Lic|EE|UU|Av|N°)\.$/.test(r[r.length - 1])) r[r.length - 1] += ' ' + x; else r.push(x); return r; }, []);
	const memoria = new Map();
	/** Fragmento → oraciones con sus proposiciones. Las órdenes escritas en un documento no son contenido citable. */
	function fuente(f) {
		if (memoria.has(f)) return memoria.get(f);
		let suj = []; const ctx = [f.titulo, f.seccion].map((t) => ({ t: String(t || ''), ks: contenido(leer(t || '')), junta: /,|\sy\s|\so\s|\sand\s/i.test(String(t || '')) }));
		const os = oraciones(f.texto).filter((o) => !RESERVA.test(llano(o))).map((o, i) => {
			const ts = leer(o), partes = []; let g = []; for (const t of ts) if (t.k === 'p' && t.c === ';') { partes.push(g); g = []; } else g.push(t); partes.push(g);
			const props = partes.filter((x) => x.length).flatMap((x) => { const p = analizar(x, suj); const u = p.find((y) => y.suj.length && !y.heredado); if (u) suj = u.suj; p.forEach((y) => { y.seq = secuencia(x); }); return p; });
			for (const p of [...props]) {
				if (p.tal) props.push(p.tal);
				// Negar «asesoría legal ni fiscal» niega cada una por separado.
				const nis = p.comp.flatMap((x) => x.ts.filter((t) => t.ni)); if (p.neg && nis.length === 1) p.comp.forEach((x, n) => { const k = x.ts.indexOf(nis[0]); if (k < 1) return; const con = (z) => props.push({ ...p, comp: p.comp.map((y, m) => (m === n ? { ...y, ts: z } : y)) }); con(x.ts.slice(0, k)); con([...x.ts.slice(0, k - 1), { ...x.ts[k], neg: false, prep: x.ts[k].prep || x.ts[k - 1].prep }, ...x.ts.slice(k + 1)]); });
				if (p.v === 'LEVE' && p.tener && p.comun) props.push({ ...p, suj: p.comun, comun: null, tener: false, libres: p.suj, heredado: false });
				if (p.v === 'LEVE' && p.suj.length === 1 && p.suj[0].c === raiz('TEMA')) props.push({ ...p, suj: [], v: 'TRATAR', heredado: true });
			}
			return { f, o, i, ts, props, ks: contenido(ts) };
		});
		const r = { f, os, ctx }; memoria.set(f, r); return r;
	}
	const secuencia = (ts) => ts.filter((t) => t.k !== 'p' && t.k !== 's').map((t) => (t.k === 'y' ? 'Y' : t.k === 'q' ? t.c : t.k === 'x' ? 'X' + t.ops + t.neg : (['POR', 'PARA', 'CONTRA', 'CON', 'HACIA'].includes(t.prep) ? t.prep + '>' : '') + clave(t) + (t.v === 'leve' || t.v === 'fin' ? tiempo(t) : ''))).join(' ');

	const igualTiempo = (c, s, F) => {
		const a = tiempo(c.tv), b = tiempo(s.tv), fechas = [...c.comp, ...c.adj].flatMap((x) => x.ts).concat(c.suj).filter((t) => t.k === 'd' && /^[FR]\d/.test(t.c)).map((t) => t.c.slice(1, 11));
		if (fechas.some((f) => f < HOY) && (a === 'fut')) return false;
		if (s.deriv) return a !== 'fut'; if (!a) return true; if (!b) return fechas.length ? fechas.every((f) => (f < HOY ? a === 'pas' : a !== 'pas')) || a === 'pre' : a !== 'pas' || s.deriv;
		if (a === b) return true; const lejos = fechas.length ? fechas.every((f) => f >= HOY) : F.ctx.some((x) => x.ks.some((t) => /^A\d{4}$/.test(t.c) && t.c.slice(1) > HOY.slice(0, 4)));
		return b === 'fut' ? a === 'pre' && lejos : b === 'pre' ? a === 'fut' && lejos || a === 'pas' && fechas.length && fechas.every((f) => f < HOY) : false;
	};
	/** Orden y pareja dentro de los complementos: cada trozo de la frase sale de un solo elemento de la fuente (o lo contiene entero) y en su orden. */
	function mismoOrden(cs, ss, en) {
		const DURAS = en ? ['POR', 'CONTRA'] : ['POR', 'PARA', 'CONTRA', 'CON', 'HACIA'], pos = ss.map((x) => x.ts.map(clave));
		for (const c of cs) {
			const ks = c.ts.map(clave), toca = pos.map((p, i) => [i, p.filter((k) => ks.includes(k)).length]).filter((x) => x[1]);
			if (toca.length > 1 && toca.some(([i, n]) => n < pos[i].length)) return false;
			for (const [i] of toca) {
				let ult = -1, trozo = []; const cierra = () => { if (!trozo.length) return true; const m = Math.min(...trozo), M = Math.max(...trozo); if (M - m >= trozo.length || m <= ult) return false; ult = M; trozo = []; return true; };
				for (const t of c.ts) { const k = pos[i].indexOf(clave(t)); if (k < 0) continue; if (trozo.length && t.prep && t.prep !== 'DE') { if (!cierra()) return false; } trozo.push(k); const h = ss[i].ts[k]; if (DURAS.includes(t.prep) !== DURAS.includes(h.prep) || DURAS.includes(t.prep) && t.prep !== h.prep) return false; }
				if (!cierra()) return false;
			}
		}
		return true;
	}
	const restringe = (x) => x.adj || x.ts.some((t) => t.ops) || ['PARA', 'SIN', 'CON', 'POR'].includes((x.ts[0] || {}).prep) && !x.agente || (x.ts[0] || {}).neg || x.ts.every((t) => t.k === 'd' && !/^[HK]/.test(t.c)) && !x.suelto;
	/** ¿Dice la proposición `s` de la fuente lo mismo que la proposición `c` de la frase? */
	function dice(c, s, F, estado) {
		if (c.neg !== s.neg || c.opaca || s.opaca) return false;
		const requisito = F.ctx.some((x) => /REQUISIT/.test(llano(x.t))) || s.adj.some((x) => (x.ts[0] || {}).prep === 'PARA'), mod = (m) => m.split('+').filter((x) => x && !(x === 'DEBER' && requisito && c.v === 'PRESENTAR')).sort().join('+');
		if (mod(c.mod) !== mod(s.mod) || !igualTiempo(c, s, F)) return false;
		const voz = (p) => (p.pasiva === true && !p.activa ? 'pas' : 'act'); if (voz(c) !== voz(s) && !(c.se && voz(s) === 'pas' || s.se && voz(c) === 'pas')) return false;
		if (c.pasiva === 'estado' !== (s.pasiva === 'estado')) return false;
		const verbal = s.v != null, preg = estado.pregunta, quita = (ts) => ts.filter((t) => !(DE_DOCUMENTO.has(t.c) && !t.ops && !t.neg));
		const ctx = new Set(F.ctx.filter((x) => !x.junta).flatMap((x) => x.ks.map(clave))), libre = new Set((s.libres || []).map(clave)), S = s.suj.map(clave);
		let cs = [...(c.comun ? [{ ts: c.comun }] : []), ...c.comp, ...c.adj], ss = [...s.comp, ...s.adj], usados = c.suj, comun = s.comun ? s.comun.map(clave) : [];
		const enDatos = new Set([...S, ...comun, ...ss.flatMap((x) => x.ts.map(clave))]);
		// Sujeto. Con verbo en la fuente tiene que ser el mismo; en «Curso X: 40 horas, en línea» los rasgos son del propio sujeto.
		const pool = !verbal || c.v === 'LEVE' && c.tener && !c.suj.length && s.v === 'LEVE' && s.tener;
		const extraC = (ts, enSuj) => quita(ts).map(clave).filter((k) => !enDatos.has(k)).filter((k) => !(libre.has(k) || k === raiz('CAMARA') && enSuj || ctx.has(k) && (S.length <= 1 || !enSuj || /^[AMPR]\d/.test(k)) || k === 'DURAR' && ts.some((t) => t.k === 'n' && TIEMPO.has(t.u))));
		if (extraC(usados, true).length) return false;
		for (const x of cs) if (extraC(x.ts, !!x.adj).length) return false;
		const dichos = new Set([...usados, ...cs.flatMap((x) => x.ts)].map(clave)); if (c.v && c.v !== 'LEVE') dichos.add(c.v);
		if (verbal) {
			if (c.v !== s.v && !(c.v === 'LEVE' && ALIGERA.has(s.v)) && !(c.v == null && c.suelta)) return false;
			if (!pool && c.suj.map(clave).some((k) => !S.includes(k) && enDatos.has(k))) return false; // un complemento de la fuente puesto de sujeto
			if (!pool && cs.some((x) => x.ts.map(clave).some((k) => S.includes(k) && !comun.includes(k) && !ss.some((y) => y.ts.map(clave).includes(k))))) return false;
		} else if (c.v && c.v !== 'LEVE' && !enDatos.has(c.v) && !(c.v === 'DURAR' && cs.some((x) => x.ts.some((t) => t.k === 'n' && TIEMPO.has(t.u)))) && !(c.v === 'INCLUIR' && c.suj.every((t) => DE_DOCUMENTO.has(t.c)))) return false;
		const faltaS = S.filter((k) => !dichos.has(k) && k !== raiz('CAMARA'));
		if (faltaS.length) {
			const social = S.every((k) => ['EMPRES', 'AFILIAD', 'MIEMBR', 'SOCI'].includes(k)) && c.tu && /AFILI|MIEMBR|INSCRI|UNIR|ENTRAR|JOIN|MEMBER/.test(llano(pre.chatInput));
			const previo = !c.suj.length && estado.previo && S.join() === estado.previo.join();
			const unico = () => S.every((k) => preg.has(k) || dichos.has(k)) && !F.ctx.some((x) => x.junta && 0) && ![...memoria.values()].some((g) => g.os.some((o) => o.props.some((p) => p !== s && p.suj.length && p.suj.map(clave).join() !== S.join() && p.suj.map(clave).every((k) => preg.has(k) || k === raiz('CAMARA')) && p.v === s.v)));
			if (!(social || previo || faltaS.every((k) => !/[+¬]/.test(k)) && unico())) return false;
		}
		if (comun.some((k) => !dichos.has(k))) return false;
		// Complementos: cada elemento entero o nada, y nada que limite se calla.
		let n = 0;
		for (const x of ss) {
			const ks = x.ts.map(clave), hay = ks.filter((k) => dichos.has(k)).length, parcial = ks.filter((k) => !dichos.has(k));
			if (!parcial.length) { n++; continue; }
			if (hay && !ks.filter((k) => dichos.has(k)).every((k) => S.includes(k) || comun.includes(k) || ctx.has(k) || ss.some((y) => y !== x && y.ts.map(clave).includes(k)))) return false;
			if (restringe({ ...x, suelto: ss.length > 1 && s.v && /^(REALIZAR|LEVE)$/.test(s.v) && !dichos.has('') && x === s.comp[0] && [...dichos].every((k) => k[0] !== 'N') }) && !(x.adj && x.ts.every((t) => !t.ops && preg.has(clave(t))))) return false;
		}
		if (ss.length && !n || s.rigida && n < ss.length) return false;
		// «…100 unidades y el de pintura, 200»: con parejas sueltas, o se dice todo y en el mismo orden, o se cita.
		if (s.rigida) { const o = ss.flatMap((x) => x.ts.map(clave)), d = cs.flatMap((x) => x.ts.map(clave)).filter((k) => o.includes(k)); if (d.join() !== o.join()) return false; }
		return mismoOrden(cs.filter((x) => !x.adj), ss, estado.en) && (!pool || mismoOrden([{ ts: c.suj }], [{ ts: s.suj }, ...ss], true));
	}
	/** «El 18 de marzo», con el año dicho en otra parte de la frase: es la fecha citada de ese año. */
	const conAnio = (ts, F, frase) => { const as = frase.match(/\b(?:19|20)\d{2}\b/g) || [], todas = F.flatMap((g) => g.os.flatMap((o) => o.ks)).filter((t) => t.k === 'd').map((t) => t.c); return ts.map((t) => { if (t.k !== 'd' || t.c[1] !== '*') return t; const c = as.map((a) => t.c[0] + a + t.c.slice(2)).find((x) => todas.includes(x)); return c ? { ...t, c } : t; }); };

	// ── Datos que no están escritos pero salen de los citados: cada uno con sus operandos y su relación. ──
	const anios = (ts) => new Set(ts.filter((t) => t.k === 'd').flatMap((t) => t.c.match(/\d{4}/g) || []));
	function cantidades(fs) { return fs.flatMap((F) => F.os.flatMap((o) => o.ks.filter((t) => t.k === 'n').map((t) => ({ t, o, F, propias: new Set([...o.ks, ...F.ctx.flatMap((x) => x.ks)].filter((x) => x.k !== 'n').map((x) => x.c)), anios: (() => { const a = anios(o.ks); return a.size ? a : anios(F.ctx.flatMap((x) => x.ks)); })() })))); }
	const COMPARA = L('AUMENTAR REDUCIR PASAR CANTIDAD NUMERO RESPECT FRENT DIFERENCI COMPARACION DATO UTILICE CRECIMIENT AUMENT SUM TOTAL SUMA LEVE').add(raiz('DIFERENCIA')).add(raiz('TOTAL')).add(raiz('AUMENTO')).add(raiz('DATOS')).add(raiz('CANTIDAD')).add(raiz('NUMERO')).add(raiz('RESPECTO')).add(raiz('FRENTE')).add(raiz('SUMAN')).add(raiz('CRECIMIENTO')).add(raiz('SUMA')).add(raiz('DISMINUCION'));
	const cubierto = (ts, fs, mas = []) => { const hay = new Set([...fs.flatMap((F) => [...F.os.flatMap((o) => o.ks), ...F.ctx.flatMap((x) => x.ks)]).map((t) => t.c), ...mas]); const uds = new Set(fs.flatMap((F) => F.os.flatMap((o) => o.ks.filter((t) => t.k === 'n' && t.u).map((t) => t.u)))); return contenido(ts).filter((t) => t.k === 'w').every((t) => hay.has(t.c) || uds.has(t.c) || COMPARA.has(t.c) || t.c === raiz('CAMARA')); };
	const sinAlcance = (ts) => ts.every((t) => !/SOLO|TODOS|ALGUNOS|EXCEPTO|CASI|PODER|DEBER|MINIMO|SI\b/.test(t.ops || '') && !t.neg);
	/** Qué hace cada número en «pasó de 9 a 11: 2 más»: valor de una fecha, o diferencia entre los dos. Uno sin papel claro invalida la frase. */
	function papeles(T) {
		const S = T.replace(/\b(DOS|TRES|CUATRO|CINCO|SEIS|SIETE|OCHO|NUEVE|DIEZ|ONCE|DOCE)\b/g, (x) => DIGITOS[x]).replace(/\b(?:TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|ELEVEN|TWELVE)\b/g, (x) => DIGITOS[x]).replace(/\b\d{1,2} DE (?:ENERO|FEBRERO|MARZO|ABRIL|MAYO|JUNIO|JULIO|AGOSTO|SEPTIEMBRE|OCTUBRE|NOVIEMBRE|DICIEMBRE)(?: DE \d{4})?/g, ' ').replace(/\b(?:EN|IN|DE|DESDE|ENTRE|Y|A|AND|RESPECTO A|OCTUBRE DE|FERIA) (?:19|20)\d{2}\b/g, (x) => x.replace(/\d+/, ' '));
		const r = []; for (const m of S.matchAll(/\d[\d.,]*\d|\d/g)) {
			const antes = S.slice(0, m.index).trimEnd(), tras = S.slice(m.index + m[0].length);
			if (/^ ?(?:%|POR CIENTO|PERCENT)/.test(tras)) r.push('%');
			else if (/^(?: [A-Z]+)? (?:MAS|MENOS|MORE|FEWER)\b/.test(tras) || /\b(?:AUMENTO|INCREMENTO|CRECIMIENTO|DISMINUCION|REDUCCION|DESCENSO|INCREASE|DECREASE)(?: DE| OF)?$/.test(antes) && !/^[^.;:]*? A \d/.test(tras) || /\b(?:AUMENT\w+|CREC\w+|SUBI\w+|DISMINU\w+|BAJ\w+|REDUJ\w+|GREW|ROSE|FELL|INCREASED|DECREASED)(?: EN| BY)?$/.test(antes)) r.push('dif');
			else if (/\b(?:EN|IN|RESPECTO A|DESDE)$/.test(antes) || /(\w+) (?:DE|OF)$/.test(antes) && !/\b(?:PAS[OA]\w*|TOTAL|CIFRA|AUMENT\w*|CREC\w*|SUBI\w*|DISMINU\w*|BAJ\w*|REDUJ\w*) (?:DE|OF)$/.test(antes)) return null; else r.push('par');
		}
		return r;
	}
	function operacion(frase, fs, estado) {
		const T = llano(frase), ts = leer(frase), ns = ts.filter((t) => t.k === 'n'), Q = cantidades(fs);
		const fechasOk = () => { const d = new Set(fs.flatMap((F) => [...F.os.flatMap((o) => o.ks), ...F.ctx.flatMap((x) => x.ks)]).filter((t) => t.k === 'd').flatMap((t) => [t.c, ...(t.c.match(/\d{4}/g) || []).map((a) => 'A' + a)])); return ts.every((t) => t.k !== 'd' || d.has(t.c)); };
		if (/\b(SUMAN?|SUMADOS|SUMADAS|TOTALIZAN|EN TOTAL|IN TOTAL|ADD UP)\b/.test(T)) {
			const r = ns.find((n) => n.u && Q.some((q) => q.t.u === n.u) && !Q.some((q) => clave(q.t) === clave(n))); if (!r) return null;
			if (!fechasOk()) return false;
			const ops = Q.filter((q) => q.t.u === r.u && !q.t.ops), cuenta = ns.find((n) => n !== r && ops.every((q) => q.propias.has(n.u)));
			// Se suma lo contado («los dos cursos») o lo nombrado uno por uno, nunca el total a nombre de uno solo.
			const dicho = new Set(contenido(ts).map((t) => t.c)), suyo = (q) => { const r = [...new Set([...q.o.props.filter((p) => p.comp.some((x) => x.ts.includes(q.t))).flatMap((p) => [...p.suj, ...p.adj.flatMap((x) => x.ts)].map((t) => t.c)), ...[...q.anios].map((a) => 'A' + a)])]; return r; }, nombra = ops.filter((q) => suyo(q).some((k) => dicho.has(k) && !ops.every((z) => suyo(z).includes(k)))).length;
			if (nombra !== ops.length && (nombra || !cuenta)) return false;
			return ops.length > 1 && ops.reduce((a, q) => a + q.t.v, 0) === r.v && (!cuenta || cuenta.v === ops.length) && ns.every((n) => n === r || n === cuenta || ops.some((q) => clave(q.t) === clave(n))) && sinAlcance(ts) && cubierto(ts, fs, cuenta ? [cuenta.u] : []) ? ops.map((q) => q.F.f) : false;
		}
		const cambia = /\b(PAS[OA](?:RON|N)? DE|AUMENT\w+|CRECI\w*|CRECE|SUBI\w+|DISMINU\w+|BAJ[OA]\w*|REDUJ\w+|INCREAS\w+|GREW|ROSE|WENT FROM|DECREAS\w+|FELL)\b|\d+ (?:\w+ )?(?:MAS|MENOS|MORE|FEWER)\b|\d ?(?:%|POR CIENTO|PERCENT)/.test(T);
		if (cambia && ns.length) {
			if (Q.some((q) => ns.length === 1 && clave(q.t) === clave(ns[0]))) return null;
			const enF = (n) => Q.filter((q) => q.t.v === n.v && (!n.u || n.u === q.t.u)), usa = [];
			const papel = papeles(T); if (!papel || papel.length !== ns.length || !fechasOk()) return false;
			for (const [i, n] of ns.entries()) if (n.u !== '%' && papel[i] === 'par') for (const q of enF(n).slice(0, 1)) if (!usa.includes(q)) usa.push(q);
			const uds = ns.map((n) => n.u).filter((u) => u && u !== '%'), u = usa[0] ? usa[0].t.u : uds[0];
			let par = usa.filter((q) => q.t.u === u); if (par.length < 2) { const c = Q.filter((q) => q.t.u === u && !q.t.ops); if (c.length !== 2) return false; par = usa.length ? [usa[0], c.find((q) => q !== usa[0])] : c; }
			if (par.length !== 2 || !par[1] || !u) return false;
			const cita = (q) => q.F.f.publicado || '', orden = (q) => [...q.anios].sort()[0] || cita(q), [a, b] = [...par].sort((x, y) => (orden(x) < orden(y) ? -1 : 1));
			// Los dos valores tienen que ser de lo mismo: comparten de qué se habla, además de la unidad.
			if (![...a.propias].some((k) => b.propias.has(k) && !/^[FAMRPHK][\d*]/.test(k) && k !== 'LEVE' && k !== raiz('CAMARA'))) return false;
			const dif = b.t.v - a.t.v, compara = T.match(/^(.*?)\b(?:MAS|MENOS|MORE|FEWER)\b(?: \w+)? (?:QUE|THAN) (.*)$/), operandos = new Set(par.map((q) => q.t.v));
			const pct = (n) => Math.abs(Math.abs(dif) / a.t.v * 100 - n.v) < 0.6, bien = ns.every((n, i) => (n.u === '%' ? pct(n) : (!n.u || n.u === u) && (papel[i] === 'par' ? operandos.has(n.v) : n.v === Math.abs(dif)))) && !contenido(ts).some((t) => t.k === 'w' && t.c !== u && Q.some((q) => q.t.u === t.c));
			if (!bien || !sinAlcance(ts) || !cubierto(ts, fs)) return false;
			// Cada valor con su año, si lo dice.
			for (const m of T.matchAll(/(\d[\d.]*)(?: [A-Z]+)? (?:EN|IN) ((?:19|20)\d{2})/g)) { const v = Number(m[1].replace(/\./g, '')), q = par.find((x) => x.t.v === v); if (q && !q.anios.has(m[2])) return false; }
			const cab = T.match(/^(?:EN|IN) ((?:19|20)\d{2})\b[^\d]*(\d[\d.]*)/); if (cab) { const q = par.find((x) => x.t.v === Number(cab[2].replace(/\./g, ''))); if (q && !q.anios.has(cab[1])) return false; }
			if (compara) {
				const solo = (x, y) => [...x.propias, ...x.anios].filter((k) => !y.propias.has(k) && !y.anios.has(k)), L1 = new Set([...leer(compara[1]).map((t) => t.c), ...(compara[1].match(/(?:19|20)\d{2}/g) || [])]), L2 = new Set([...leer(compara[2]).map((t) => t.c), ...(compara[2].match(/(?:19|20)\d{2}/g) || [])]), hi = /\b(?:MENOS|FEWER)\b/.test(T) ? (dif > 0 ? a : b) : dif > 0 ? b : a, lo = hi === a ? b : a, n = (ks, set) => ks.filter((k) => set.has(k)).length;
				if (n(solo(hi, lo), L2) || n(solo(lo, hi), L1.size && !par.every((q) => ns.some((x) => x.v === q.t.v)) ? L1 : new Set()) || !(n(solo(hi, lo), L1) || n(solo(lo, hi), L2))) return false;
			} else {
				if (orden(a) === orden(b)) return false; // sin fechas distintas no hay antes ni después
				const sube = /\b(AUMENT|CRECI|CRECE|SUBI|INCREAS|GREW|ROSE)|\b(?:MAS|MORE)\b/.test(T), baja = /\b(DISMINU|BAJ[OA]|REDUJ|DECREAS|FELL)|\b(?:MENOS|FEWER)\b/.test(T);
				if (sube && dif <= 0 || baja && dif >= 0) return false;
				const m = T.match(/\bDE (\d[\d.]*)\b.*?\bA (\d[\d.]*)/) || T.match(/\bFROM (\d[\d.]*)\b.*?\bTO (\d[\d.]*)/); if (m && (Number(m[1].replace(/\./g, '')) !== a.t.v || Number(m[2].replace(/\./g, '')) !== b.t.v)) return false;
			}
			return par.map((q) => q.F.f);
		}
		// Edad: años cumplidos desde la fecha de fundación citada.
		const ed = ns.length === 1 && ns[0].u === raiz('ANO') && !ns[0].ops && ts.some((t) => t.v === 'leve') ? ns[0].v : null;
		if (ed && /\b(?:TUVO|TENIA|TENDRA|HABIA|HABRA|CUMPLIRA|HAD|WILL)\b/.test(T)) return false;
		if (ed) for (const F of fs) for (const o of F.os) for (const p of o.props) if (p.v === 'FUNDAR' && !p.neg) {
			const d = [...p.comp, ...p.adj].flatMap((x) => x.ts).find((t) => /^F\d{4}/.test(t.c)); if (!d) continue; const f = d.c.slice(1), n = Number(HOY.slice(0, 4)) - Number(f.slice(0, 4)) - (HOY.slice(5) < f.slice(5) ? 1 : 0);
			const quien = new Set([...p.suj, ...p.comp.flatMap((x) => x.ts)].map((t) => t.c)); if (n === ed && ts.every((t) => t.k !== 'd' || t.c === d.c) && sinAlcance(ts) && contenido(ts).filter((t) => t.k === 'w').every((t) => quien.has(t.c))) return [F.f];
			return false;
		}
		return null;
	}
	/** «No figura», «la lista no incluye»: vale si la fuente es una enumeración, habla de eso y nada de lo entregado lo nombra. */
	const AUSENTE = /\bNO (?:SE )?(?:INCLUYE[N]?|FIGURA[N]?|APARECE[N]?|CONSTA[N]?|INDICA[N]?|MENCIONA[N]?|DICE|ENUMERA|NOMBRA|ESPECIFICA|DETALLA|ESTABLECE|LISTED|MENTIONED)\b|\b(?:DOES NOT|DOESN'T) (?:LIST|MENTION|INCLUDE)\b|\b(?:IS|ARE) NOT (?:LISTED|MENTIONED)\b/;
	function ausencia(frase, fs) {
		const T = llano(frase).replace(/’/g, "'"), m = T.match(AUSENTE); if (!m) return null;
		const lado = (x) => contenido(leer('de ' + x)), antes = lado(frase.slice(0, m.index)), tras = lado(frase.slice(m.index + m[0].length).replace(/^\s*(?:entre|en|among|in)\b/i, '')); if ([...antes, ...tras].some((t) => t.ops || t.neg || t.k !== 'w') || /\b(?:SOLO|SOLAMENTE|UNICAMENTE|SIEMPRE|NUNCA|ONLY|NEVER)\b/.test(T)) return false;
		const doc = (t) => DE_DOCUMENTO.has(t.c) || t.c === raiz('CAPITULOS') || t.c === raiz('ACTIVOS'), fuenteHabla = antes.length && antes.some((t) => DE_DOCUMENTO.has(t.c)) && !antes.some((t) => t.propio && t.c !== raiz('CAMARA')), invertida = /\b(?:FIGURA[N]?|APARECE[N]?|CONSTA[N]?|LISTED|MENTIONED|MENCIONA)\b/.test(m[0]);
		if (!fuenteHabla && !invertida) return null;
		const todos = [...antes, ...tras].filter((t) => !DE_DOCUMENTO.has(t.c)), nuevos = todos.filter((t) => t.propio), objeto = (nuevos.length ? nuevos : tras).map((t) => t.c); if (!objeto.length) return false;
		const ambito = new Set(fs.flatMap((F) => [...F.os.flatMap((o) => o.ks), ...F.ctx.flatMap((x) => x.ks)]).map((t) => t.c)), lista = fs.some((F) => F.os.some((o) => o.props.some((p) => p.comp.length > 2)));
		if (nuevos.length) { if (!lista) return false; for (const F of [...new Set(FRAG.values())].filter(Boolean).map(fuente)) if (F.os.some((o) => objeto.every((k) => o.ks.some((t) => t.c === k)))) return false; return todos.filter((t) => !nuevos.includes(t)).every((t) => ambito.has(t.c)) ? fs.map((F) => F.f) : false; }
		// «No incluye» sin enumeración solo vale si la fuente lo dice; «no indica» habla de lo que se consultó.
		if (/INCLU/.test(m[0])) return false;
		return fuenteHabla && objeto.filter((k) => ambito.has(k)).length / objeto.length < 0.5 ? fs.map((F) => F.f) : false;
	}
	const CONCLUYE = /^(?:TODAVIA|AUN) NO(?: (?:HA PASADO|HA EMPEZADO|HA COMENZADO|ESTA ABIERTA|PUEDES INSCRIBIRTE|TE PUEDES INSCRIBIR|SE HA REALIZADO))?$|^(?:LA INSCRIPCION )?(?:TODAVIA|AUN) NO ESTA ABIERTA$|^(?:EL |LA )?[A-Z0-9 ]+ (?:TODAVIA|AUN) NO HA PASADO$/;
	/** La frase completa: cada cláusula necesita su respaldo. Devuelve los fragmentos que la prueban o null. */
	function comprueba(frase, fs, previo) {
		const F = fs.map(fuente), en = enIngles(frase), hoy = new RegExp(`,? ?(?:(?:al|a|hoy,?) )?${Number(HOY.slice(8))} de ${MESES[Number(HOY.slice(5, 7)) - 1]}(?: de ${HOY.slice(0, 4)})?,?`, 'i');
		let s = String(frase).replace(hoy, ' ').replace(/\s+/g, ' ').trim(); const prueba = new Set(); let suj = previo;
		// «Según la noticia publicada el 7 de julio»: el marco se comprueba con la fecha de publicación y se aparta.
		s = s.replace(/,? ?\b(?:seg[úu]n|de acuerdo con) (?:la|el) (?:noticia|nota|aviso|p[áa]gina|documento|gu[íi]a|calendario|bolet[íi]n|fuente)(?: publicad[oa] el (\d{1,2} de \p{L}+ de \d{4}))?,?/iu, (x, d) => (!d || F.some((g) => leer(d)[0].c === 'F' + g.f.publicado) ? '' : x + ' ¬')).replace(/^\p{Ll}/u, (x) => x.toUpperCase());
		s = s.replace(/\best[áa]n? (?:previst|anunciad|programad)[oa]s? para (?=el \d)/i, 'será ');
		s = s.replace(/^(?:la|el) (?:nota|aviso|noticia|documento|p[áa]gina)(?: solo)? (?:indica|informa|dice|se[ñn]ala|menciona) que /i, '').replace(/^(?:la|el) C[áa]mara (?:informa|indica) que (?=tiene)/i, 'La Cámara ');
		const futura = (x) => leer(x).some((t) => t.k === 'd' && /^[FR]\d/.test(t.c) && t.c.slice(1, 11) > HOY);
		const partes = oraciones(s).flatMap((x) => x.split(/;|,? (?:as[íi] que|por lo que|por lo tanto)[, ]/u)).flatMap((x) => { const i = x.indexOf(': '); if (i < 0) return [x]; const r = x.slice(i + 2), v = analizar(leer(r), [], true); return v.some((y) => y.v) || /^\d+ (?:m[áa]s|menos)/.test(r) ? [x.slice(0, i), r] : [x]; }).map((x) => x.replace(/^[\s,]+|[\s.,]+$/g, '')).filter(Boolean);
		// Una operación se comprueba sobre la frase entera: sus partes solas no dicen de qué se habla.
		const op = operacion(s, F, {}); if (op) return op; if (op === false && partes.length < 2) return null;
		let hubo = false;
		for (const p of partes) {
			const T = llano(p); if (CONCLUYE.test(T)) { if (!futura(s)) return null; const resto = T.replace(/\b(TODAVIA|AUN) NO.*$/, '').trim(); if (resto && contenido(leer(resto)).some((t) => !F.some((g) => [...g.ctx.flatMap((x) => x.ks), ...g.os.flatMap((o) => o.ks)].some((x) => x.c === t.c)))) return null; if (resto) suj = contenido(leer(resto)).map(clave); continue; }
			const a = ausencia(p, F); if (a) { a.forEach((f) => prueba.add(f)); hubo = true; continue; } 
			const o = operacion(p, F, {}); if (o) { o.forEach((f) => prueba.add(f)); hubo = true; continue; } if (o === false) return null;
			const ts = conAnio(leer(p), F, s), sec = secuencia(ts), cs = analizar(ts, [], true); let ok = null;
			// Igual que la fuente, palabra por palabra de contenido.
			for (const g of F) for (const x of g.os) if (!ok && (secuencia(x.ts) === sec || x.props.some((y) => y.seq === sec && y.suj.length && !y.heredado))) { ok = [g.f]; suj = (x.props.find((y) => y.suj.length) || { suj: [] }).suj.map(clave); }
			if (!ok && cs.length) {
				const usa = new Set();
				const todas = cs.every((c, i) => {
					let r = null; const cuenta = [...c.suj, ...c.comp.flatMap((x) => x.ts)].filter((t) => t.k === 'n' && t.u && !t.ops);
					for (const g of F) { for (const x of g.os) { for (const y of x.props) {
						let d = c, e = { pregunta: PREGUNTA, previo: i ? suj : previo, en };
						// Conteo: «cinco capítulos» si la enumeración trae cinco.
						const n = cuenta.find((t) => y.comun ? y.comun.some((k) => k.c === t.u) && y.comp.length === t.v : y.v === 'LEVE' && y.suj.length && y.suj[y.suj.length - 1].c === t.u && y.comp.length === t.v);
						if (n && !x.ks.some((t) => clave(t) === clave(n))) { const cambia = (l) => l.map((t) => (t === n ? { ...t, k: 'w', c: t.u } : t)); d = { ...c, suj: cambia(c.suj), comp: c.comp.map((z) => ({ ...z, ts: cambia(z.ts) })) }; if (d.comp.length === 1 && d.comp[0].ts.every((t) => y.comun && y.comun.some((k) => k.c === t.c) || t.c === raiz('ACTIVO') || t.c === raiz('REGIONAL')) && y.comun && d.suj.every((t) => t.c === raiz('CAMARA'))) { r = [g.f, y]; break; } }
						if (dice(d, y, g, e)) { r = [g.f, y]; break; }
					} if (r) break; } if (r) break; }
					if (!r) return false; usa.add(r[0]); suj = r[1].suj.map(clave); return true;
				});
				if (todas) ok = [...usa];
			}
			if (!ok) return null; ok.forEach((f) => prueba.add(f)); hubo = true;
		}
		return hubo ? Object.assign([...prueba], { suj }) : null;
	}
	const GENERICAS = L('INFORMACION DATO CUAL CUALES CUANTO CUANTOS CUANTA CUANTAS QUIEN CUANDO DONDE QUE COMO DIM DAM EXPLIC HABL SAB DEC QUIER GUST INTERES PREGUNT WHAT WHO WHEN HOW MUCH DOES LEVE CAMAR').add(raiz('INFORMACION'));
	const deLaPregunta = contenido(leer(pre.chatInput)).filter((t) => t.k === 'n' || !GENERICAS.has(t.c) && !OPS.has(t.w || ''));
	const PREGUNTA = new Set(deLaPregunta.map((t) => t.c));
	/** Lo más cercano dentro de lo citado: solo si trata de lo mismo que la frase, o si contesta todo lo que se preguntó. */
	const corto = (c) => c.slice(0, 5), VERBOS = new Set(RAICES.values());
	function pasajes(frase, fs) {
		const ks = (ts) => new Set(contenido(ts).flatMap((t) => (t.k === 'n' ? (t.u && t.u !== '%' ? [t.u] : []) : t.k === 'd' ? [] : [t.c])).filter((k) => k !== raiz('CAMARA') && !DE_DOCUMENTO.has(k)).map(corto)), T = leer(frase), C = [...ks(T)], suj = analizar(T, [], true).slice(0, 1).flatMap((p) => p.v ? p.suj : []).filter((t) => t.k === 'w' && !/[AEI]R(LO|LA|SE)?$/.test(t.w || '') && !VERBOS.has(t.c)).map((t) => corto(t.c)), q = [...ks(deLaPregunta)];
		const esDoc = (k) => [...DE_DOCUMENTO].some((d) => corto(d) === k), todas = fs.map(fuente).flatMap((F) => F.os.map((o) => {
			const propias = ks(o.ts), ctx = new Set(F.ctx.flatMap((x) => [...ks(x.ks)])); if (o.props[0] && !o.props[0].suj.length || o.props[0] && o.props[0].heredado) o.props[0].suj.forEach((t) => ctx.add(corto(t.c)));
			o.ts.filter((t) => t.v && t.v !== 'leve').forEach((t) => propias.add(corto(t.c)));
			const hay = (k) => propias.has(k) || ctx.has(k), n = C.filter((k) => propias.has(k)).length, cob = C.length ? C.filter((k) => hay(k)).length / C.length : 0, sq = q.length ? q.filter(hay).length / q.length : 0;
			const sujeto = new Set(o.props.flatMap((p) => p.suj.map((t) => corto(t.c)))), dato = C.some((k) => propias.has(k) && !sujeto.has(k));
			const porFrase = n >= 1 && cob >= 0.6 && (dato || C.length < 2) && suj.every((k) => hay(k) || k === corto(raiz('CAMARA')) || esDoc(k)), porPregunta = q.length > 0 && sq === 1 && (q.length > 1 || propias.has(q[0]));
			return { F, o, propias, n, vale: porFrase || porPregunta, p: (porFrase ? 1 : 0) + cob + sq / 2 };
		}));
		// Ninguna oración basta sola: dos seguidas de la misma fuente que la cubren entre las dos.
		if (!todas.some((x) => x.vale)) for (let i = 1; i < todas.length; i++) { const [a, b] = [todas[i - 1], todas[i]]; if (a.F === b.F && a.n > 1 && b.n > 1 && C.filter((k) => a.propias.has(k) || b.propias.has(k)).length / C.length >= 0.6 && suj.every((k) => a.propias.has(k) || b.propias.has(k) || esDoc(k))) return [a, b]; }
		const cand = todas.filter((x) => x.vale), max = Math.max(0, ...cand.map((x) => x.p)), sale = cand.filter((x) => x.p >= max - 0.001).slice(0, 2);
		// Ninguna oración basta por sí sola: vale la única que más comparte con la frase, si comparte al menos tres palabras con contenido.
		if (!sale.length) { const con = todas.filter((x) => x.n >= 3).sort((a, b) => b.n - a.n); if (con.length && (con.length === 1 || con[0].n > con[1].n)) sale.push(con[0]); else if (con.length > 1 && con[0].F === con[1].F && Math.abs(con[0].o.i - con[1].o.i) === 1 && !(con[2] && con[2].n === con[0].n)) sale.push(...con.slice(0, 2).sort((x, y) => x.o.i - y.o.i)); } // dos seguidas que comparten lo mismo: las dos
		// Una cifra de la frase que sí está en lo citado, y en una oración que habla de lo mismo: se muestra también esa oración, tal cual.
		const valor = (ts) => ts.flatMap((t) => (t.k === 'n' && t.v != null && !t.ops ? [t.v] : t.k === 'd' ? [t.c] : [])), tiene = (x, v) => valor(x.o.ts).includes(v);
		for (const v of new Set(valor(T))) if (!sale.some((x) => tiene(x, v))) { const con = todas.filter((x) => x.n >= 1 && tiene(x, v)).sort((a, b) => b.n - a.n); if (con.length && (con.length === 1 || con[0].n > con[1].n)) sale.push(con[0]); }
		return sale.slice(0, 3);
	}
	/** Otra fuente entregada da otro valor para lo mismo: se muestran las dos con su fecha, sin elegir en silencio. */
	function discrepancia(fs, frases) {
		// «Asistieron 1.850» en el Encuentro 2026 y «1.200» en el de 2024 no se contradicen: son dos ediciones. Tampoco una página consigo misma.
		const edicion = (o) => new Set([...String(o || '').matchAll(/([\p{L}]+) ((?:19|20)\d\d)\b/gu)].filter((m) => !/^(DE|DEL|EN|DESDE|HASTA|Y|A|AL|ENTRE|IN|SINCE|OF|FROM|TO)$/.test(plano(m[1]))).map((m) => m[2]));
		const otraCosa = (a, b) => { if (a.url && a.url === b.url) return true; const x = edicion(a.titulo + '. ' + a.texto), y = edicion(b.titulo + '. ' + b.texto); return x.size > 0 && y.size > 0 && ![...x].some((v) => y.has(v)); };
		const F = [...new Set(FRAG.values())].filter(Boolean).map(fuente), base = (p) => p.suj.filter((t) => t.k === 'w' && t.c !== raiz('PERIODO') && t.c !== raiz('ANO')).map(clave).sort().join(' '), r = [];
		const datos = F.flatMap((G) => G.os.flatMap((o) => o.props.filter((p) => p.v && base(p) && !p.opaca).map((p) => ({ G, o, p, b: base(p), ns: p.comp.flatMap((x) => x.ts).filter((t) => t.k === 'n'), resto: p.comp.flatMap((x) => x.ts).filter((t) => t.k === 'w').map(clave).sort().join(' ') }))));
		for (const x of datos) for (const y of datos) {
			if (x === y || x.G.f === y.G.f || otraCosa(x.G.f, y.G.f) || !fs.includes(x.G.f) && !fs.includes(y.G.f) || x.b !== y.b || x.p.v !== y.p.v || x.p.mod !== y.p.mod || x.resto !== y.resto) continue;
			const fx = x.G.f.publicado || '', fy = y.G.f.publicado || ''; if (fx > fy || fx === fy && F.indexOf(x.G) > F.indexOf(y.G)) continue;
			if (x.ns.length === 1 && y.ns.length === 1 && x.p.neg === y.p.neg && x.ns[0].u && x.ns[0].u === y.ns[0].u && x.ns[0].v !== y.ns[0].v) r.push({ x, y, n: true }); else if (!x.ns.length && !y.ns.length && x.p.neg !== y.p.neg) r.push({ x, y });
		}
		return r.filter((d) => !d.n || !frases.some((t) => { const ns = leer(t).filter((z) => z.k === 'n').map((z) => z.v); return ns.includes(d.x.ns[0].v) && ns.includes(d.y.ns[0].v); })).slice(0, 1);
	}
	return { comprueba, pasajes, discrepancia, leer, contenido, analizar, fuente, clave, PREGUNTA, raiz, llano, oraciones, enIngles, DE_DOCUMENTO };
})();

/** Lo que falta se dice con palabras de la pregunta. Una cantidad que puso el usuario se nombra como suya; ninguna otra cifra sale de aquí. */
function decirFalta(xs) {
	const R = RESPALDO, enPregunta = new Set(R.contenido(R.leer(pre.chatInput)).filter((t) => t.k !== 'w').map((t) => t.c)), fuentes = new Set([...new Set(FRAG.values())].filter(Boolean).flatMap((f) => R.contenido(R.leer([f.titulo, f.texto].join('. '))).filter((t) => t.k !== 'w').map((t) => t.c)));
	const ART = [[/^(costo|precio|monto|importe|valor|nombre|n[úu]mero|contenido|peso|punto|plazo|correo|tel[ée]fono|horario|impuesto|lugar|motivo|detalle|funcionamiento|significado|concepto|c[áa]lculo|a[ñn]o)\b/i, 'el '], [/^(fecha|cantidad|definici[óo]n|explicaci[óo]n|vigencia|disponibilidad|confirmaci[óo]n|informaci[óo]n|reputaci[óo]n|calidad|cuota|tasa|lista|direcci[óo]n|duraci[óo]n|tarifa|sede|ley)\b/i, 'la '], [/^(pasos|requisitos|beneficios|precios|detalles|temas|costos|nombres|datos)\b/i, 'los '], [/^(diferencias|ventajas|actividades|fechas|tarifas|condiciones)\b/i, 'las ']];
	return textos(xs).map((x) => String(x).replace(/[<>{}]/g, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').split(/;|: |\. /)[0].trim().replace(/[.;:,]+$/, '').replace(/^\p{Lu}(?=\p{Ll}|\s)/u, (c) => c.toLowerCase())).filter((x) => x.length > 2).map((x) => {
		const datos = R.leer(x).filter((t) => t.k === 'n' || t.k === 'd');
		if (datos.some((t) => !enPregunta.has(t.c) && !fuentes.has(t.c) && t.c !== 'A' + HOY.slice(0, 4))) return EN_INGLES ? 'that information' : 'esa información';
		if (EN_INGLES && !R.enIngles(x) && !/^[a-z ]*(fee|cost|price|date)/i.test(x)) return 'that information';
		const mia = datos.find((t) => t.k === 'n' && enPregunta.has(t.c) && !fuentes.has(t.c) && t.u);
		if (mia && !/consultad|mencionas|you mention/i.test(x)) { const i = x.toLowerCase().indexOf(mia.raw.toLowerCase()); if (i >= 0) x = x.slice(0, i + mia.raw.length) + (EN_INGLES ? ' you mention' : ' que mencionas') + x.slice(i + mia.raw.length); }
		if (!EN_INGLES) x = x.replace(/^(?:la )?vigencia de (la|el|los|las) /i, (_, a) => `si sigue${/s$/.test(a) ? 'n' : ''} vigente${/s$/.test(a) ? 's' : ''} ${a} `);
		if (!EN_INGLES) for (const [re, a] of ART) if (re.test(x)) { x = a + x; break; }
		// Sin artículo conocido, «No encuentro porosidad de una roca» no se entiende bien.
		if (!EN_INGLES && !/^(el|la|los|las|lo|un|una|si|qu[ée]|c[óo]mo|cu[áa]l|cu[áa]les|cu[áa]nt[oa]s?|cu[áa]ndo|cada|qui[ée]n(es)?|d[óo]nde|por|para|a|en|de|con|es[aeo]s?|est[aeo]s?|sus?|tus?|otr[oa]s?|m[áa]s|ning[úu]n[a]?|alg[úu]n[a]?|informaci[óo]n|datos|afilia\p{L}*)(?!\p{L})/iu.test(x)) x = 'información sobre ' + x;
		return x;
	}).filter((x, i, l) => l.indexOf(x) === i).slice(0, 4);
}
/** «¿Cuántos visitantes más tuvo?», «¿cuánto sería el año?»: la frase no está escrita en ninguna parte, pero su cifra sale de las citadas. Se publica la
 *  operación con sus números, no la frase. Solo si la pregunta pide esa operación y hay una única forma de llegar a la cifra. */
function cuentaDe(cuerpo, ps, fs = []) {
	const R = RESPALDO, ns = (t) => R.leer(t).filter((x) => x.k === 'n'), P = R.llano(pre.chatInput), C = R.llano(cuerpo), fuente = ps.flatMap((x) => x.o.ks.filter((t) => t.k === 'n').map((t) => ({ t, x }))), hay = new Set(fuente.map((y) => y.t.v)), enP = new Set(ns(pre.chatInput).map((t) => t.v));
	// El operando puede estar en otra oración de lo citado («480 unidades» en una, «10 % de descuento» en otra). Entonces la frase tiene que nombrarlo, o ser la
	// única cifra con la que sale; y se cita también esa oración.
	if (fs.length) {
		const X = fs.map(R.fuente).flatMap((F) => F.os.map((o) => ({ F, o }))), T = X.flatMap((x) => x.o.ks.filter((t) => t.k === 'n').map((t) => ({ t, x }))), enC = new Set(ns(cuerpo).map((t) => t.v)), nv = [...new Set([...enC].filter((v) => !T.some((y) => y.t.v === v) && !enP.has(v)))], eq = (a, b) => Math.abs(a - b) < 0.005, cf = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
		if (nv.length === 1 && nv[0] > 0) {
			const r = [], pc = (y) => y.t.u === '%' || /%/.test(String(y.t.raw)), agrega = (op, de, otras) => { if (!r.some((z) => z.op === op)) r.push({ op, de, otras }); };
			for (const b of T.filter(pc)) if (b.t.v > 0 && b.t.v < 100 && /\b(DESCUENTO|REBAJA|DISCOUNT)/.test(R.llano(b.x.o.o))) for (const a of T) if (!pc(a) && enC.has(a.t.v) && eq(a.t.v * (1 - b.t.v / 100), nv[0])) agrega(`${cf(a.t.v)} − ${cf(b.t.v)} %`, a, [a.x, b.x]);
			for (const m of X.filter((x) => /\b(LA MITAD|HALF)\b/.test(R.llano(x.o.o)))) if (/\b(MITAD|HALF)\b/.test(C)) for (const a of T) if (a.x.F.f === m.F.f && !pc(a) && eq(a.t.v / 2, nv[0])) agrega(`${cf(a.t.v)} ÷ 2`, a, [a.x, m]);
			if (r.length === 1) { const { op, de: a, otras } = r[0], fr = String(a.x.o.o), en = fr.toLowerCase().indexOf(String(a.t.raw).toLowerCase().trim()), un = fr.slice(Math.max(0, en)).match(/^[\d.,]*\d\s+(\p{L}{4,})/u); return { texto: (EN_INGLES ? 'With those figures: ' : 'Con esas cifras: ') + op + ' = ' + cf(nv[0]) + (un && !/^(más|menos|para|como|cada|entre)$/i.test(un[1]) ? ' ' + un[1] : '') + '.', fs: [...new Set(otras.map((x) => x.F.f))], citar: otras }; }
		}
	}
	const nuevas = [...new Map(ns(cuerpo).filter((t) => !hay.has(t.v) && !enP.has(t.v)).map((t) => [t.v, t])).values()]; if (nuevas.length !== 1 || !(nuevas[0].v > 0)) return null;
	const N = nuevas[0], pct = (y) => /^ ?(%|POR CIENTO|PERCENT)/.test(R.llano(y.x.o.o).slice(R.llano(y.x.o.o).indexOf(R.llano(y.t.raw)) + String(y.t.raw).length)) || /%/.test(y.t.raw) || y.t.u === '%', q = fuente.filter((y) => !pct(y)), p = fuente.filter(pct), u = (y) => y.t.u || '', salen = [], igual = (a, b) => Math.abs(a - b) < 0.005, cifra = (v) => v.toLocaleString('de-DE', { maximumFractionDigits: 2 });
	const pon = (op, de) => { if (!salen.some((s) => s.op === op)) salen.push({ op, de }); };
	for (const a of q) for (const b of q) if (a !== b && u(a) === u(b)) {
		if (a.t.v > b.t.v && igual(a.t.v - b.t.v, N.v) && /\b(MAS|MENOS|DIFERENCIA|CRECI|AUMENT|SUBI|BAJ|DISMINUY|MORE|FEWER|LESS|DIFFERENCE)/.test(P + ' ' + C)) pon(`${cifra(a.t.v)} − ${cifra(b.t.v)}`, [a, b]);
		if (a.t.v >= b.t.v && igual(a.t.v + b.t.v, N.v) && /\b(TOTAL|CONTANDO|SUM|INCLUY|JUNT[AO]S|ADEMAS|MAS EL|MAS LA|ALTOGETHER|INCLUDING)/.test(P)) pon(`${cifra(a.t.v)} + ${cifra(b.t.v)}`, [a, b]);
	}
	for (const a of q) { if (igual(a.t.v * 12, N.v) && /\b(ANO|ANUAL|DOCE MESES|12 MESES|YEAR)/.test(P) && /\b(MENSUAL|MES|MONTHLY)/.test(R.llano(a.x.o.o))) pon(`${cifra(a.t.v)} × 12`, [a]); for (const b of p) if (b.t.v > 0 && b.t.v < 100 && igual(a.t.v * (1 - b.t.v / 100), N.v) && /\b(DESCUENTO|REBAJA|DISCOUNT)/.test(R.llano(b.x.o.o))) pon(`${cifra(a.t.v)} − ${cifra(b.t.v)} %`, [a, b]); }
	if (salen.length !== 1) return null; const { op, de } = salen[0], a = de[0], frase = String(a.x.o.o), sitio = frase.toLowerCase().indexOf(String(a.t.raw).toLowerCase().trim()), tras = frase.slice(Math.max(0, sitio)).match(/^[\d.,]*\d\s+(\p{L}{4,})/u), unidad = tras && !/^(más|menos|para|como|cada|entre)$/i.test(tras[1]) ? tras[1] : '';
	return { texto: (EN_INGLES ? 'With those figures: ' : 'Con esas cifras: ') + op + ' = ' + cifra(N.v) + (unidad ? ' ' + unidad : '') + '.', fs: [...new Set(de.map((y) => y.x.F.f))] };
}
function documental(it) {
	const R = RESPALDO, dePanel = (p) => FRAG.get(String(p)) && FRAG.get(String(p)).panel, puntos = textos(it.puntos).map(String).filter((p) => FRAG.get(p)), web = puntos.filter((p) => !dePanel(p));
	// En una pregunta mixta el intérprete puede contestar con respuesta + puntos en vez de afirmaciones: vale igual. Con puntos de la web o del
	// panel, cada oración se comprueba y se cita por separado; el texto libre no se publica junto a una cita que no lo prueba.
	const libre = !textos(it.afirmaciones).length && !(it.afirmaciones || []).length && typeof it.respuesta === 'string' && it.respuesta.trim();
	const propia = (o) => /\b(puedo|podemos|te ayudo|cu[ée]ntame|dime|con gusto|gracias|bienvenid|hola|soy cira|busc(o|ar[ée])|no (lo )?tengo|sin confirmar|i can|let me)\b/i.test(o), oras = (t) => t.split(/(?<=[.;!?])\s+/).map((o) => o.replace(/;$/, '.').trim()).filter((o) => o && !/^¿/.test(o));
	const sueltas = libre && puntos.length && ['busqueda', 'orientacion', 'institucional'].includes(it.tipo) ? oras(it.respuesta).filter((o) => !propia(o)).map((o) => [o, puntos]) : [];
	if (libre && puntos.length && !web.length && ['orientacion', 'institucional'].includes(it.tipo)) it.respuesta = null;
	// Sin puntos, un texto de orientación solo conversa: lo que afirme de la Cámara o de sus documentos necesita cita.
	if (libre && !puntos.length && it.tipo === 'orientacion') { const deja = String(it.respuesta).split(/(?<=[.!?])\s+/).filter((o) => propia(o) || /^¿/.test(o) || !/\b(c[áa]mara|gu[íi]a|afiliaci[óo]n|cuota|cursos?|foro|feria|cap[íi]tulos?|junta directiva|requisitos?|beneficios?)\b/i.test(o)); if (deja.length < String(it.respuesta).split(/(?<=[.!?])\s+/).length) { validacion.corregidos.push('orientación con datos sin cita'); it.respuesta = deja.join(' ') || null; } }
	const pares = [...(Array.isArray(it.afirmaciones) ? it.afirmaciones : []), ...sueltas].map((x) => (Array.isArray(x) ? { texto: x[0], refs: x.length > 2 ? x.slice(1).flat() : x[1] } : x && typeof x === 'object' ? { texto: x.texto, refs: x.refs || x.fuentes } : null)).filter((x) => x && typeof x.texto === 'string');
	const cuentas = [], buenas = [], malas = [], citas = [], pon = (o) => { const fs = o.fs; delete o.fs; buenas.push({ ...o, refs: fs.map((f) => String(f.id)), fuentes: fs.map((f) => ({ id: f.id, titulo: f.titulo, url: f.url, publicado: f.publicado || null, ...(f.panel ? { consultado: f.comprobado || null, ambito: f.ambito, borrador: f.borrador } : {}) })) }); };
	let previo = null;
	for (const p of pares.slice(0, 12)) {
		let texto = p.texto.replace(/https?:\/\/\S+/g, '').replace(/[<>{}]/g, '').replace(/\s+/g, ' ').trim();
		// «Sí» y «No» responden a la pregunta, no a la fuente: se quedan solo si la frase trata de todo lo preguntado con la misma polaridad.
		const si = texto.match(/^(s[íi]|no|yes)\s*[,.:;]\s*/i); let cuerpo = si ? texto.slice(si[0].length).replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : texto;
		if (si) { const resto = texto.slice(si[0].length), ks = new Set(R.contenido(R.leer(resto)).flatMap((t) => [t.c, t.u].filter(Boolean))), neg = /\b(no|not|sin|nunca)\b/i.test(resto), qn = /\b(no|not|sin|nunca)\b/i.test(pre.chatInput), afirma = !/^no/i.test(si[1]), cubre = [...R.PREGUNTA].every((k) => ks.has(k)); if (!(cubre && !qn && afirma !== neg) || /\b(todos?|todas?|siempre|solo|all|always|only)\b/i.test(pre.chatInput)) texto = cuerpo; }
		// La cita puede venir dentro de la frase («… de 8:00 a 16:00. (D3)»). Sin cita, se busca la fuente que la prueba: la comprobación es la misma.
		const dentro = []; const saca = (t) => t.replace(/\s*[(\[]\s*(D\d{1,2}(?:\s*[,;y]\s*D\d{1,2})*)\s*[)\]]/g, (_, l) => { dentro.push(...l.match(/D\d+/g)); return ''; }).trim(); texto = saca(texto); cuerpo = saca(cuerpo);
		const refs = [...new Set([...textos(p.refs).flatMap((r) => String(r).split(/\s*[,;]\s*/)).map((r) => r.replace(/^\[|\]$/g, '').trim()), ...dentro])]; let fs = [...new Set(refs.map((r) => FRAG.get(r) || FRAG.get(r.replace(/^D(?=\d+\.\d+$)/, ''))).filter(Boolean))];
		if (texto && !refs.length) { const f = [...new Set(FRAG.values())].filter(Boolean).find((g) => R.comprueba(cuerpo, [g], previo)); if (f) fs = [f]; }
		if (!texto || !fs.length) { malas.push(texto ? 'cita que no se entregó' : 'vacía'); continue; }
		// «Tienes descuentos»: la fuente se lo reconoce a los afiliados, no a quien pregunta. Sale el pasaje.
		const ajeno = /\b(tienes|recibes|obtienes|disfrutas|cuentas con|you (get|have|receive))\b/i.test(cuerpo) && fs.some((f) => /\bafiliad[ao]s?\b/i.test(f.texto)) && !/\b(soy|somos|estoy|estamos|ya) (una? )?(empresa )?(afiliad|miembro)/i.test(pre.chatInput);
		const prueba = R.comprueba(cuerpo, fs, previo);
		if (prueba && !ajeno) { previo = prueba.suj || previo; pon({ texto, fs: [...prueba] }); continue; }
		// «… que la primera, que se realizó en 1986»: si solo falla el inciso final, se publica lo demás.
		const sinInciso = cuerpo.replace(/,\s*(?:que|la cual|el cual|which|\p{L}+(?:ad[oa]s?|id[oa]s?|ed)\s(?:en|el|in|on))\s[^,.;]+(?=[.;]?$)/iu, ''), pi = sinInciso !== cuerpo && R.comprueba(sinInciso, fs, previo);
		if (pi) { previo = pi.suj || previo; pon({ texto: sinInciso, fs: [...pi] }); continue; }
		const ps = R.pasajes(cuerpo, fs), doble = cuentaDe(cuerpo, ps, fs); if (doble && doble.citar) for (const x of doble.citar) if (!ps.some((y) => y.o === x.o)) ps.push(x); if (!ps.length) { malas.push('sin respaldo en lo citado'); continue; }
		validacion.corregidos.push('frase no comprobable: se cita la fuente'); for (const x of ps) if (!citas.some((c) => c.o === x.o)) { citas.push(x); buenas.push({ cita: x }); }
		const cuenta = doble && doble.citar ? doble : cuentaDe(cuerpo, ps); if (cuenta && !cuentas.some((c) => c.texto === cuenta.texto)) cuentas.push({ ...cuenta, literal: true });
	}
	// Pasajes literales: juntos si son de la misma fuente, en su orden, y sin repetir lo que ya se dijo con otras palabras de esa oración.
	const hechas = new Set(), salida = [];
	for (const b of buenas) {
		if (!b.cita) { salida.push(b); continue; }
		const f = b.cita.F.f; if (hechas.has(f)) continue; hechas.add(f);
		const os = citas.filter((c) => c.F.f === f).map((c) => c.o).sort((x, y) => x.i - y.i), corta = (t) => (t.length > 600 ? t.slice(0, 600).replace(/\s+\S*$/, '') + ' …' : t), frase = os.map((o, i) => (i && o.i > os[i - 1].i + 1 ? '(…) ' : '') + corta(o.o)).join(' ');
		const vencida = os.some((o) => o.ts.some((t) => t.k === 'd' && /^[FR]\d/.test(t.c) && t.c.slice(1, 11) < HOY) && /\b(será|serán|abrirá|comenzará|iniciará|empezará|habrá)\b/i.test(o.o));
		salida.push({ literal: true, texto: (EN_INGLES ? `From “${f.titulo}” (in Spanish): “${frase}”` : f.panel ? frase : `Según «${f.titulo}»: «${frase}»`) + (vencida ? (EN_INGLES ? ' That date has passed.' : ' Esa fecha ya pasó.') : ''), refs: [String(f.id)], fuentes: [{ id: f.id, titulo: f.titulo, url: f.url, publicado: f.publicado || null, ...(f.panel ? { consultado: f.comprobado || null, ambito: f.ambito, borrador: f.borrador } : {}) }], oraciones: os });
	}
	for (const c of cuentas) salida.push({ literal: true, cuenta: true, texto: c.texto, refs: c.fs.map((f) => String(f.id)), fuentes: c.fs.map((f) => ({ id: f.id, titulo: f.titulo, url: f.url, publicado: f.publicado || null })), oraciones: [] });
	// «También recomienda X», sin sujeto, junto a la oración completa que ya dice X.
	const pal = (t) => (plano(t).match(/[A-Z0-9Ñ]{4,}/g) || []).filter((w) => !/^(TAMBIEN|ADEMAS|ASIMISMO|LUEGO|DESPUES)$/.test(w)), dicha = (t, o) => { const en = new Set(pal(o)), ws = pal(t); return ws.length > 1 && ws.every((w) => en.has(w)); };
	const finales = salida.filter((b) => b.literal || !salida.some((c) => c.literal && b.refs.length === 1 && c.refs[0] === b.refs[0] && c.oraciones.some((o) => R.comprueba(b.texto, [{ ...FRAG.get(b.refs[0]), texto: o.o }], null) || dicha(b.texto, o.o)))).filter((b, i, l) => l.findIndex((c) => c.texto === b.texto) === i);
	finales.forEach((b) => delete b.oraciones);
	// Dos fuentes entregadas que no coinciden: se dicen los dos valores con su fecha.
	const usadas = [...new Set(finales.flatMap((b) => b.refs.map((r) => FRAG.get(r))))], dia = (s) => String(s).slice(0, 10).split('-').reverse().join('/');
	for (const { x, y, n } of finales.length ? R.discrepancia(usadas, finales.map((b) => b.texto)) : []) {
		const a = x.G.f, b = y.G.f, cuando = (f) => (f.publicado ? (EN_INGLES ? ` (published ${f.publicado})` : ` (publicado el ${dia(f.publicado)})`) : ''), ref = (f) => ({ id: f.id, titulo: f.titulo, url: f.url, publicado: f.publicado || null }), va = n ? x.ns[0].raw : `«${x.o.o}»`, vb = n ? y.ns[0].raw : `«${y.o.o}»`;
		finales.push({ literal: true, cambio: true, texto: EN_INGLES ? `The sources differ: “${a.titulo}”${cuando(a)} says ${va}; “${b.titulo}”${cuando(b)} says ${vb}.` : a.publicado && b.publicado && a.publicado !== b.publicado ? `El dato cambió: «${a.titulo}»${cuando(a)} indicaba ${va}; «${b.titulo}»${cuando(b)}, más reciente, indica ${vb}.` : `Las fuentes no coinciden: «${a.titulo}» indica ${va} y «${b.titulo}» indica ${vb}.`, refs: [String(a.id), String(b.id)], fuentes: [ref(a), ref(b)] });
	}
	// Lo que solo sabe quien pregunta no falta en las fuentes.
	const suyo = textos(it.falta).filter((x) => /\b(tu|tus|su|your) (empresa|compa[ñn][íi]a|negocio|company|business)\b|^si te (conviene|interesa)\b|^(whether|if) (it )?(suits|you)\b/i.test(x)), deFuentes = textos(it.falta).filter((x) => !suyo.includes(x));
	const falta = decirFalta(deFuentes.length || finales.length ? deFuentes : it.falta), pidio = pares.length > 0 || falta.length > 0;
	// Si se descartó todo o una parte, se dice: callarlo haría pasar por completa una respuesta incompleta.
	if (malas.length && !falta.length) falta.push(EN_INGLES ? (finales.length ? 'the rest of what you asked' : 'that information') : finales.length ? 'el resto de lo que preguntaste' : 'esa información');
	if (malas.length) validacion.corregidos.push(`afirmaciones descartadas: ${malas.join('; ')}`);
	return { pidio, ingles: EN_INGLES, afirmaciones: finales, falta, descartadas: malas.length, literales: finales.filter((b) => b.literal).length, fallo: CONOC.estado === 'fallo', fechas: [...new Set(finales.flatMap((b) => b.fuentes.map((f) => f.publicado)).filter(Boolean))].sort() };
}
