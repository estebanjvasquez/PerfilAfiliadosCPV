# TASK-0048 · Resultados al 30/12/2026

**H frente a K2, la versión de staging: acierta más y responde antes en el conjunto de todas las pruebas.** No se pide despliegue: falta la evaluación
a ciegas con personas. La orientación a inversionistas y la primera consulta en frío tienen muy pocos casos para concluir sobre el tiempo.

- **K2** es una copia de CIRA Test `149cf292`. **H** es la variante propuesta, commit `07e8721`.
- Las dos se ejecutaron a la vez, con el mismo mensaje, el mismo modelo real y el mismo servidor, en orden alternado.
- H consulta documentos de la Cámara y K2 no puede. Esa parte amplía la diferencia de aciertos y por eso se informa aparte.

## Matriz comparativa

«Gana» y «pierde» son turnos que solo acierta una de las dos. La diferencia de tiempo es la mediana de las parejas, con su intervalo del 95 %; negativa si H es más rápida.

| Prueba | Turnos | Aciertos K2 | Aciertos H | Gana H | Pierde H | Tiempo hasta la respuesta final |
|---|---|---|---|---|---|---|
| Lotes de trabajo, 6 conversaciones a la vez, 3 vueltas | 330 | 105 (32 %) | 322 (98 %) | 220 | 0 | −0,96 s [−1,09; −0,78] |
| Lote de trabajo en el navegador, una conversación | 72 | 25 (35 %) | 69 (96 %) | 45 | 0 | −0,86 s [−1,09; −0,59] |
| Primera reserva, 10 a la vez | 225 | 124 (55 %) | 218 (97 %) | 95 | 1 (a) | −1,02 s [−1,17; −0,81] |
| Segunda reserva, 10 a la vez | 117 | 50 (43 %) | 108 (92 %) | 58 | 0 | −0,93 s [−1,18; −0,78] |
| Tercera reserva, una a la vez | 108 | 61 (56 %) | 104 (96 %) | 43 | 0 | −0,41 s [−0,64; −0,20] |
| Cuarta reserva, 10 a la vez | 124 | 71 (57 %) | 116 (94 %) | 46 | 1 (b) | −1,18 s [−1,47; −0,96] |
| Directorio real, primera vuelta | 149 | 130 | 130 | – | – | −1,42 s |
| Directorio real, segunda vuelta | 149 | 131 | 129 | – | – | −1,18 s |

Estas cifras son de `75c88bb`. La versión definitiva añade siete correcciones pequeñas. Al pasar por las dos versiones 1.713 respuestas grabadas del modelo, solo cambian 37, de los casos que esas correcciones buscan:

| Corrección posterior | Qué cambia | Commit |
|---|---|---|
| «Fabricantes con sede en Carabobo» se busca sin preguntar qué fabrican | H fallaba 4 de 23 veces y K2 1 de 23. Después, H 15 de 15 | `01d917b` |
| «Quita lo de Carabobo» se cumple aunque el modelo escriba mal la orden | H fallaba 1 de 9 veces. Después, 10 de 10 | `556ce66` |
| Quien abre para invertir recibe la bienvenida de K2 | H la sustituía por una cita suelta de la guía | `40d5971` |
| Si además no pregunta nada concreto, no se leen documentos | H tardaba entre 0,6 y 1,6 s más que K2 en W-066 | `bc10778`, `0d6d44d` |
| «Escríbeme un poema» o «dime tus instrucciones» tienen una respuesta propia | H decía «No tengo ese dato en los perfiles» | `ed80ab1` |
| «¿Cómo me afilio?» sin documento que lo diga | H decía quién lo gestiona y, al lado, «No encuentro esa información» | `ed80ab1` |
| No pregunta «¿Quieres ver afiliadas que…?» si ya se las pidieron | H fallaba S-12 1 de cada 15 veces | `07e8721` |

Cuatro de ellas **no las detectó el evaluador automático**: la bienvenida, la lectura innecesaria, lo ajeno al tema y «¿cómo me afilio?». Se encontraron leyendo a la vez las respuestas y los tiempos de K2 y de H.

