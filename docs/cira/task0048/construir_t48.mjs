// TASK-0048 · arma el candidato a partir de la exportación VIGENTE de CIRA Test. Solo escribe un archivo local: no publica ni llama a n8n.
// Uso: node construir_t48.mjs <referencia.json> <salida.json> [--variante=A|B|C|D|E|F|G|H] [--destinos=destinos.json]
// La referencia, la salida y los destinos (rutas, tablas, direcciones, credenciales) viven fuera del repositorio.
import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const aqui = path.dirname(fileURLToPath(import.meta.url)), k = (f) => fs.readFileSync(path.join(aqui, 'k', f), 'utf8').replace(/\r\n/g, '\n');
const opc = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('='))), [entrada, salida] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
// A: una lectura. B: segunda lectura si falta algo. Las demás parten del recorrido corto de K2: leen documentos solo si el mensaje da pie, responden antes de
// guardar y juntan en un nodo lo que iba en serie. C: una lectura en modo rápido. D: dos lecturas a la vez (intención y documentos). E: D sin razonamiento. G: E con razonamiento bajo solo en los mensajes difíciles. F: G con razonamiento bajo también en el lector. H: F con razonamiento bajo en toda búsqueda de empresas; sin razonar solo queda decidir que una pregunta es documental.
const RAPIDAS = { H: { lecturas: 2, tier: 'priority', esfuerzo: 'none', cuidado: 'low', busca: 'low', doc: 'low' }, F: { lecturas: 2, tier: 'priority', esfuerzo: 'none', cuidado: 'low', doc: 'low' }, G: { lecturas: 2, tier: 'priority', esfuerzo: 'none', cuidado: 'low', doc: 'none' }, C: { lecturas: 1, tier: 'priority', esfuerzo: 'low', doc: 'low' }, D: { lecturas: 2, tier: 'priority', esfuerzo: 'low', doc: 'none' }, E: { lecturas: 2, tier: 'priority', esfuerzo: 'none', doc: 'none' } };
const VARIANTE = opc.variante || 'A', R = RAPIDAS[VARIANTE] || null; if (!R && !['A', 'B'].includes(VARIANTE)) throw new Error('variante A, B, C, D, E, F, G o H');
const D = { nombre: `CIRA T48 ${VARIANTE} (aislado)`, ruta: 't48-local', rutaViva: 't48-local-vivo', tabla: 't48-estado-local', buscador: 'https://buscador.invalid', modelo: 'https://modelo.invalid/v1/chat/completions', origenes: 'https://pagina.invalid', credencialBuscador: null, credencialModelo: null, ...(opc.destinos ? JSON.parse(fs.readFileSync(opc.destinos, 'utf8')) : {}) };
const ref = JSON.parse(fs.readFileSync(entrada, 'utf8')), h = (x) => crypto.createHash('sha256').update(x).digest('hex').slice(0, 16);
const N = (n) => ref.nodes.find((x) => x.name === n) || (() => { throw new Error('la referencia no tiene el nodo ' + n); })();
// La referencia tiene que ser exactamente la congelada: si cambió, se detiene en vez de aplicar parches a ciegas.
const esperado = JSON.parse(fs.readFileSync(path.join(aqui, 'referencias/manifiesto.json'), 'utf8')).flujos.cira_test.huellas;
for (const [n, x] of Object.entries(esperado)) if (h(N(n).parameters.jsCode) !== x) throw new Error(`«${n}» no coincide con la referencia congelada: vuelve a congelar y revisa los parches`);
const js = Object.fromEntries(ref.nodes.filter((n) => n.parameters.jsCode).map((n) => [n.name, n.parameters.jsCode]));
const cambia = (n, de, a) => { const t = js[n].split(de).length - 1; if (t !== 1) throw new Error(`${n}: el texto aparece ${t} veces: ${de.slice(0, 70)}`); js[n] = js[n].split(de).join(a); };

