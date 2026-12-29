// TASK-0048 · «Avance»: solo en la entrada progresiva. Dice qué se va a consultar y entrega lo documental ya validado, antes del buscador.
if (!$('Pre').first().json.vivo) return [];
const c = $('Compilar').first().json, d = c.documental, b = c.busqueda || {};
const criterios = c.accion === 'buscar' ? ['Busco en el directorio: ' + (c.humanSummary || 'empresas'), ...(b.requisitos || []).filter((r) => r.campo !== 'otro').map((r) => r.dicho)].join(' · ') : c.accion === 'comparar' ? 'Comparo las empresas que te mostré' : null;
const documental = d && d.afirmaciones.length ? bloqueDocumental(d) : null;
if (!criterios && !documental) return [];
return [{ json: { evento: { evento: 'avance', criterios, documental } } }];
