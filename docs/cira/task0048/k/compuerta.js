// TASK-0048 · variantes rápidas · «compuerta»: ¿hay que leer documentos antes de interpretar? Solo se salta esa lectura cuando el mensaje pide empresas sin
// ningún indicio documental. Si se equivoca, el intérprete pide «consultar» y se leen después: nunca se pierde la pregunta, solo tarda más.
const NECESITA_DOC = (() => {
	if (atajo) return false;
	// «Mi empresa» es quien pregunta, no lo que busca.
	const m = (' ' + ws.join(' ') + ' ').replace(/ (mi|nuestra|tu|su|una|la|my|our) (empresa|compania|firma|company) /g, ' ').replace(/ (somos|we are|we re) ((?!who |que )\w+ ){0,3}(empresa|compania|firma|company) /g, ' '), n = ws.length, documental = st && st.documental;
	const TEMA = / (afili\w*|asoci(arme|arnos|arse|acion)|miembros?|membresia|inscri\w*|requisit\w*|recaud\w*|cuotas?|cost(o|os|aria|ar)|cuestan?|cobran?|preci\w*|tarifa\w*|arancel\w*|pag(o|os|ar|a)|descuent\w*|benefici\w*|ventajas?|camara|capitulos?|represent(acion|antes?)|delegacion\w*|junta|direct(iva|ivo|ivos|or|ora|ores)|president\w*|vicepresident\w*|tesorer\w*|secretari\w*|autoridades|estatutos?|eventos?|foros?|ferias?|cursos?|diplomad\w*|seminari\w*|congres\w*|jornadas?|charlas?|encuentros?|capacitacion|formacion|programa\w*|calendario|agenda|cronograma|notici\w*|boletin\w*|revista|comunicad\w*|publicacion\w*|publicaron|avisos?|anunci\w*|informes?|guias?|manual\w*|document\w*|ley|leyes|reglament\w*|normativa\w*|decret\w*|gaceta|permis\w*|licencias?|impuest\w*|regalias?|inver(s|t)\w*|inviert\w*|capital|fondos?|reunion(es)?|cita|socios? local\w*|horarios?|fechas?|plazos?|vence\w*|historia|fundad\w*|fundacion|mision|vision|sede de la camara|la oficina|su oficina|dirige\w*|correo de la|telefono de la|cira|ayuda\w*|reclamo\w*|queja\w*|convenios?|alianzas?|becas?|premios?|patrocin\w*|stands?|entradas?|whatsapp|gratis|gratuit\w*|audit\w*|verdad) /;
	// Una pregunta por empresas («¿qué empresas hacen…?», «¿quién vende…?») no es documental por ir entre signos.
	const porEmpresas = / (empresas?|companias?|proveedor\w*|contratistas?|fabricantes?|operadoras?|suplidor\w*|quien|quienes|companies|company|suppliers?|contractors?|who) /.test(m);
	const EN = / (join|joining|member\w*|fees?|dues|costs?|prices?|much|register|registration|requirements?|benefits?|chamber|chapters?|board|president|events?|forum|fairs?|courses?|training|news|guides?|laws?|permits?|licens\w*|taxes|invest\w*|funds?|capital|partners?|opportunit\w*|schedule|dates?|deadlines?|when|why|mean\w*|definition) /;
	const PREGUNTA = / (que (es|son|significa\w*|hace|hacen|debo|necesito|tengo|pasa|incluye\w*|beneficio|diferencia)|como|cuando|cuanto|cuanta|cuantos|cuantas|por que|para que sirve\w*|diferencia\w*|lo mismo|iguales|significa\w*|definicion|concepto|explica\w*|cuentame|hablame|informacion|puedo|podria|pueden|debe\w*|what (is|are|does|do)|how|can i|could i|do i|tell me|explain) /;
	// Quien abre la conversación diciendo que quiere invertir, sin preguntar nada más que por dónde empezar, recibe la bienvenida: no hay dato que buscar y leer solo la retrasa.
	const EMPEZAR = /¿?\s*(where (should|do|can|could) (we|i) (start|begin)|(y |entonces,? )?por d[oó]nde (se )?(empe|empi|comen|comien|arran)\w*( [a-záéíóú]+){0,2})\s*\?/i;
	const INVERTIR = / (inver(s|t)\w*|inviert\w*|capital|fondos?|socios? local\w*|invest\w*|funds?|opportunit\w*|represent(acion|antes?)|partners?)(?= )/g;
	if (!(st && (st.busqueda || st.orientacion || st.pendiente || documental || (st.tarjetas || []).length)) && !/[?¿]/.test(String(pre.chatInput).replace(EMPEZAR, ' ')) && !porEmpresas && !PREGUNTA.test(m) && n <= 28 && INVERTIR.test(m)) { const r = m.replace(INVERTIR, ' '); if (!TEMA.test(r) && !EN.test(r)) return false; }
	if (TEMA.test(m) || EN.test(m)) return true;
	// Palabras que también salen al buscar empresas: solo cuentan si no se piden empresas.
	if (!porEmpresas && / (categorias?|oficinas?|horas?|abren?|abierto|atienden?|direccion|ubicad\w*|queda|quedan|estadistic\w*|cifras?|produccion nacional) /.test(m)) return true;
	// «¿Quién inventó…?», «¿tienen estacionamiento?»: una pregunta que no pide nada que venda, repare o haga una empresa se contesta con documentos o no se contesta.
	if (/ quien(es)? (invent|descubr|cre[oa]|fund|escrib|gan|es|fue|era)\w* /.test(m)) return true;
	const oficio = / (vend\w*|compr\w*|alquil\w*|rent\w*|repar\w*|fabric\w*|suministr\w*|provee\w*|ofrec\w*|instal\w*|manten\w*|mantien\w*|consig\w*|consegu\w*|encontr\w*|encuentr\w*|necesit\w*|busc\w*|servicios?|sell\w*|buy|find|repair\w*|supply|provide\w*|need) /;
	if (/[?¿]/.test(pre.chatInput) && !porEmpresas && !oficio.test(m) && !(st && (st.busqueda || (st.tarjetas || []).length))) return true;
	if (PREGUNTA.test(m) && !(porEmpresas && !/ (que (es|son|significa\w*)|diferencia\w*|definicion|concepto|explica\w*|how much) /.test(m))) return true;
	// Tras una respuesta documental, un mensaje corto o con pregunta puede seguir hablando de lo mismo.
	if (documental && (/[?¿]/.test(pre.chatInput) || n <= 6) && !porEmpresas) return true;
	return n > 28;
})();
// El intérprete va sin razonar salvo en lo que se le escapa así: dos peticiones en una, referencias a lo ya mostrado, exclusiones y mensajes largos.
const CUIDADO = (() => {
	const m = ' ' + ws.join(' ') + ' ', pideEmpresas = / (empresas?|companias?|proveedor\w*|contratistas?|fabricantes?|suplidor\w*|quien|quienes|companies|company|suppliers?|contractors?|who) /.test(m.replace(/ (mi|nuestra|tu|su|una|la|my|our) (empresa|compania|firma|company) /g, ' '));
	return ws.length > 22 || NECESITA_DOC && pideEmpresas || / (no|ni|sin|excepto|salvo|menos|not|without|except) /.test(m) || !!(st && (st.tarjetas || []).length && ws.length <= 14 && / (cual|cuales|esas?|esos?|estas?|estos?|ellas|ellos|la que|las que|primer\w*|segund\w*|tercer\w*|ultim\w*|compar\w*|which|them|those) /.test(m));
})();