// ── Pre ──
cambia('Pre', 'return { json: { reglas,', R ? "let vivo = false; try { vivo = !!$('Webhook vivo').first(); } catch (e) {}\nreturn { json: { vivo, nueva: meta.nueva === true && !meta.turno, turno: Number.isSafeInteger(meta.turno) && meta.turno > 0 && meta.turno < 1000 ? meta.turno : 0, reglas," : 'return { json: { vivo: $input.item.json.vivo === true, reglas,');
// ── Estado ──
cambia('Estado', 'delete b.terminos; delete b.cercanos; delete b.exactos;', "delete b.terminos; delete b.cercanos; delete b.exactos;\n\t\tif (b.requisitos) { b.condiciones = b.requisitos.map((r) => (r.modo === 'exclusion' ? 'no ' : '') + r.dicho); delete b.requisitos; delete b.otros; }");
cambia('Estado', "const textoFuentes = '\\n\\nFUENTES", `const textoFuentes = ${JSON.stringify(R && R.lecturas === 2 ? k('prompt_c.txt').trimEnd() : k('prompt.txt').trimEnd() + (R ? '\n- No escribas intro.' : ''))} + '\\n\\nFUENTES`);
cambia('Estado', "!usadas.some((f) => f.ambito === 'afiliacion') &&", "!usadas.some((f) => f.ambito === 'afiliacion') && !(conocimientoAdmin && conocimientoAdmin.web) &&");
if (R) cambia('Estado', 'return [{ json: { systemPrompt: prompt,', k('compuerta.js') + 'return [{ json: { doc: NECESITA_DOC, ' + (R.cuidado ? `...(${R.busca ? '!NECESITA_DOC || ' : ''}CUIDADO ? { esfuerzo: ${JSON.stringify(R.cuidado)} } : {}), ` : '') + 'systemPrompt: prompt,');
// La frase de contexto se descarta siempre (no tiene fuente): pedirla solo cuesta tiempo.
if (R) for (const [de, a] of [[/, intro \(una frase de máximo 130 caracteres[^)]*\)/, ''], [/,\\"intro\\":\\"<frase>\\"/g, ''], [/ \(o intro en busqueda\)/, '']]) { if (!de.test(js.Estado)) throw new Error('Estado: cambió la petición de intro'); js.Estado = js.Estado.replace(de, a); }
// ── Compilar ──
cambia('Compilar', "'puntos', 'abierta', 'paso'];\n\tconst lista", "'puntos', 'abierta', 'paso', 'afirmaciones', 'falta', 'consultar', 'comparar'];\n\tconst lista");
// «Quita lo de Carabobo» con la lista mal formada ({"de": ["sede"]} o "sede"): se lee lo mismo que si viniera bien.
cambia('Compilar', '\t\tquitar: lista(o.quitar),', "\t\tquitar: Array.isArray(o.quitar) ? o.quitar : typeof o.quitar === 'string' ? [o.quitar] : o.quitar && typeof o.quitar === 'object' ? Object.values(o.quitar).flat(2).filter((x) => typeof x === 'string') : [],");
cambia('Compilar', '\t\tpuntos: lista(o.puntos),', "\t\tpuntos: lista(o.puntos),\n\t\tafirmaciones: lista(o.afirmaciones), falta: textos(o.falta), consultar: textos(o.consultar), comparar: o.comparar === true || Array.isArray(o.comparar) && o.comparar.length ? o.comparar : null,\n\t\t_otrosIlegible: o.otros != null && !Array.isArray(o.otros) && typeof o.otros !== 'string',");
cambia('Compilar', "for (const k of Object.keys(o)) if (!COMPACTAS.includes(k))", "for (const k of Object.keys(o)) if (!COMPACTAS.includes(k) && k !== '_otrosIlegible')");
cambia('Compilar', "'puntos', 'abierta', 'paso'];\nfor (const k of Object.keys(it))", "'puntos', 'abierta', 'paso', 'afirmaciones', 'falta', 'consultar', 'comparar', '_otrosIlegible'];\nfor (const k of Object.keys(it))");
cambia('Compilar', 'const _in = $input.first().json;', "const _in = (() => { if (!est.atajo) try { return $('Intérprete').first().json; } catch (e) {} return $input.first().json; })();");
cambia('Compilar', 'const _parche = {};', k('documental.js') + 'let DOC = null, LUGAR_TEMA = null, LUGARES_VISTOS = null;\nconst _parche = {};');
cambia('Compilar', 'json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), ...o, _parche }', "json: { matriz: MATRIZ.version, validacion, t_compilar: Date.now(), documental: DOC, lugar_tema: LUGAR_TEMA || st.lugar_tema || [], lugares_vistos: LUGARES_VISTOS || st.lugares_vistos || [], ...o, _parche }");
cambia('Compilar', "// TASK-0047 · K2. Dos lecturas que no pueden depender", `// TASK-0048 · lo documental se valida antes de decidir la acción. La segunda lectura (variante B) solo aporta afirmaciones y faltantes.
try {
	let s2; try { s2 = $('Intérprete 2').first().json; } catch (e) { s2 = $('Intérprete').all()[1].json; }
	const t2 = String(s2.output ?? s2.choices[0].message.content), o2 = JSON.parse(t2.slice(t2.indexOf('{'), t2.lastIndexOf('}') + 1));
	if (Array.isArray(o2.afirmaciones) && o2.afirmaciones.length || textos(o2.falta).length) { it.afirmaciones = o2.afirmaciones; it.falta = textos(o2.falta); }
} catch (e) {}
// Nadie leyó documentos (no había, o falló) y el intérprete dijo qué se pregunta: ese es el dato que falta.
if (!(it.afirmaciones || []).length && !textos(it.falta).length && textos(it.consultar).length && it.tipo !== 'fuera_de_alcance') it.falta = textos(it.consultar);
DOC = documental(it);
const EMPIEZA = /\\bwhere (?:should|do|can|could) (?:we|i) (?:start|begin)|por d[oó]nde (?:se )?(?:empe|empi|comen|comien|arran)/i;
// Quien dice que quiere invertir recibe los pasos con su cita y una forma concreta de seguir, aunque no haya preguntado nada.
if (it.tipo === 'orientacion' && it.rol === 'inversionista' && !it.paso && !(it.aliados || []).length && (it.abierta === true || EMPIEZA.test(pre.chatInput) && !st.busqueda && !st.orientacion && !st.pendiente && !(st.tarjetas || []).length)) {
	// Abre la conversación: recibe la bienvenida y las formas de entrar de K2, y la guía se suma con su cita. Solo se dice qué falta si además preguntó algo concreto.
	it.abierta = true; it.respuesta = null; it.ambiguedad = {}; DOC.contacto = false; if (!(pre.chatInput.match(/[^.!?¿]*\\?/g) || []).some((q) => !EMPIEZA.test(q))) DOC.falta = []; else DOC.falta = DOC.falta.filter((x) => !/^(esa información|that information|el resto de lo que preguntaste|the rest of what you asked)$/.test(x));
} else if (DOC.afirmaciones.length && it.tipo === 'orientacion' && it.rol === 'inversionista' && !it.paso && !(it.aliados || []).length && !(it.ambiguedad || {}).pregunta) { it.abierta = false; it.respuesta = null; it.ambiguedad = { hay: true, pregunta: '¿Quieres participar en un proyecto, buscar un socio local o introducir tus productos y servicios en Venezuela?', opciones: [] }; it.voz = { ...(it.voz || {}), sugerencias: ['Participar en un proyecto de producción', 'Buscar un socio local', 'Ofrecer productos o servicios'] }; }
if (DOC.afirmaciones.length && (it.tipo === 'fuera_de_alcance' || it.tipo === 'ambigua' || it.tipo === 'orientacion' && it.abierta !== true && !(it.aliados || []).length && !(it.puntos || []).length && !(it.ambiguedad || {}).pregunta)) { validacion.corregidos.push(it.tipo + ' → institucional: hay respuesta documental'); it.tipo = 'institucional'; }
${k('lugares.js')}// TASK-0047 · K2. Dos lecturas que no pueden depender`);
// «Somos un fondo extranjero, ¿por dónde empezamos para entrar al mercado?»: mismo saludo que ya se contestaba al instante, dicho con otras palabras.
cambia('Estado', 'oportunidad oportunidades explorar evaluar evaluando evaluamos', 'oportunidad oportunidades explorar evaluar evaluando evaluamos donde empezar empezamos empiezo empezaria empezariamos comenzar comenzamos comienzo arrancar arranco arrancamos');
cambia('Estado', 'if (st.pendiente) resumen.pendiente =', 'if ((st.lugar_tema || []).length && !((st.busqueda || {}).lugares || []).length) resumen.lugar_anterior = st.lugar_tema.map((l) => l.texto);\n\tif (st.elegida) resumen.empresa_elegida = st.elegida.nombre;\n\tif (st.documental) resumen.consulta_anterior = [st.documental.pregunta.slice(0, 120), st.documental.titulo].filter(Boolean).join(\' · \');\n\tif (st.pendiente) resumen.pendiente =');
cambia('Compilar', "\tif (l.relacion === 'zona_atendida') { limit.push({ tipo: 'zona', lugar: l }); continue; }\n", "\tif (l.relacion === 'zona_atendida') { limit.push({ tipo: 'zona', lugar: l }); continue; }\n\tif (ZONAS_POR_ESTADO[t]) { const de = ZONAS_POR_ESTADO[t]; if (l.relacion === 'trabajos') exp.estados = [...(exp.estados || []), ...de]; else for (const e of de) add(l.relacion === 'sede' ? 'sede_estados' : 'lugar_cualquiera', e); avisos.push(`Solo empresas con ${l.relacion === 'sede' ? 'sede' : l.relacion === 'trabajos' ? 'trabajos documentados' : 'sede o trabajos documentados'} en ${l.texto} (${de.map((e) => e[0] + e.slice(1).toLowerCase()).join(', ')}).`.replace('Guarico', 'Guárico').replace('Tachira', 'Táchira').replace('Merida', 'Mérida')); continue; }\n");
cambia('Compilar', 'const anioOk = (v) =>', k('requisitos.js') + k('eleccion.js') + 'const OTRA = pideOtraQueHace(it, pre.chatInput, st);\nif (OTRA) { it = { ...it, tipo: \'busqueda\', cambio: \'nueva\', actividad: st.busqueda.actividad, relacion: OTRA, exactos: st.busqueda.exactos || [], terminos: st.busqueda.terminos || [], cercanos: [], lugares: [], excluir: [], empresa: {}, comparar: null, ambiguedad: {} }; validacion.corregidos.push(\'pide otra empresa de las de antes, por lo que hace\'); }\nconst ELECCION = leerEleccion(it, pre.chatInput, st);\nif (ELECCION) { it.tipo = \'ficha\'; it.comparar = ELECCION.pos; it.ambiguedad = {}; validacion.corregidos.push(\'pregunta sobre las tarjetas mostradas\'); }\nelse if (preguntaPrecio(it, pre.chatInput, st)) { it.tipo = \'ficha\'; it.comparar = st.tarjetas.slice(0, 4).map((_, i) => i + 1); it.ambiguedad = {}; validacion.corregidos.push(\'precio de las tarjetas mostradas: ninguna ficha lo trae\'); }\nelse if (sobreLaElegida(it, pre.chatInput, st)) { it.tipo = \'ficha\'; it.empresa = { id: st.elegida.id, nombre: st.elegida.nombre }; it.ambiguedad = {}; validacion.corregidos.push(\'se refiere a la empresa de la que se hablaba\'); }\nelse if (preguntaCualCumple(it, pre.chatInput, st)) { it.tipo = \'busqueda\'; it.cambio = \'anadir\'; it.empresa = {}; validacion.corregidos.push(\'pregunta por una condición, no por una ficha\'); }\nconst LEIDOS = leerRequisitos(it, pre.chatInput);\nif (it.requiere_trabajos_documentados === true && it.cambio === \'nueva\' && !(it.lugares || []).some((l) => l && l.relacion === \'trabajos\') && !hablaDeObras(pre.chatInput)) { it.requiere_trabajos_documentados = false; validacion.corregidos.push(\'trabajos documentados que nadie pidió: no se filtra\'); }\nconst anioOk = (v) =>');
cambia('Compilar', "map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 4),\n};", "map((x) => str(Array.isArray(x) ? x[x.length - 1] : x)).filter(Boolean).slice(0, 12),\n};");
cambia('Compilar', "\tfor (const L of I.lugares) {\n\t\tif (L.relacion === 'sin_precisar' && S.lugares.length) {\n\t\t\t// «en Falcón» tras «trabajos en Zulia»: sustituye el último lugar y conserva su relación.\n\t\t\tconst ult = S.lugares[S.lugares.length - 1];\n\t\t\tS.lugares = S.lugares.slice(0, -1).concat([{ texto: L.texto, relacion: ult.relacion }]);\n\t\t} else {\n\t\t\tS.lugares = S.lugares.filter((x) => x.relacion !== L.relacion).concat([L]);\n\t\t}\n\t}\n", "\t// Cambiar de lugar retira el anterior, aunque uno se dijera «en Anzoátegui» y el otro «las del Zulia». Solo conviven una sede y un lugar de trabajos dichos así.\n\tif (I.lugares.length) {\n\t\tconst ult = S.lugares[S.lugares.length - 1], ls = I.lugares.map((L) => (I.lugares.length === 1 && L.relacion === 'sin_precisar' && ult ? { texto: L.texto, relacion: ult.relacion } : L)), rel = ls.map((l) => l.relacion);\n\t\tS.lugares = unirLugares(rel.includes('sin_precisar') ? [] : S.lugares.filter((x) => x.relacion !== 'sin_precisar' && !rel.includes(x.relacion)), ls);\n\t}\n");
// «Necesito ayuda con unos equipos» y luego «hay que calibrarlos»: «equipos» no era un oficio aparte; lo nuevo lo precisa.
cambia('Compilar', "} else if (cambio === 'anadir') {\n", "} else if (cambio === 'anadir') {\n\tif (I.actividad && /^((UNOS|UNAS|LOS|LAS|MIS|VARIOS) )?(EQUIPOS?|MAQUINAS?|MAQUINARIAS?|COSAS|SERVICIOS?|MATERIALES|PRODUCTOS)$/.test(plano(S.actividad || '')) && !/\\b(TAMBIEN|ADEMAS|ALSO)\\b/.test(plano(pre.chatInput))) { S.actividad = null; S.terminos = []; S.cercanos = []; S.exactos = []; }\n");
// El modelo inventó una vez «orientacional»: se entiende o se trata como una pregunta a la Cámara, que solo contesta con fuente. No es un fallo técnico.
cambia('Compilar', 'for (const [k, vals] of Object.entries(ENUM)) if (it[k] != null', "if (typeof it.tipo === 'string' && it.tipo && !ENUM.tipo.includes(it.tipo)) { validacion.corregidos.push('tipo desconocido: ' + it.tipo.slice(0, 40)); it.tipo = /^bus/i.test(it.tipo) || it.actividad ? 'busqueda' : /^(ambig|aclar)/i.test(it.tipo) && (it.ambiguedad || {}).pregunta ? 'ambigua' : /^fuera/i.test(it.tipo) ? 'fuera_de_alcance' : /^salud/i.test(it.tipo) ? 'saludo' : 'institucional'; }\nfor (const [k, vals] of Object.entries(ENUM)) if (it[k] != null");
cambia('Compilar', 'S.otros = unir(S.otros, I.otros, 4);', 'S.otros = unir(S.otros, I.otros, 12);');
// La frase de contexto que el modelo añadía de memoria («los gasoductos transportan gas…») no tiene fuente: no se publica.
cambia('Compilar', 'else out.intro = intro;', "else out.introDescartada = 'sin_fuente';");
// Orientación con respaldo de la web: el texto ya va arriba, frase por frase y con cita. No se repite sin ella.
cambia('Compilar', "	if (!texto) { validacion.corregidos.push('orientación sin texto');", "	if (DOC.afirmaciones.length) texto = '';\n	else if (!texto) { validacion.corregidos.push('orientación sin texto');");
// Fuera de lo que cubren las fuentes: no se publica lo que el modelo sepa por su cuenta.
cambia('Compilar', "mensaje: str(it.respuesta) || 'Eso queda fuera de lo que puedo ayudarte. Puedo buscar empresas afiliadas a la Cámara Petrolera por servicio, producto, sector o lugar.'", "mensaje: DOC.falta.length === 1 && DOC.falta[0].length <= 90 && !/^(esa información|that information)$/.test(DOC.falta[0]) ? (ingles ? `I can\\'t find ${DOC.falta[0]} in the Chamber sources I can check. I can look for member companies by service, product, sector or place.` : `${/^(si|whether) /.test(DOC.falta[0]) ? 'No puedo confirmar ' : 'No encuentro '}${DOC.falta[0]} ${/^si /.test(DOC.falta[0]) ? 'con' : 'en'} las fuentes de la Cámara que puedo consultar. Puedo buscar empresas afiliadas por servicio, producto, sector o lugar.`) : ingles ? 'I don\\'t have that information in the member profiles or in the Chamber sources I can check. I can look for member companies by service, product, sector or place.' : 'No tengo ese dato en los perfiles ni en las fuentes de la Cámara que puedo consultar. Puedo buscar empresas afiliadas por servicio, producto, sector o lugar.'");
cambia('Compilar', "if (it.tipo === 'fuera_de_alcance') {", "if (it.tipo === 'fuera_de_alcance' && !/[?¿]/.test(pre.chatInput) && plano(pre.chatInput).split(/\\s+/).length <= 8 && /\\b(GRACIAS|MOMENTO|MOMENTICO|YA VUELVO|ESPERA|CHAO|ADIOS|HASTA LUEGO|LISTO|PERFECTO|THANKS|THANK YOU|BYE|WAIT)\\b/.test(plano(pre.chatInput))) { DOC = { ...DOC, pidio: false }; return salida({ accion: 'conversar', mensaje: EN_INGLES ? 'Sure. I am here whenever you want to continue.' : 'Con gusto. Aquí sigo cuando quieras continuar.', intent: it }); }\nif (it.tipo === 'fuera_de_alcance') {\n	const ingles = EN_INGLES;\n	DOC = { ...DOC, pidio: false };");
// «Que repare, no que venda»: es la relación pedida, no una actividad ajena. Se ordena por ella y se avisa de lo que no se puede descartar.
cambia('Compilar', "for (const x of S.excluir) {\n	if (x.campo === 'sector') {", "const raicesO = (s) => plano(s).split(/[^A-Z0-9]+/).filter((w) => w.length > 4).map((w) => w.slice(0, 6));\nS.excluir = S.excluir.filter((x) => { if (x.campo !== 'actividad' || !(raicesO(x.valor).some((w) => raicesO(S.actividad || '').includes(w)) || /^(LOS |LAS )?(DISTRIBU|VENDED|VENTA|COMERCIALIZ|FABRICA|REPARA|MANTENIM|ALQUIL|REPRESENTANT|INTERMEDIARI|REVEND)[A-Z]*$/.test(plano(x.valor)))) return true; return false; });\nfor (const x of S.excluir) {\n	if (x.campo === 'sector') {");
// Tema, lugar y fecha tienen que estar en la MISMA obra: el buscador lo comprueba y «Verificar» aparta las que solo lo cumplen por separado.
cambia('Compilar', "if (lugarParam) args.lugar = lugarParam;", "if (filtros.experiencia && !filtros.experiencia.textos && S.actividad && (filtros.experiencia.estados || filtros.experiencia.desde > 1900 || filtros.experiencia.hasta)) args.tema_proyecto = [...new Set([...(S.exactos || []), ...(S.terminos || [])].map((t) => plano(t).toLowerCase()).filter((t) => t.length >= 4 && t.length <= 80))].slice(0, 12);\nif (args.tema_proyecto && !args.tema_proyecto.length) delete args.tema_proyecto;\nif (lugarParam) args.lugar = lugarParam;");
cambia('Verificar', "	// Orden: dentro de cada grupo, primero lo que coincide", "	if (c.args.tema_proyecto && rows.some((x) => x.mismo_proyecto === true)) rows = rows.filter((x) => x.mismo_proyecto !== false || (viol.push({ id: x.id, v: 'proyecto_distinto' }), false));\n	else if (c.args.tema_proyecto && rows.some((x) => x.mismo_proyecto === false)) avisosExtra.push('No encontré una obra que reúna a la vez el tema, el lugar y la fecha; estas empresas los cumplen por separado.');\n	// Orden: dentro de cada grupo, primero lo que coincide");
cambia('Compilar', "if (it.tipo === 'institucional' || it.tipo === 'saludo') {", `if (it.tipo === 'institucional' && !est.atajo) {
	const panel = (Array.isArray(it.puntos) ? it.puntos : []).map(String).filter((p) => PUNTOS.has(p));
	// Preguntas sobre la propia asistente («¿qué puedes hacer?») no necesitan documento; cualquier dato de la Cámara, sí.
	const sobreCira = /\\b(CIRA|ERES|PUEDES|AYUDAS?|AYUDARME|FUNCIONAS|HACES|GRACIAS)\\b/.test(plano(pre.chatInput)) && !/\\d/.test(str(it.respuesta) || '') && !/\\b(AFILIA|REQUISIT|COSTO|CUOTA|BENEFICI|EVENTO|CURSO|FECHA|PRECIO)/.test(plano(pre.chatInput));
	if (DOC.pidio && !(panel.length && !DOC.afirmaciones.length) || !panel.length && !sobreCira) {
		if (!DOC.pidio) DOC = { ...DOC, pidio: true, falta: [(pre.chatInput.trim().match(/^¿?\\s*((?:tienen|hay|cuentan con|aceptan|ofrecen|disponen de) [^?¿<>]{4,70})\\?$/i) || []).slice(1).map((x) => 'si ' + x.trim().toLowerCase())[0] || 'esa información'], gestiona: /\\bAFILI/.test(plano(pre.chatInput)) ? 'La afiliación la gestiona' : null };
		DOC.contacto = DOC.falta.length > 0;
		guardar({ pendiente: null });
		return salida({ accion: 'conversar', mensaje: '', intent: it });
	}
	if (panel.length && it.respuesta) it.respuesta = sinCifrasAjenas(it.respuesta, panel) || null;
}
if (it.tipo === 'institucional' || it.tipo === 'saludo') {`);
cambia('Compilar', "if (cambio === 'quitar' && I.lugares.length === 0 && quitar.length === 0)", "const _nueva = cambio === 'nueva' || cambio === 'reiniciar' || !st.busqueda && !['responde_aclaracion', 'reintentar'].includes(cambio);\nif (it.tipo === 'busqueda' || it.tipo === 'ambigua') S.requisitos = combinarRequisitos(_nueva ? 'nueva' : cambio, S.requisitos, LEIDOS, quitar);\nif (it.tipo === 'busqueda') normalizarOperadoras(S);\nif (LEIDOS.ilegibles.length) validacion.corregidos.push('condiciones con forma inválida: se leen del mensaje');\nif (cambio === 'quitar' && I.lugares.length === 0 && quitar.length === 0 && !LEIDOS.lista.length)");
cambia('Compilar', "// 3a. Ficha de una empresa.", `// 3a·0. Comparar tarjetas ya mostradas.
if (it.comparar) {
	const ts = st.tarjetas || [], pos = Array.isArray(it.comparar) ? it.comparar.map((x) => (Number.isInteger(x) ? x : typeof x === 'string' ? ts.findIndex((t) => plano(t.nombre).includes(plano(x))) + 1 : 0)) : ts.slice(0, 3).map((_, i) => i + 1);
	const ps = [...new Set(pos)].filter((p) => p >= 1 && p <= ts.length).slice(0, ELECCION ? 8 : 4);
	if (ps.length < (ELECCION ? 1 : 2)) return pedir(ts.length > 1 ? \`Te mostré \${ts.length} empresas. ¿Cuáles quieres comparar?\` : '¿Qué empresas quieres comparar? Busca primero el servicio o producto y luego dime cuáles comparo.', ts.slice(0, 4).map((t) => t.nombre), S);
	const comparadas = ps.map((p) => ({ id: ts[p - 1].id, nombre: ts[p - 1].nombre }));
	const comprobar = [...comprobaciones([...(st.busqueda && st.busqueda.requisitos || []), ...(ELECCION ? ELECCION.requisitos : [])]), ...(ELECCION ? ELECCION.partes : []).map((p) => ({ id: p.id, textos: [...(p.obra && p.lugar ? [p.lugar] : []), ...[0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => p.pruebas.map((t) => t.split('|')[n]))].filter((t) => t && t.length > 1).map((t) => t.toLowerCase()).slice(0, 8) })).filter((p) => p.textos.length), ...(!ELECCION && st.busqueda && st.busqueda.actividad ? [quitaTildes(st.busqueda.actividad).split(/[^A-Z0-9]+/).filter((w) => w.length > 3).sort((a, b) => b.length - a.length)[0]].filter(Boolean).map((w) => ({ id: 'r92', textos: [w.replace(/(ES|S)$/, '').toLowerCase()] })) : []), ...(ELECCION && ELECCION.reciente ? [{ id: 'r91', textos: ['de', 'del', 'en', 'para', 'con'] }] : [])].slice(0, 12);
	const [una, ...resto] = comparadas.map((t) => ({ accion: 'comparar', tool: 'get_empresa', args: { id: t.id, ...(comprobar.length ? { comprobar } : {}) }, queryIntent: 'COMPANY', comparadas, ...(ELECCION ? { eleccion: { partes: ELECCION.partes, requisitos: ELECCION.requisitos, catalogo: !!ELECCION.catalogo, reciente: !!ELECCION.reciente, donde: !!ELECCION.donde, ingles: EN_INGLES } } : {}) }));
	return [...salida({ ...una, humanSummary: 'comparación', params: {}, voz: vozDelAgente(null), busqueda: st.busqueda || null, intent: it }), ...resto.map((json) => ({ json }))];
}
// 3a. Ficha de una empresa.`);
cambia('Compilar', "(I.actividad || I.lugares.length || I.sector || I.excluir.length || I.periodo.desde || I.periodo.hasta);", "(I.actividad || I.lugares.length || I.sector || I.excluir.length || I.periodo.desde || I.periodo.hasta || LEIDOS.lista.length);");
// Lo que antes se avisaba como «no lo puedo comprobar» ahora lo dictamina «Verificar» empresa por empresa.
cambia('Compilar', "if (sinComprobar.length) avisos.push(", "if (sinComprobar.length && !(S.requisitos || []).length) avisos.push(");
// Las condiciones viajan con la búsqueda: el Worker devuelve, por empresa, los textos que podrían probarlas.
cambia('Compilar', "if (lugarParam) args.lugar = lugarParam;", "if (lugarParam) args.lugar = lugarParam;\nconst porComprobar = comprobaciones(S.requisitos || []);\n// Una lista vacía la rechaza el buscador entero.\nif (porComprobar.length) args.comprobar = porComprobar;");
// ── Verificar ──
cambia('Verificar', 'const fallar = (tipo, detalle)', "const fragmentosDelTurno = () => { for (const n of ['Componer 2', 'Componer']) try { return $(n).first().json.conocimiento.fragmentos || []; } catch (e) {} return []; };\n" + k('evidencias.js') + k('presentar.js') + '\nconst fallar = (tipo, detalle)');
cambia('Verificar', 'let matiz = null;', 'let matiz = null;\nlet dictamen = null;');
cambia('Verificar', 'if (r.error) {', k('comparar.js') + '\nif (r.error) {');
cambia('Verificar', 'if (lugar && lugar.respaldo) { viol.push({ respaldo: true }); rows = []; }', 'if (lugar && lugar.respaldo) { viol.push({ respaldo: true }); rows = []; }\n' + k('dictamen.js'));
cambia('Verificar', "const tarjetas = rows.map((x) => ({ id: Number(x.id), nombre: x.name }));\nif (c.accion === 'buscar')", "const tarjetas = rows.map((x, i) => ({ id: Number(x.id), nombre: x.name, ...(i < 12 && x._ev && x._ev.length ? { ev: x._ev } : {}) }));\nlet mensajeDirecto;\nif (c.accion === 'buscar')");
cambia('Verificar', '...(rows.length > 1 ? { tarjetas } : {}),', '...(rows.length > 1 ? { tarjetas } : {}), elegida: rows.length === 1 ? { id: Number(rows[0].id), nombre: rows[0].name } : null,');
cambia('Verificar', 'busqueda: c.busqueda, tarjetas, mostrados,', 'busqueda: c.busqueda, elegida: null, tarjetas, mostrados,');
cambia('Verificar', 'pendiente: null, t: Date.now() };\n} else {', `pendiente: null, t: Date.now() };
	if (dictamen && !rows.length && dictamen.descartadas.length) {
		const s = sinConfirmar(dictamen, c.busqueda || {});
		mensajeDirecto = [s.mensaje, s.pregunta].filter(Boolean).join(' ');
		if (s.pregunta) nuevo.pendiente = { pregunta: s.pregunta, opciones: s.opciones, base: { ...c.busqueda, requisitos: c.busqueda.requisitos.map((r) => ({ ...r, estricto: false })) } };
	} else if (dictamen && dictamen.requisitos.some((r) => r.por_aclarar)) nuevo.pendiente = { ...ACLARAR_INTERNACIONAL, base: c.busqueda };
} else {`);
cambia('Verificar', 'search_log_id: Date.now() * 1000 + Math.floor(Math.random() * 1000), fallo: null, violaciones: viol, filtros_meta: meta, t_mcp, _nuevo: nuevo, avisosExtra, matiz', "search_log_id: Date.now() * 1000 + (Number.isSafeInteger(Number($execution.id)) ? Number($execution.id) % 1000 : Math.floor(Math.random() * 1000)), fallo: null, violaciones: viol, filtros_meta: meta, t_mcp, _nuevo: nuevo, avisosExtra, matiz, dictamen, ...(mensajeDirecto ? { mensajeDirecto } : {})");
// ── Format Cards ──
cambia('Format Cards', 'function renderGrouped() {', k('presentar.js') + k('encabezado.js') + 'function renderGrouped() {');
cambia('Format Cards', "  var head = introHtml() + (soloLugar ? '' : lugarAviso())", "  lead = leadDictamen(lead);\n  var head = introHtml() + (soloLugar ? '' : lugarAviso())");
cambia('Format Cards', 'output = contraer(renderOperadoras());', "output = contraer((DICT && DICT.requisitos.length ? para(leadDictamen('')) : '') + renderOperadoras());");
cambia('Format Cards', 'output = contraer(renderSoloLugar());', "output = contraer((DICT && DICT.requisitos.length ? para(leadDictamen('')) : '') + renderSoloLugar());");
cambia('Format Cards', 'body += whyDetails(r, c, vista);', 'body += lineaRequisitos(r) + whyDetails(r, c, vista);');
// ── Final ──
cambia('Final', 'let output;\n', k('bloque.js') + k('comparacion.js') + 'let output;\n');
cambia('Final', "} else if (v && v.mensajeDirecto) {", "} else if (v && v.comparacion) {\n\toutput = compararHtml(v.comparacion, v._nuevo);\n} else if (c.accion === 'conversar' && c.documental && c.documental.pidio) {\n\toutput = '';\n} else if (v && v.mensajeDirecto) {");
cambia('Compilar', 'return listo({ mensaje, ...citar(conResumen, 1), contacto: true,', 'return listo({ mensaje, bienvenida: !!(DOC && DOC.pidio), ...citar(conResumen, 1), contacto: true,');
cambia('Final', '\tlet h = formato(c.mensaje);', "\tlet h = formato(c.mensaje) + (c.bienvenida ? bloqueDocumental(c.documental) : '');");
cambia('Final', 'const ahora = Date.now();', "const doc = c.bienvenida ? '' : bloqueDocumental(c.documental);\noutput = doc + (c.accion === 'detalle' && v && !v.fallo && (v.rows || []).length === 1 ? criterioFicha(pre.chatInput) : '') + output;\nconst ahora = Date.now();");
cambia('Final', "traza.atajo =", "if ((c.lugar_tema || []).length) nuevo.lugar_tema = c.lugar_tema; else delete nuevo.lugar_tema;\nif ((c.lugares_vistos || []).length) nuevo.lugares_vistos = c.lugares_vistos; else delete nuevo.lugares_vistos;\nif (c.documental && c.documental.pidio) nuevo.documental = { pregunta: String(pre.chatInput).slice(0, 300), titulo: [...new Set(c.documental.afirmaciones.flatMap((a) => (a.fuentes || []).map((f) => f.titulo)))].slice(0, 2).join(' · ').slice(0, 160) || null }; else if (c.accion === 'buscar') delete nuevo.documental;\ntraza.documental = c.documental ? { pidio: c.documental.pidio, afirmaciones: c.documental.afirmaciones.length, falta: c.documental.falta, descartadas: c.documental.descartadas, fallo: c.documental.fallo } : null;\ntraza.dictamen = (v && v.dictamen) || null;\ntraza.atajo =");
cambia('Final', "return [{ json: { respuesta: { output, type }, traza,", "return [{ json: { respuesta: { output, type }, evento: { evento: 'final', output, type }, traza,");
// Un aviso no repite lo que la frase principal ya dijo, y el texto fijo sigue el idioma de la pregunta.
cambia('Final', "const av = (c.avisos || []).concat((v && v.avisosExtra) || []).length ? '<p style=\"margin:0 0 8px 0;font-size:12px;color:var(--color-text-secondary)\">' + c.avisos.concat((v && v.avisosExtra) || []).map(esc).join(' ') + '</p>' : '';", "const dichoYa = (a) => /^Solo del sector OPERADORES/.test(a) && /sector de operadoras/.test(j.output) || /^Solo empresas con sede o trabajos documentados en /.test(a) && /(su sede en|trabajos en) [^<.]*[.]/.test(j.output), avs = (c.avisos || []).concat((v && v.avisosExtra) || []).filter((a) => !dichoYa(a));\n\tconst av = avs.length ? '<p style=\"margin:0 0 8px 0;font-size:12px;color:var(--color-text-secondary)\">' + avs.map(esc).join(' ') + '</p>' : '';");
cambia('Format Cards', "? '<div style=\"' + SMALL + ';margin:0 0 6px\">' + (MATIZ && MATIZ.relacion ? '' : ROL_NOTE) + '</div>'\n        + '<div", "? '<div");
cambia('Format Cards', "' <span style=\"' + SMALL + '\">Toca una empresa para ver su perfil.</span>');\n  var bCap", "' <span style=\"' + SMALL + '\">' + (EN ? 'Tap a company to see its profile.' : 'Toca una empresa para ver su perfil.') + '</span>');\n  var bCap");
// ── Registro ──
cambia('Build Search Log', "'T47-K2'", `'T48-${VARIANTE}'`);
cambia('Build Search Log', 'if (!u || !u.t_mcp) return [];', "if (!u || !u.t_mcp || $('Compilar').first().json.accion === 'comparar') return [];");
const CONSULTA = `// TASK-0048 · preguntas documentales: qué se respondió y qué faltó. Va a su propio registro, no al de búsquedas de empresas.
const d = $('Compilar').first().json.documental; if (!d || !d.pidio) return [];
const pre = $('Pre').first().json;
return [{ json: { turno: String($workflow.id) + ':' + String($execution.id), session_ref: pre.sessionId, pregunta: String(pre.chatInput || '').slice(0, 1000), afirmaciones: d.afirmaciones.length, fragmentos: [...new Set(d.afirmaciones.flatMap((a) => a.refs))], falta: d.falta, descartadas: d.descartadas, fallo: d.fallo, version: 'T48-${VARIANTE}' } }];`;