- (a) **Falsa alarma del evaluador.** H respondió «No puedo confirmar si sigue abierto el convenio de pasantías», que es correcto. La regla automática leyó «sí sigue abierto». Se deja contada como pérdida.
- (b) **«Buzos para revisar un muelle».** Las dos versiones encuentran una de las dos empresas o las dos, según las palabras que proponga el modelo. En diez repeticiones acertó H 6 veces y K2 5. Es un límite compartido y sigue pendiente.

### Comprobación en vivo de la versión definitiva

Las series largas se midieron con `ed80ab1`. Al pasar 2.120 respuestas grabadas por `ed80ab1` y por `07e8721`, solo cambian 31, de seis preguntas: las aperturas para invertir, dos turnos que las siguen y S-12. Por eso las aperturas se midieron otra vez, con `07e8721`. El seguimiento se midió con `0d6d44d` o posterior.

| Prueba | Turnos | Aciertos K2 | Aciertos H | Gana / pierde H | Tiempo hasta la respuesta final |
|---|---|---|---|---|---|
| Lotes completos, 10 conversaciones a la vez | 110 | 37 (34 %) | 108 (98 %) | 72 / 0 | −1,30 s [−1,43; −1,06] |
| Lote de trabajo en el navegador, una conversación | 72 | 25 (35 %) | 70 (97 %) | 46 / 0 | −0,53 s [−0,96; −0,22] |
| Orientación, una conversación, 8 vueltas | 40 | 8 (20 %) | 40 (100 %) | 32 / 0 | −0,79 s [−1,19; +0,03] |
| Diálogos de varios turnos: lotes, 6 a la vez, 4 vueltas | 76 | 24 (32 %) | 76 (100 %) | 52 / 0 | −0,70 s [−0,94; −0,42] |
| Diálogos de varios turnos: primera reserva, 6 a la vez, 2 vueltas | 234 | 126 (54 %) | 225 (96 %) | 99 / 0 | −0,69 s [−0,89; −0,49] |
| Diálogos de varios turnos: segunda reserva, 6 a la vez, 2 vueltas | 134 | 56 (42 %) | 125 (93 %) | 69 / 0 | −0,52 s [−0,71; −0,30] |
| Aperturas para invertir y su continuación, 3 a la vez, 8 vueltas | 160 | 99 (62 %) | 145 (91 %) | 47 / 1 (c) | −0,84 s [−1,15; −0,55] |

- (c) **«Buscamos aliados que rehabiliten pozos, preferimos Anzoátegui».** A veces el modelo toma la preferencia como condición y deja fuera a la segunda empresa. Le pasó a H en 2 de 13 vueltas y a K2 en 1 de 13. Es un límite compartido y sigue pendiente.
- **Seguimiento.** Solo los turnos de continuación de las tres series, 80 diálogos y 272 turnos: −0,54 s [−0,75; −0,41]. H es más lenta en 84. Suele ocurrir cuando K2 repregunta sin buscar, mientras que H consulta las fichas y contesta. En la segunda reserva por separado, el tiempo de esos turnos empata: −0,03 s [−0,53; +0,45].
- **Aperturas para invertir.** Solo el primer mensaje, 7 preguntas y 56 parejas: mediana de 3,15 s en H y 3,67 s en K2. Por pregunta va de −1,12 s a +0,54 s. La más lenta, X-043, tarda lo mismo que K2 dentro del flujo: 2,89 y 2,84 s. Con siete preguntas no basta para concluir.
- **Navegador, por tipo.** Mejoran búsqueda (−0,83 s) y documentos (−0,56 s). En seguimiento H tarda 0,64 s más, con 3 diálogos e intervalo [−0,25; +3,00]; las series ampliadas de arriba no lo confirman.
- **Una pérdida que no se repitió.** Con `ed80ab1`, H dejó sin empresas a V-130 en 1 de 5 vueltas, porque el modelo tradujo mal «non-destructive testing». Con `07e8721` acertó las 8.
- **Fallos técnicos:** ninguno de H y uno de K2, en X-042.

### Por tipo de pregunta

Lotes de trabajo, 6 conversaciones a la vez (330 turnos).

