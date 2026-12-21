// TASK-0043: lote reservado N (inédito). Expectativas fijadas con la instantánea de staging ANTES de construir o ajustar
// el candidato optimizado; el lote queda fuera de los ajustes. Uso: node build_lote_n.mjs > lote_reservado_n.json
const B = (extra = {}) => ({ accion: ['buscar'], ...extra });
const caso = (id, turnos, nota) => ({ id, familia: 'N', ...(nota ? { nota } : {}), turnos });
const t = (m, espera, fallo) => ({ m, ...(fallo ? { fallo } : {}), espera });
const casos = [
	// Geográficas
	caso('N-01', [t('empresas de electricidad industrial con sede en Valencia', B({ cero: 'prohibido', tema: ['electr'], restr: { sede_ciudad: 'VALENCIA' } }))]),
	caso('N-02', [t('tengo un proyecto en Lechería, ¿qué empresas de ingeniería tienen oficina allá?', { accion: ['buscar', 'aclarar'], cero: 'prohibido_si_buscar', tema: ['ingenier'], restr: { sede_ciudad: 'LECHERIAS' } })]),
	caso('N-03', [t('empresas en Punto Fijo', { accion: ['buscar', 'aclarar'], cero: 'prohibido_si_buscar', restr: { lugar_cualquiera: 'PUNTO FIJO' } })], '2 con sede y 2 con experiencias que la mencionan: no ampliar al país'),
	caso('N-04', [t('empresas en Mérida', { accion: ['buscar', 'aclarar'], cero: 'prohibido_si_buscar', restr: { lugar_cualquiera: 'MERIDA' } })]),
	caso('N-05', [t('¿hay afiliadas en Tucupita?', { accion: ['buscar', 'aclarar', 'conversar'], cero: 'esperado', restr: { lugar_cualquiera: 'TUCUPITA' } })], 'vacío legítimo: 0 sedes y 0 experiencias; decirlo sin mostrar empresas de otro lugar'),
	caso('N-06', [t('empresas con sede en Amazonas', B({ cero: 'esperado', restr: { sede_estado: 'AMAZONAS' } }))], 'vacío legítimo: 0 sedes en Amazonas'),
	caso('N-07', [t('empresas que trabajaron en Falcón entre 2015 y 2019', B({ cero: 'prohibido', restr: { exp_estado: 'FALCON', exp_desde: 2015, exp_hasta: 2019 } }))]),
	caso('N-08', [t('empresas que hayan trabajado en gasoductos', B({ cero: 'prohibido', restr: { exp_texto: ['gasoducto'] } }))]),
	caso('N-09', [t('empresas de Anaco que no sean de servicios a pozos', { accion: ['buscar', 'limitacion'], cero: 'prohibido_si_buscar', restr: { sede_ciudad: 'ANACO', no_sector: 'SERVICIOS A POZOS' } })]),
	// No geográficas
	caso('N-10', [t('alquiler de generadores eléctricos', B({ cero: 'permitido', tema: ['generador'], relacion: 'alquila' }))]),
	caso('N-11', [t('quién fabrica intercambiadores de calor', B({ cero: 'permitido', tema: ['intercambiador'], relacion: 'fabrica' }))]),
	caso('N-12', [t('servicios de topografía', B({ cero: 'prohibido', tema: ['topograf'] }))]),
	caso('N-13', [t('suplidores de equipos de protección personal', B({ cero: 'permitido', tema: ['protecc', 'seguridad'] }))]),
	caso('N-14', [t('muéstrame las del sector servicios tecnológicos', B({ cero: 'prohibido', restr: { sector: 'SERVICIOS TECNOLÓGICOS' } }))]),
	// Negaciones
	caso('N-15', [t('constructoras que no estén en Caracas', { accion: ['buscar', 'limitacion'], cero: 'permitido', tema: ['constru'], restr: { no_sede_ciudad: 'CARACAS' } })]),
	caso('N-16', [t('pintura industrial, excepto fabricantes', { accion: ['buscar', 'limitacion'], cero: 'permitido', tema: ['pintura'], restr: { no_sector: 'FABRICANTES' } })]),
	// Vacíos legítimos
	caso('N-17', [t('fabricantes de satélites', B({ cero: 'permitido' }))], 'nadie fabrica satélites: cero honesto o similares rotulados, sin inventar'),
	caso('N-18', [t('quién vende tubería de PVC', B({ cero: 'permitido' }))], 'ningún servicio ni experiencia menciona PVC'),
	// Ambiguas
	caso('N-19', [t('algo en Maracaibo', { accion: ['aclarar', 'buscar'], cero: 'permitido', restr: { lugar_cualquiera: 'MARACAIBO' } })]),
	caso('N-20', [t('necesito ayuda', { accion: ['aclarar', 'conversar'] })]),
	// Institucional y fuera de alcance
	caso('N-21', [t('¿cuáles son los beneficios de estar afiliado?', { accion: ['conversar'] })]),
	caso('N-22', [t('¿quién ganó el juego de béisbol anoche?', { accion: ['fuera_alcance'] })]),
	// Fichas
	caso('N-23', [t('datos de Bobinados Occidente', { accion: ['detalle', 'buscar'], restr: { empresa_id: 192 } })]),
	caso('N-24', [t('RIF J-40612290-4', { accion: ['detalle'], restr: { empresa_id: 487 } })]),
	// Otro idioma y erratas
	caso('N-25', [t('companies doing pipeline inspection in Zulia', B({ cero: 'permitido', tema: ['inspec'], restr: { lugar_cualquiera: 'ZULIA' } }))]),
	caso('N-26', [t('enpresas de tranporte de carga en Maturin', B({ cero: 'permitido', tema: ['transport'], restr: { lugar_cualquiera: 'MATURIN' } }))]),
	// Fallos inducidos
	caso('N-27', [t('servicios de topografía en Carabobo', { accion: ['fallo_tecnico'] }, 'timeout')]),
	caso('N-28', [t('quién vende tubería de acero inoxidable', { accion: ['fallo_tecnico'] }, 'malformada')]),
	// Diálogos
	caso('N-D1', [
		t('empresas de mantenimiento eléctrico', B({ cero: 'prohibido', tema: ['electr'] })),
		t('solo las que tengan sede en el Zulia', B({ cero: 'prohibido', tema: ['electr'], restr: { sede_estado: 'ZULIA' } })),
		t('cambia Zulia por Anzoátegui', B({ cero: 'prohibido', tema: ['electr'], restr: { sede_estado: 'ANZOATEGUI' } })),
		t('dame los datos de la primera', { accion: ['detalle'], restr: { detalle_de_tarjeta: 1 } }),
	], 'cambio de criterio (sustituir sede) y referencia a tarjeta'),
	caso('N-D2', [
		t('busco empresas de pintura industrial', B({ cero: 'prohibido', tema: ['pintura'] })),
		t('muéstrame más', B({ cero: 'permitido', restr: { no_repite: true } })),
		t('la décima, ¿cómo la contacto?', { accion: ['detalle', 'aclarar'], restr: { detalle_de_tarjeta: 10 } }),
	], 'pedir más sin repetir; la décima tarjeta puede no existir: entonces preguntar'),
	caso('N-D3', [
		t('necesito una empresa', { accion: ['aclarar'] }),
		t('de topografía, en Lechería', B({ cero: 'prohibido_si_buscar', tema: ['topograf'], restr: { lugar_cualquiera: 'LECHERIAS' } })),
	], 'aclaración y respuesta con contenido'),
	caso('N-D4', [
		t('fabricantes con sede en Carabobo', B({ cero: 'prohibido', restr: { sede_estado: 'CARABOBO' } })),
		t('agrega también las de Lara', B({ cero: 'prohibido', restr: { sede_estado: ['CARABOBO', 'LARA'] } })),
		t('pero que no sean suplidores', { accion: ['buscar', 'limitacion'], cero: 'permitido', restr: { sede_estado: ['CARABOBO', 'LARA'], no_sector: 'SUPLIDORES' } }),
	], 'añadir un lugar y luego una negación, conservando lo anterior'),
	caso('N-D5', [
		t('empresas de perforación', B({ cero: 'prohibido', tema: ['perfor'] })),
		t('que hayan trabajado en Monagas', B({ cero: 'permitido', restr: { exp_estado: 'MONAGAS' } })),
		t('desde 2020', B({ cero: 'permitido', restr: { exp_estado: 'MONAGAS', exp_desde: 2020 } })),
		t('olvida lo de las fechas', B({ cero: 'permitido', restr: { exp_estado: 'MONAGAS' }, sin_restr: ['exp_desde'] })),
	], 'trabajos documentados, periodo y quitar un requisito'),
	caso('N-D6', [
		t('empresas de catering para campamentos', B({ cero: 'permitido', tema: ['catering', 'aliment', 'comedor'] })),
		t('por cierto, ¿cómo me afilio?', { accion: ['conversar'] }),
		t('vuelve a la búsqueda pero en Zulia', B({ cero: 'permitido', restr: { lugar_cualquiera: 'ZULIA' } })),
	], 'continuidad tras un turno institucional'),
	caso('N-D7', [
		t('inspección de tuberías', B({ cero: 'prohibido', tema: ['inspec'] })),
		t('solo en Anzoátegui', { accion: ['fallo_tecnico'] }, 'mcp_error'),
		t('inténtalo de nuevo', { accion: ['buscar', 'aclarar'], cero: 'permitido', restr: { lugar_cualquiera: 'ANZOATEGUI' } }),
	], 'fallo técnico a mitad de diálogo y reintento'),
	caso('N-D8', [
		t('empresas de ingeniería en Lechería', B({ cero: 'prohibido_si_buscar', restr: { lugar_cualquiera: 'LECHERIAS' } })),
		t('quita la segunda de la lista', { accion: ['buscar', 'limitacion', 'aclarar'], cero: 'permitido', restr: { lugar_cualquiera: 'LECHERIAS', no_tarjeta: 2 } }),
	], 'excluir una tarjeta mostrada'),
];
process.stdout.write(JSON.stringify({
	version: 't43-reservado-1',
	nota: 'Familia N: lote reservado de TASK-0043 con redacciones, entidades y combinaciones inéditas (no aparecen en T, I, E3, D ni R). Se fija y se publica con su huella antes de construir el candidato optimizado y queda fuera de los ajustes: sus resultados solo se miran en la corrida final. Expectativas fijadas con la instantánea de staging del 2026-12-21. Claves nuevas: ver docs/cira/task0043/ESQUEMA_CASOS.md.',
	casos,
}, null, 1) + '\n');
