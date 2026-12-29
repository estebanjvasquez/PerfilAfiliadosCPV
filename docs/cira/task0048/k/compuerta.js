// TASK-0048 · variantes rápidas · «compuerta»: ¿hay que leer documentos antes de interpretar? Solo se salta esa lectura cuando el mensaje pide empresas sin
// ningún indicio documental. Si se equivoca, el intérprete pide «consultar» y se leen después: nunca se pierde la pregunta, solo tarda más.
const NECESITA_DOC = (() => {
	if (atajo) return false;
	const m = ' ' + ws.join(' ') + ' ', n = ws.length, documental = st && st.documental;
	const TEMA = / (afili\w*|asoci(arme|arnos|arse|acion)|miembros?|membresia|inscri\w*|requisit\w*|recaud\w*|cuotas?|cost(o|os|aria|ar)|cuestan?|cobran?|preci\w*|tarifa\w*|arancel\w*|pag(o|os|ar|a)|descuent\w*|benefici\w*|ventajas?|camara|capitulos?|represent(acion|antes?)|delegacion\w*|junta|direct(iva|ivo|ivos|or|ora|ores)|president\w*|vicepresident\w*|tesorer\w*|secretari\w*|autoridades|estatutos?|eventos?|foros?|ferias?|cursos?|diplomad\w*|seminari\w*|congres\w*|jornadas?|charlas?|encuentros?|capacitacion|formacion|programa\w*|calendario|agenda|cronograma|notici\w*|boletin\w*|revista|comunicad\w*|publicacion\w*|informes?|guias?|manual\w*|document\w*|ley|leyes|reglament\w*|normativa\w*|decret\w*|gaceta|permis\w*|licencias?|impuest\w*|regalias?|inver(s|t)\w*|inviert\w*|socios? local\w*|horarios?|fechas?|plazos?|vence\w*|historia|fundad\w*|fundacion|mision|vision|sede de la camara|correo de la|telefono de la|cira|ayuda\w*|reclamo\w*|queja\w*|convenios?|alianzas?|becas?|premios?|patrocin\w*|stands?|entradas?) /;
	const EN = / (join|joining|member\w*|fees?|dues|costs?|prices?|much|register|registration|requirements?|benefits?|chamber|chapters?|board|president|events?|forum|fairs?|courses?|training|news|guides?|laws?|permits?|licens\w*|taxes|invest\w*|schedule|dates?|deadlines?|when|why|mean\w*|definition) /;
	const PREGUNTA = / (que (es|son|significa\w*|hace|hacen|debo|necesito|tengo|pasa|incluye\w*|beneficio|diferencia)|como|cuando|cuanto|cuanta|cuantos|cuantas|por que|para que sirve\w*|diferencia\w*|significa\w*|definicion|concepto|explica\w*|cuentame|hablame|informacion|puedo|podria|pueden|debe\w*|what (is|are|does|do)|how|can i|could i|do i|tell me|explain) /;
	if (TEMA.test(m) || EN.test(m)) return true;
	// Una pregunta por empresas («¿qué empresas hacen…?», «¿quién vende…?») no es documental por ir entre signos.
	const porEmpresas = / (empresas?|companias?|proveedor\w*|contratistas?|fabricantes?|operadoras?|suplidor\w*|quien|quienes|companies|company|suppliers?|contractors?|who) /.test(m);
	if (PREGUNTA.test(m) && !(porEmpresas && !/ (que (es|son|significa\w*)|diferencia\w*|definicion|concepto|explica\w*|how much) /.test(m))) return true;
	// Tras una respuesta documental, un mensaje corto o con pregunta puede seguir hablando de lo mismo.
	if (documental && (/[?¿]/.test(pre.chatInput) || n <= 6) && !porEmpresas) return true;
	return n > 28;
})();