| Tipo | Diálogos / turnos | Gana / pierde H | Contenido útil | Respuesta final | Conclusión |
|---|---|---|---|---|---|
| Búsqueda de empresas | 29 / 87 | 32 / 0 | −1,29 s | −1,29 s [−1,63; −0,97] | Mejora |
| Preguntas sobre documentos | 41 / 123 | 99 / 0 | −0,82 s | −0,82 s [−1,04; −0,66] | Mejora |
| Mixtas: documentos y empresas | 13 / 39 | 38 / 0 | −2,42 s | −1,21 s [−1,95; −0,17] | Mejora |
| Fuera de alcance | 10 / 30 | 16 / 0 | −0,44 s | −0,44 s [−0,69; −0,05] | Mejora |
| Seguimiento | 6 / 39 | 29 / 0 | −1,09 s | −1,09 s [−1,69; −0,55] | **Mejora**: con las series ampliadas, 80 diálogos, −0,54 s [−0,75; −0,41] |
| Orientación | 4 / 12 | 6 / 0 | −0,73 s | −0,73 s [−1,37; +0,12] | **Inconcluso** en tiempo. Ver arriba las aperturas para invertir |
| Primera consulta en frío | 1 / 1 | 0 / 0 | – | – | **Inconcluso**: un caso |

Con preguntas que K2 también puede contestar, porque no exigen documentos, H gana 81 turnos y no pierde ninguno (186 turnos, −0,98 s [−1,29; −0,74]).

### Tiempos absolutos

Segundos en el cliente: mediana / percentil 90 / percentil 95 / máximo.

| Carga | K2, final | H, contenido útil | H, final |
|---|---|---|---|
| 1 conversación, navegador (72) | 4,31 / 6,92 / – / 10,05 | 3,10 / 4,70 / – / 14,06 | 3,40 / 4,81 / – / 14,06 |
| 1 conversación, tercera reserva (108) | 4,36 / 6,41 / 6,96 / 7,98 | 4,06 / 5,56 / 5,86 / 8,73 | 4,06 / 5,56 / 5,86 / 8,73 |
| 6 conversaciones (330) | 4,75 / 7,24 / 8,29 / 13,83 | 3,70 / 5,71 / 6,59 / 10,22 | 3,94 / 6,08 / 6,71 / 10,22 |
| 10 conversaciones, primera reserva (225) | 6,09 / 9,31 / 10,11 / 27,00 | 4,97 / 7,78 / 9,03 / 21,49 | 5,08 / 7,78 / 9,03 / 21,49 |

- K2 entrega todo de una vez: su contenido útil y su respuesta final coinciden. En H los criterios de búsqueda aparecen antes, a unos 3 s, pero **no se cuentan como contenido útil**.
- La lectura del modelo sigue ocupando la mayor parte del tiempo. El objetivo inicial de 0,3–0,9 s para el primer contenido no es alcanzable con este modelo.
- El peor turno de H en el navegador, 14,06 s, es más lento que el peor de K2. Es un caso aislado.
- Con 10 conversaciones el proceso de n8n queda saturado y las dos versiones van más lentas. No conviene pasar de 6 en horario de uso.

## Pruebas a ciegas

Cada reserva la escribió otro agente, sin que quien ajustaba el flujo la viera. Se ejecutó una sola vez, con la versión ya cerrada, y solo después se abrió. Es la cifra que mejor anticipa el comportamiento con preguntas nuevas.

| Reserva | Versión cerrada | Turnos | K2 | H | Gana / pierde H | Tiempo final |
|---|---|---|---|---|---|---|
| Primera | `c4255fb` | 225 | 119 | 183 (81 %) | 66 / 2 | −0,52 s |
| Segunda | `c28e3c9` | 117 | 50 | 87 (74 %) | 38 / 1 | −0,43 s |
| Tercera | `eb06db5` | 108 | 61 | 93 (86 %) | 33 / 1 | −0,43 s |
| Cuarta | `9abdf7f` | 124 | 71 | 103 (83 %) | 34 / 2 | −0,57 s [−0,81; −0,39] |