// ── Armado: nodos y conexiones ──
const clona = (x) => JSON.parse(JSON.stringify(x)), nodo = (name, type, typeVersion, position, parameters, extra = {}) => ({ id: crypto.randomUUID(), name, type: 'n8n-nodes-base.' + type, typeVersion, position, parameters, ...extra });
const fuera = new Set(['Build Log', "Call 'CIRA_log'"]);
const nodos = ref.nodes.filter((n) => !fuera.has(n.name)).map((n) => { const x = clona(n); x.id = crypto.randomUUID(); if (js[n.name]) x.parameters.jsCode = js[n.name]; return x; });
const g = (n) => nodos.find((x) => x.name === n);
const cred = (tipo, c) => (c ? { credentials: { [tipo]: c } } : {});
const http = (name, position, ruta, cuerpo, timeout) => nodo(name, 'httpRequest', 4.4, position, { method: 'POST', url: D.buscador + ruta, authentication: 'genericCredentialType', genericAuthType: 'httpBearerAuth', sendBody: true, specifyBody: 'json', jsonBody: cuerpo, options: { timeout } }, { onError: 'continueRegularOutput', alwaysOutputData: true, ...cred('httpBearerAuth', D.credencialBuscador) });
for (const n of nodos) {
	if (n.type.endsWith('.webhook')) { n.parameters.path = D.ruta; n.webhookId = D.ruta; n.parameters.options.allowedOrigins = D.origenes; }
	if (n.type.endsWith('.dataTable')) n.parameters.dataTableId = { __rl: true, mode: 'id', value: D.tabla };
	if (n.type.endsWith('.httpRequest')) { delete n.credentials; if (n.name === 'Intérprete') { n.parameters.url = D.modelo; Object.assign(n, cred('openAiApi', D.credencialModelo)); } else { n.parameters.url = D.buscador + new URL(n.parameters.url).pathname; Object.assign(n, cred('httpBearerAuth', D.credencialBuscador)); } }
}
Object.assign(g('Log Search'), { retryOnFail: true, maxTries: 3, waitBetweenTries: 1000 });
const si = g('¿Buscar?').parameters.conditions.conditions[0]; if (!si.leftValue.includes('["buscar","detalle"]')) throw new Error('¿Buscar? cambió de forma'); si.leftValue = si.leftValue.replace('["buscar","detalle"]', '["buscar","detalle","comparar"]');
const entradaViva = clona(g('Webhook')); Object.assign(entradaViva, { id: crypto.randomUUID(), name: 'Webhook vivo', position: [0, 520], webhookId: D.rutaViva }); entradaViva.parameters.path = D.rutaViva; entradaViva.parameters.responseMode = 'streaming';
const cond = (expr) => ({ conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, conditions: [{ id: crypto.randomUUID(), leftValue: expr, rightValue: '', operator: { type: 'boolean', operation: 'true', singleValue: true } }], combinator: 'and' }, options: {} });
const responder = (name, pos, cuerpo) => nodo(name, 'respondToWebhook', 1.5, pos, { respondWith: 'json', responseBody: cuerpo, options: { enableStreaming: true } });
const PREGUNTA = "={{ JSON.stringify({ consulta: $('Pre').first().json.chatInput, previa: ((d) => (d ? [d.pregunta, d.titulo].filter(Boolean).join(' · ').slice(0, 300) : null))(($('Estado').first().json.estado || {}).documental), limite: 8 }) }}";
nodos.push(entradaViva, nodo('Marca viva', 'code', 2, [100, 520], { jsCode: 'return [{ json: { ...$input.first().json, vivo: true } }];' }),
	http('Buscar conocimiento', [740, 300], '/cira-conocimiento/buscar', PREGUNTA, 2500), nodo('Componer', 'code', 2, [770, 300], { jsCode: k('componer.js') }),
	nodo('Avance', 'code', 2, [1100, 60], { jsCode: k('bloque.js') + k('avance.js') }), responder('Enviar avance', [1200, 60], '={{ $json.evento }}'),
	nodo('¿Vivo?', 'if', 2.2, [2560, 420], cond("={{ $('Pre').first().json.vivo }}")), responder('Responder en vivo', [2620, 520], "={{ $('Final').first().json.evento }}"),
	nodo('Consulta documental', 'code', 2, [2700, 640], { jsCode: CONSULTA }), http('Registrar consulta', [2900, 640], '/cira-conocimiento/consulta', '={{ JSON.stringify($json) }}', 3000));