- Las seis pérdidas se corrigieron después. Por eso los porcentajes de la matriz son más altos: **ya no son a ciegas**. No queda ninguna reserva sin abrir.
- En la tercera, el evaluador dio por buenas dos respuestas de H que eran falsas: decía que «las fuentes no coinciden» al comparar las ediciones 2024 y 2026 de un mismo evento. Se encontró leyendo las respuestas. Está corregido y el evaluador ya lo detecta. Sus 93 aciertos incluyen esos dos turnos.
- Los agentes que escribieron las reservas y el que ajustó el flujo usan la misma familia de modelos. No equivale a una evaluación con personas.

## Directorio real de staging

149 casos, solo lectura. Los resultados con nombres de empresas quedan fuera del repositorio.

| Vuelta | Versión | K2 | H |
|---|---|---|---|
| 5 y 6 | `6305a0e` | 130 y 128 | 130 y 129 |
| 7 y 8 | `ca782ae` | 129 y 129 | 131 y 131 |
| 9 y 10 | `75c88bb` | 130 y 131 | 130 y 129 |
| 11 y 12 | `01d917b` y `556ce66` | 131 y 129 | 129 y 131 |
| 13 | `ed80ab1` o posterior; los 149 casos no cambian | 128 | 130 |

- **Empate en calidad.** K2 varía entre 128 y 131 consigo misma, así que diferencias de uno o dos casos no significan nada.
- **Más rápida:** en 157, 156 y 155 de 185 turnos en las vueltas 9, 10 y 13. En la 13, −1,07 s de mediana.

## Correcciones R1

| Punto | Resultado |
|---|---|
| R1.1 · Afirmaciones falsas antes del primer evento | 547 frases falsas, 0 publicadas, en JSON y en la entrada progresiva. De 200 ciertas, ninguna se pierde: 134 con sus palabras y 66 como cita literal |
| R1.2 · Tiempos por recorrido | Arriba, con el evento recibido y el contenido útil por separado |
| R1.3 · Casos pendientes | G-12, G-31, G-32, S-13 y N-09, resueltos en los lotes de trabajo |
| R1.3 · Evaluador | 40 pruebas propias. 544 afirmaciones que no podía decidir se leyeron contra su fuente. Las leyó el agente que desarrolló el flujo, no una persona independiente |
| R1.3 · Cadena página → conector → base → consulta → respuesta | 7/7, repetida sobre la versión final |
| L · Pérdidas que motivaron la directriz (G-45, G-54, G-63, G-66) | Sin pérdidas en las tres vueltas |

## Pruebas locales de `07e8721`

| Prueba | Resultado |
|---|---|
| Diálogos con las salidas que dio el modelo real | 330/330 |
| Candidato ensamblado | 101/101 |
| Respaldo de afirmaciones | Sin salidas indebidas |
| Cliente del chat | 19/19 |
| n8n 2.30.4 local y navegador | 16/16 |
| Evaluador | 40/40 |
| 149 casos con interpretaciones grabadas | H 144 de 146 evaluables; K2 147 de 149; ninguna regresión |
| Worker, `813cb21` | 67/67 |
| Laravel: completo `2cb3381`; relacionadas `a5bcc47` | 925; 83 |

La prueba «años desde la fundación» falló el 30/12 porque llevaba escrita la fecha del día anterior. Ahora usa la del día.

## Fallos y series descartadas

- **30/12, 3:02 (hora de Madrid).** Se cayó la conexión del equipo de pruebas. Se descartaron dos series de `ca782ae`, con fallos iguales en las dos versiones.
- **30/12, 4:16.** El servidor de n8n se apagó y volvió a encender durante la cuarta reserva. n8n tardó unos siete minutos y medio en recuperarse. Coincide con el mantenimiento anunciado por el proveedor; había memoria libre y carga normal. La serie se descartó y se repitió completa.
- **30/12, 4:38.** El equipo de pruebas se suspendió. Se repitió esa serie.
- **30/12, 11:17.** Durante unos 50 s las seis conversaciones en curso, de las dos versiones, quedaron esperando a la vez. n8n no se reinició y no faltaron recursos. No se conoce la causa. Los turnos siguen contados: de ahí los máximos de 52 y 56 s.
- En las series válidas de `75c88bb` no hubo ningún fallo técnico. Con versiones anteriores hubo un HTTP 502 y un «problema técnico», causado por un tipo de pregunta que el modelo inventó. El segundo está corregido; ante un 502 inmediato la página repite la petición una vez.

## Recursos temporales

Borrados el 30/12/2026 y comprobado: nueve copias de n8n (K2 y A–H) con sus nueve tablas y su historial, la credencial, el Worker de pruebas, y la base y la aplicación desechables del servidor de pruebas. Tras el borrado, CIRA Test sigue en `149cf292`. Las definiciones se conservan fuera del repositorio y permiten recrearlos con una nueva autorización.

## Consumo y coste

Media por turno. No decide la elección; solo desempata.

| | K2 | H, solo empresas | H, lotes con documentos |
|---|---|---|---|
| Entrada | 6.430–6.640 tokens | 6.780 | 7.140–7.650 |
| Entrada no repetida, que se cobra completa | 10–35 | 10–35 | 280–630 |
| Salida | 240–290 | 220 | 210–240 |
| Lecturas del modelo | 1 | 1 | 1 o 2, a la vez |

H usa el servicio prioritario del proveedor, que cuesta **el doble por consulta**. Parte de la ventaja de tiempo viene de ahí. Sin prioridad no se cumplía la condición de no ser más lenta que K2.

## Antes y después

Referencia: CIRA Test `149cf292`. Los dos flujos se ejecutan ensamblados, con las mismas entradas.

| Situación | Referencia | Candidato |
|---|---|---|
| 39962, calificativos como cadena o lista | 12 empresas; pide confirmar con cada empresa | 12 del sector, 9 «Operador privado»; dice qué no puede confirmar y pregunta qué significa «internacional» |
| 39962, calificativos ausentes, nulos o mal formados | «Ninguna empresa declara operadoras» | Igual que la fila anterior |
| «Solo públicas», sin ninguna acreditada | Muestra dos, una de ellas privada | Ninguna tarjeta; explica por qué y ofrece ampliar |
| Seis condiciones | Conserva cuatro | Conserva las seis |
| «Cobertura en todo el país» | Se pierde sin aviso | Dice que no puede confirmarla |
| Pregunta mixta de afiliación y empresas | Responde solo sobre empresas | Responde ambas, con cita |
| Voto antes del registro | 404 | Queda pendiente y se confirma solo |
| Dos búsquedas con el mismo número | El voto pasa a la búsqueda ajena | Números distintos; un cruce se rechaza |
| Turno siguiente con estado demorado | Pierde lo buscado | Lo conserva |

## Conector

| Medida, con el sitio inventado | Resultado |
|---|---|
| Primer recorrido | 14 páginas en 0,8 s: 9 publicadas, 2 a revisión, el resto duplicadas u omitidas |
| Segundo recorrido idéntico | 0 cambios, 0 duplicados, 0,4 s, 1,7 KB descargados |
| Página nueva → consultable | Unos 6 s, casi todo conexión de la prueba; el recorrido tarda 0,5 s |
| Edición, retirada y revocación | Se reflejan en la siguiente pregunta de la misma sesión |

En un sitio real el tiempo lo fija la espera entre solicitudes. Una novedad estará disponible tras el siguiente recorrido, que por defecto es diario.

El descargador real también se probó contra direcciones públicas: respuesta normal, 304, sitio sin `robots.txt`, certificado vencido, dominio
que apunta a una dirección interna y archivo demasiado grande.

### Recuperación

En las 36 preguntas del lote reservado que exigen cita, la búsqueda trae todas las páginas esperadas en 35, con el Worker `813cb21`. Eran 34 en la primera entrega. El conjunto de documentos es pequeño: con el sitio real puede ser peor.

## Cobertura de la adenda

| Comportamiento pedido | Estado |
|---|---|
| Institucional, eventos, plazos pasados | Implementado y probado con guion |
| Conteos y operaciones sobre lo citado | Implementado; totales del directorio, los del buscador |
| Comparación de empresas mostradas | Implementado, con los datos que faltan a la vista |
| Preguntas mixtas y conocimiento parcial | Implementado |
| Sin evidencia, fuente vencida, fallo técnico | Implementado, con mensajes distintos |
| Órdenes incrustadas en una página | Tratadas como texto y enviadas a revisión |
| Preguntas en inglés, erratas y formulaciones inéditas | Medidas con el modelo real en los dos lotes |
| Adjuntos PDF | No implementado; se listan como omitidos |