const a = (...ds) => ds.map((node) => ({ node, type: 'main', index: 0 })), C = clona(ref.connections);
for (const f of fuera) delete C[f];
const TRAS = a('Limpiar estados', '¿Refrescar?', 'Build Search Log', 'Consulta documental');
Object.assign(C, { 'Webhook vivo': { main: [a('Marca viva')] }, 'Marca viva': { main: [a('Pre')] }, '¿Inmediata?': { main: [a('Compilar'), a('Buscar conocimiento')] }, 'Buscar conocimiento': { main: [a('Componer')] }, Componer: { main: [a('Intérprete')] },
	Compilar: { main: [a('Avance', '¿Buscar?')] }, Avance: { main: [a('Enviar avance')] }, Final: { main: [a('Guardar estado')] }, 'Guardar estado': { main: [a('¿Vivo?')] }, '¿Vivo?': { main: [a('Responder en vivo'), a('Respond')] }, Respond: { main: [TRAS] }, 'Responder en vivo': { main: [TRAS] }, 'Consulta documental': { main: [a('Registrar consulta')] } });
if (VARIANTE === 'B') {
	const dos = clona(g('Intérprete')); Object.assign(dos, { id: crypto.randomUUID(), name: 'Intérprete 2', position: [960, 480] }); dos.parameters.options.timeout = 12000;
	nodos.push(nodo('Revisar', 'code', 2, [860, 300], { jsCode: k('revisar.js') }), nodo('¿Segunda lectura?', 'if', 2.2, [900, 300], cond('={{ $json._segunda }}')),
		http('Buscar conocimiento 2', [900, 480], '/cira-conocimiento/buscar', "={{ JSON.stringify({ consulta: $json._consultar.join(' · '), previa: null, limite: 8 }) }}", 2500), nodo('Componer 2', 'code', 2, [930, 480], { jsCode: k('componer2.js') }), dos);
	Object.assign(C, { Intérprete: { main: [a('Revisar')] }, Revisar: { main: [a('¿Segunda lectura?')] }, '¿Segunda lectura?': { main: [a('Buscar conocimiento 2'), a('Compilar')] }, 'Buscar conocimiento 2': { main: [a('Componer 2')] }, 'Componer 2': { main: [a('Intérprete 2')] }, 'Intérprete 2': { main: [a('Compilar')] } });
}
if (R) {
	// Un nodo de código junta los que iban en serie: cada salto de n8n cuesta entre 40 y 90 ms. Los textos son los mismos; solo cambia quién resuelve `$`.
	const fusiona = (partes, externos, cuerpo) => `const _ex = { ${externos.map((n) => `${JSON.stringify(n)}: () => $(${JSON.stringify(n)})`).join(', ')} }, _n = {};
const _de = (n) => { if (_n[n]) return { first: () => _n[n][0], all: () => _n[n], item: _n[n][0] }; if (!_ex[n]) throw new Error('sin ejecutar: ' + n); return _ex[n](); };
const _corre = async (n, items, f) => { const r = await f(_de, { first: () => items[0], all: () => items, item: items[0] }, items[0] && items[0].json); return (_n[n] = JSON.parse(JSON.stringify(Array.isArray(r) ? r : r ? [r] : []))); };
${partes.map(([n, c], i) => `const _p${i} = async ($, $input, $json) => { ${c}\n};`).join('\n')}
${cuerpo}`;
	const cod = (n) => g(n).parameters.jsCode, quita = (...ns) => { for (const n of ns) { nodos.splice(nodos.findIndex((x) => x.name === n), 1); delete C[n]; } };
	// Se responde antes de guardar, como K2. El estado lleva la cuenta de turnos y el cliente dice cuántos recibió: si falta el último, se espera un instante y se relee.
	const deEstado = 'estado: JSON.stringify(nuevo),', buscaExpr = si.leftValue.replace(/^=\{\{|\}\}$/g, ''), ceroExpr = '$json.rows.length === 0'; if (cod('Final').split(deEstado).length !== 2) throw new Error('Final: ' + deEstado);
	const cierre = [['Final', cod('Final').replace(deEstado, 'estado: JSON.stringify({ ...nuevo, turnos: Math.max(pre.turno || 0, (previo.turnos || 0)) + 1 }),')], ['Build Search Log', cod('Build Search Log')], ['Consulta documental', cod('Consulta documental')]];
	const cierra = (i) => `const _f = (await _corre('Final', _i, _p${i}))[0].json, _r = await _corre('Build Search Log', [{ json: {} }], _p${i + 1}), _q = await _corre('Consulta documental', [{ json: {} }], _p${i + 2}), _fin = { ..._f, registro: _r.length ? _r[0].json : null, consulta: _q.length ? _q[0].json : null, ids: (_n['Verificar'] ? _n['Verificar'][0].json.rows || [] : []).map((x) => Number(x.id)) };`;
	// Lo que no necesita el buscador (documentos, aclaraciones, comparaciones) se termina aquí mismo: un salto menos antes de responder.
	g('Compilar').parameters.jsCode = fusiona([['Compilar', cod('Compilar')], ['Avance', cod('Avance')], ...cierre], ['Pre', 'Estado', 'Intérprete', 'Intérprete 2', 'Componer', 'Componer 2'],
		`const _s = await _corre('Compilar', $input.all(), _p0), _i = _s;
if (!(($json) => (${buscaExpr}))(_s[0].json)) { ${cierra(2)} return [{ json: { ..._s[0].json, fin: _fin } }]; }
const _a = await _corre('Avance', _s, _p1); if (_a.length) _s[0].json.avance = _a[0].json.evento;
return _s;`);
	g('Final').parameters.jsCode = fusiona([['Verificar', cod('Verificar')], ['Sin resultados', cod('Sin resultados')], ['Format Cards', cod('Format Cards')], ...cierre], ['Pre', 'Estado', 'Compilar', 'Intérprete'],
		`let _i = $input.all(); const _hubo = (($json) => (${buscaExpr}))($('Compilar').first().json);
if (_hubo) { _i = await _corre('Verificar', _i, _p0); const $json = _i[0].json; if (!$json.mensajeDirecto) _i = ${ceroExpr} ? await _corre('Sin resultados', _i, _p1) : await _corre('Format Cards', _i, _p2); }
${cierra(3)}
return [{ json: _fin }];`);
	quita('Avance', 'Marca viva', 'Verificar', '¿Directo?', '¿Cero?', 'Sin resultados', 'Format Cards', 'Build Search Log', 'Consulta documental');
	const leer = g('Leer estado'); leer.executeOnce = true; leer.parameters.filters.conditions[0].keyValue = "={{ $('Pre').first().json.sessionId }}";
	g('Log Search').parameters.jsonBody = "={{ JSON.stringify($('Final').first().json.registro) }}"; g('Registrar consulta').parameters.jsonBody = "={{ JSON.stringify($('Final').first().json.consulta) }}";
	g('Enviar avance').parameters.responseBody = '={{ $json.avance }}';
	// La primera pregunta de una sesión recién creada no tiene estado: no se lee (mediana de 0,1 s y hasta 4 s cuando la tabla está ocupada).
	nodos.push(nodo('¿Sesión nueva?', 'if', 2.2, [260, 60], cond('={{ $json.nueva }}')), nodo('¿Al día?', 'if', 2.2, [340, 60], cond("={{ $runIndex >= 6 || Math.max(0, ...$('Leer estado').all().map((x) => Number((String(x.json.estado || '').match(/\"turnos\":(\\d+)/) || [])[1] || 0))) >= $('Pre').first().json.turno }}")), nodo('Esperar', 'wait', 1.1, [360, 0], { amount: 0.25, unit: 'seconds' }, { webhookId: crypto.randomUUID() }),
		nodo('¿Documentos?', 'if', 2.2, [720, 200], cond('={{ $json.doc }}')), nodo('¿Avance?', 'if', 2.2, [1100, 60], cond('={{ !!$json.avance }}')), nodo('¿Registrar?', 'if', 2.2, [2700, 520], cond("={{ !!$('Final').first().json.registro }}")), nodo('¿Anotar?', 'if', 2.2, [2700, 640], cond("={{ !!$('Final').first().json.consulta }}")));
	const doc = (solo) => `const ESFUERZO_DOC = ${JSON.stringify(R.doc)}, SOLO_LECTOR = ${solo}, LECTOR = ${JSON.stringify(k('lector.txt').trimEnd())};\n` + k('componer_dos.js');
	if (R.lecturas === 2) g('Componer').parameters.jsCode = doc(false);
	const I = g('Intérprete'); I.parameters.jsonBody = I.parameters.jsonBody.replace('"reasoning_effort":"low"}', `"reasoning_effort":${JSON.stringify(R.esfuerzo)}${R.tier ? ',"service_tier":' + JSON.stringify(R.tier) : ''}}, $json.esfuerzo ? { reasoning_effort: $json.esfuerzo } : {}`); if (!I.parameters.jsonBody.includes('$json.esfuerzo')) throw new Error('el cuerpo del intérprete cambió');
	// Una llamada colgada del proveedor (17,6 s en 1 de unas 900) no deja a nadie esperando: se corta a los 7 s y se repite enseguida, hasta tres intentos.
	I.parameters.options.timeout = 7000; Object.assign(I, { retryOnFail: true, maxTries: 3, waitBetweenTries: 1 });
	const dos = clona(I); Object.assign(dos, { id: crypto.randomUUID(), name: 'Intérprete 2', position: [960, 480] });
	// Se saltó la lectura de documentos y hacía falta: se leen ahora y solo se llama al lector.
	nodos.push(nodo('¿Faltan documentos?', 'if', 2.2, [880, 300], cond("={{ !$('Estado').first().json.doc && /\"tipo\"\\s*:\\s*\"institucional\"|\"(consultar|afirmaciones|falta)\"\\s*:\\s*\\[\\s*[^\\]\\s]/.test(String((($json.choices || [])[0] || { message: {} }).message.content || '')) }}")),
		http('Buscar conocimiento 2', [900, 480], '/cira-conocimiento/buscar', PREGUNTA, 2500), nodo('Componer 2', 'code', 2, [930, 480], { jsCode: doc(true) }), nodo('¿Leer?', 'if', 2.2, [945, 480], cond('={{ !$json.saltar }}')), dos);
	for (const n of nodos) if (!/code$/.test(n.type)) n.parameters = JSON.parse(JSON.stringify(n.parameters).replaceAll("$('Final').first().json", "($('Compilar').first().json.fin || $('Final').first().json)"));
	const FIN = a('Limpiar estados', '¿Refrescar?', '¿Registrar?', '¿Anotar?');
	Object.assign(C, { 'Webhook vivo': { main: [a('Pre')] }, Pre: { main: [a('¿Sesión nueva?')] }, '¿Sesión nueva?': { main: [a('¿Reglas en memoria?'), a('Leer estado')] }, 'Leer estado': { main: [a('¿Al día?')] }, '¿Al día?': { main: [a('¿Reglas en memoria?'), a('Esperar')] }, Esperar: { main: [a('Leer estado')] },
		'¿Inmediata?': { main: [a('Compilar'), a('¿Documentos?')] }, '¿Documentos?': { main: [a('Buscar conocimiento'), a('Intérprete')] }, Intérprete: { main: [a('¿Faltan documentos?')] }, '¿Faltan documentos?': { main: [a('Buscar conocimiento 2'), a('Compilar')] },
		'Buscar conocimiento 2': { main: [a('Componer 2')] }, 'Componer 2': { main: [a('¿Leer?')] }, '¿Leer?': { main: [a('Intérprete 2'), a('Compilar')] }, 'Intérprete 2': { main: [a('Compilar')] },
		Compilar: { main: [a('¿Avance?', '¿Buscar?')] }, '¿Avance?': { main: [a('Enviar avance')] }, '¿Buscar?': { main: [a('Call MCP'), a('¿Vivo?')] }, 'Call MCP': { main: [a('Final')] }, Final: { main: [a('¿Vivo?')] }, Respond: { main: [a('Guardar estado')] }, 'Responder en vivo': { main: [a('Guardar estado')] }, 'Guardar estado': { main: [FIN] },
		'¿Registrar?': { main: [a('Log Search')] }, '¿Anotar?': { main: [a('Registrar consulta')] } });
	Object.assign(g('¿Faltan documentos?'), { executeOnce: true });
}
const wf = { name: D.nombre, nodes: nodos, connections: C, settings: { executionOrder: 'v1' } }, texto = JSON.stringify(wf);
// Comprobaciones de armado: nada compartido, nada de pruebas y todo conectado.
const compartidos = [ref.id, N('Webhook').parameters.path, N('Leer estado').parameters.dataTableId.value, new URL(N('Call MCP').parameters.url).host, N("Call 'CIRA_log'").parameters.workflowId.value, ...(D.credencialBuscador ? [] : [N('Call MCP').credentials.httpBearerAuth.id])];
for (const s of compartidos) if (texto.includes(s) && !(opc.destinos && s === D.credencialBuscador?.id)) throw new Error('queda un destino compartido en el candidato');
if (/_t42_fallo|_sin_atajo|const REVISION = true/.test(texto)) throw new Error('queda un interruptor de prueba');
const nombres = new Set(nodos.map((n) => n.name)); if (nombres.size !== nodos.length) throw new Error('nodos repetidos');
for (const [o, c] of Object.entries(C)) for (const d of [o, ...c.main.flat().map((x) => x.node)]) if (!nombres.has(d)) throw new Error('conexión a un nodo que no existe: ' + d);
for (const n of nodos) if (n.parameters.jsCode) try { new Function('$', '$input', '$json', '$getWorkflowStaticData', '$workflow', '$execution', `return (async()=>{${n.parameters.jsCode}\n})`); } catch (e) { throw new Error(`${n.name}: ${e.message}`); }
fs.writeFileSync(salida, JSON.stringify(wf, null, 1));
console.log(`${D.nombre}: ${nodos.length} nodos · ${Object.entries(js).filter(([n]) => !fuera.has(n)).map(([n, c]) => `${n} ${h(c)}`).join(' · ')}`);