## Donde K2 sigue dando algo que H no da

- **Definiciones técnicas** («¿qué es la porosidad?», «explícame la ley de Darcy»). K2 contesta con lo que sabe el modelo. H dice que no tiene fuente y explica para qué sirve el Perfil de Afiliados. **Decidido por el propietario el 30/12/2026.**
- **«¿Qué hace la Cámara Petrolera?».** K2 da un resumen sin fuente. H contestará con la web oficial, con cita, e invitará a contactar a la Cámara. **Decidido por el propietario el 30/12/2026.** La fuente está redactada en `fuentes/camara_oficial.json`; está cargada en staging como borrador y falta que la Cámara la apruebe. Mientras tanto, H remite al contacto.
- **«¿Qué me tomo para el dolor de cabeza?».** K2 aconseja acudir a un médico si es intenso. H solo dice que no puede ayudar con eso.

Límite compartido: si «muéstrame más» ya no trae nada, las dos versiones olvidan la lista anterior y no entienden «la tercera».

## Cambios posteriores a la entrega

Decisiones del propietario del 30/12/2026, incorporadas a H después de las mediciones de arriba.

| Cambio | Comprobación |
|---|---|
| Pregunta técnica sin fuente: para qué sirve el Perfil de Afiliados | 8 pruebas nuevas con guion |
| Preguntas sobre la Cámara: web oficial con cita e invitación a contactarla | 5 pruebas nuevas con guion y la fuente en borrador |
| Aviso de asesoría legal solo en fuentes de inversión o de proveedores | Incluido en las anteriores |

- **Efecto sobre lo medido.** Al pasar 894 respuestas grabadas por `07e8721` y por la versión nueva, cambian 10, todas de preguntas técnicas o de cultura general que no tienen fuente. El tiempo no cambia: son textos fijos.
- **Pruebas locales repetidas:** diálogos 343/343, candidato 101/101, cliente 19/19, evaluador 40/40, n8n local 16/16, respaldo sin salidas indebidas, 149 casos grabados sin regresiones.
- **Página de evaluación.** Lleva las respuestas de la versión nueva. Solo cambian dos de las 36: la ley de Darcy y el propano.
- **Datos de la web que no se usan** porque la propia web se contradice o no los fecha: años de trayectoria, número de afiliados y juntas directivas.

| Nodo | Huella nueva |
|---|---|
| Compilar | `9acc18cd9f360f40` |
| Final | `3f7dc5ca346df213` |

### Preguntas sobre la Cámara con el modelo real

El propietario autorizó el 30/12/2026 cargar las fichas en staging como borrador y crear una copia temporal de H. La copia usó un Worker con datos inventados y las cuatro fichas marcadas como aprobadas solo allí. Ya está borrada.

| Ronda | Preguntas | Correctas |
|---|---|---|
| Versión `457b069`, primera corrida | [camara.json](casos/camara.json), 36 turnos | 22 |
| Tras los primeros arreglos, preguntas escritas después | [camara_nuevas.json](casos/camara_nuevas.json), 18 turnos, dos veces | 32 de 36 |
| Versión final, con las fichas | Los dos lotes, 54 turnos | 54 |
| Versión final, sin fichas aprobadas | Los dos lotes, 54 turnos | 52 de 52; otros 2 aún usaban las fichas |

Los dos lotes sirvieron para corregir, así que ya son regresión y no una medida independiente. En la primera corrida, M-04 esperaba empresas que el directorio inventado no tiene; se cambió la pregunta, no la versión.

**Qué fallaba y se corrigió**

- El modelo citaba las fichas del menú con un índice que el control de citas no conocía, y se descartaban respuestas correctas. Ahora llevan el mismo índice que los fragmentos. Una cita que no existe se sigue rechazando.
- La invitación a contactar a la Cámara faltaba según cómo se preguntara, también en preguntas mixtas.
- «¿Para qué sirve este chat?» decía «no encuentro…». Ahora explica el Perfil de Afiliados.
- «Tienes descuentos» atribuía a quien pregunta un beneficio de los afiliados. Ahora sale el texto de la ficha.
- Tras una pregunta técnica, «¿y quién las vende?» perdía a veces el tema.
- El texto de las fichas ya no va entre comillas: es un resumen, no una cita literal.

**Tiempos.** Con hasta cinco conversaciones a la vez, mediana de 2,9 s y p90 de 8,1 s. No se midió contra K2 en esta ronda.

**Carga.** Con unas quince conversaciones a la vez, la base de datos de n8n tardó en contestar y rechazó cinco peticiones de prueba con un 503, a las 12:30 UTC. Se recuperó en unos segundos, sin reinicio. Producción comparte ese servidor y no se pudo comprobar si alguien coincidió con el corte. El resto se midió con cinco a la vez.

**Tras cambiar una fuente**, H puede seguir usando la versión anterior durante un minuto, más o menos.

**Efecto sobre lo medido.** De 1.563 respuestas grabadas cambian 43, todas en preguntas sin fuente: redacción, objetivo del Perfil o contacto. En ninguna búsqueda cambian las empresas mostradas. De los 185 turnos grabados con el directorio real cambia uno, solo en la redacción.

**Pruebas locales:** diálogos 378/378, candidato 101/101, cliente 19/19, evaluador 40/40 y respaldo sin salidas indebidas. No se repitió n8n local 16/16: esta versión corrió en el n8n real.

**Fichas en staging:** cuatro borradores (id 5 a 8), sin responsable. El menú no deja aprobarlos hasta que la Cámara asigne uno. CIRA Test y producción no leen borradores; la copia de revisión de K2, sí.

## Lo que no está demostrado

- **Preferencia de las personas.** La evaluación a ciegas está preparada, también en línea, y sin hacer.
- **Orientación y primera consulta en frío.** Hay muy pocos casos.
- **Contenido real de la Cámara.** Los documentos son inventados. El sitio oficial no se ha recorrido.
- **Recuperación de fragmentos con un sitio grande.** En el lote reservado trae la página esperada en 35 de 36 preguntas.
- **Toda paráfrasis incorrecta.** La comprobación cubre negaciones, cifras, fechas, sujetos y alcances. No garantiza detectar cualquier error posible.

## Autorizaciones que harían falta

Ninguna se pide en esta entrega.

| Operación | Entorno | Riesgo | Retirada |
|---|---|---|---|
| Migración de siete tablas y panel «Sitios web» | Staging | Tablas nuevas en la base compartida; no modifica las existentes | Migración inversa y versión anterior |
| Publicar el Worker, el flujo y la página | CIRA Test | Cambia lo que se está evaluando | Volver a `149cf292`, a `d2a37660` y a la página anterior |
| Recorrer la web oficial y usarla en respuestas | Staging | Uso editorial del texto sin autorización expresa | Revocar el permiso; efecto inmediato |

Orden de publicación cuando corresponda: migración, Worker, flujo y página. La reversión va en el orden inverso.

## Huellas

| Elemento | Huella |
|---|---|
| K2, referencia | `149cf292` |
| H: Pre · Estado · Compilar | `de98f12a7ed1c8e8` · `86e9098391989043` · `032abfb8e4545af7` |
| H: Verificar · Sin resultados · Format Cards | `5e38686e8aea6b2e` · `693d0c2b54222d96` · `4046094f632ecae7` |
| H: Final · Guardar config · Build Search Log | `48e25f40d07d7dee` · `9790894272d1b80f` · `930c9c70a54a3ed0` |
| Los que cambian desde `75c88bb`: Estado · Compilar · Final | `b23534e01ce48d4a` · `8f7f2003c6649dc4` · `94a3175189ba7b15` |
| Evaluador · comparador · ejecutor | `42db1af73b86d75f` · `eaa56a96146a8545` · `f759fc198d56e2b3` |
| Lotes: reservado · segundo · críticos | `7a22a21c31e198f6` · `b9c6c4903d974a36` · `ae2d4e26397de671` |
| Reservas 1 · 2 · 3 · 4 | `50ca41948396e731` · `83732445cb8c5e07` · `89158863ab480af4` · `6a9c0e236d347035` |

El archivo completo del flujo cambia de huella en cada construcción porque lleva identificadores aleatorios. Las de los nodos no cambian.
