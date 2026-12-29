# TASK-0046: CIRA orienta antes de mostrar empresas, responde más rápido y usa fuentes administrables

Fecha: 2026-12-28. Autoriza: Esteban, en el chat. Alcance: copias aisladas de staging. CIRA de producción, CIRA Test y las
copias congeladas (B, C, O3) no cambiaron: se comprobó en cada publicación.

## Resultado

- **Quien solo dice que quiere invertir recibe orientación y una pregunta, sin empresas.** Tarda 0,6–1,1 s; antes, 6,3–7,1 s.
- **Las empresas aparecen cuando hay una necesidad concreta** («un socio local para mantenimiento de pozos en Zulia»).
- **Las fuentes se administran en un menú** (CIRA → Fuentes de conocimiento). **Instalado en staging** el 2026-12-28, con autorización de Esteban en el chat.
- **La calidad se mantiene.** Regresión 98,7 % (147 de 149), igual que antes y con los mismos dos fallos.
- **Las búsquedas nuevas siguen en 5,5–6 s, y a veces llegan a 11 s.** Esa espera es del modelo; ver «Tiempos».

| Pieza | Identificador |
|---|---|
| Candidato (K2) | n8n `Ihf6jX1Dt8mIzYN4` @ `6a0eec40`; la página de prueba ya lo usa |
| Referencia (K) | n8n `8mYPuHjmUcrx0DYV` @ `44abe520`, sin cambios; se arma con el commit `1ef2b31` |
| Buscador aislado | Worker `perfilafiliados-mcp-t42-prueba` @ `36d9c0d7` (antes `5913d081`), rama `feat/t46-fuentes` `5865f07` |
| Menú | Staging `c3d23a6` → `ccdb3f1`, migración en el lote 70. Rama `feat/t46-fuentes-cira` |

## Antes y después

«Somos una empresa internacional interesada en invertir en el mercado petrolero venezolano»:

| | K | K2 |
|---|---|---|
| Contenido | Viñetas legales y 15 empresas | Bienvenida, marco general, cinco formas de entrar y una pregunta con tres botones |
| Llamadas | Modelo y tres búsquedas | Ninguna |
| Tiempo | 6,3–7,1 s | 0,6–1,1 s |

Continuación comprobada en K2: «Buscar un socio local» → pregunta actividad y zona → «un socio local para mantenimiento de
pozos en Zulia» → empresas con sede o trabajos en Zulia → «Solo con proyectos allí desde 2023» → 2 empresas → «¿y qué permisos
se necesitan?» → contesta lo que dice la fuente, reconoce que no tiene los permisos específicos y no repite la presentación.

## Matriz de lo pedido

| Propuesta | Estado |
|---|---|
| Orientar y preguntar antes de mostrar empresas | Hecho |
| Rol, objetivo, acción y dato pendiente por separado; el rol se conserva tras una búsqueda | Hecho |
| Orientación sin búsqueda que conserva fuentes, pregunta y memoria | Hecho |
| Proveedor que busca compradores; fabricante que necesita transporte; afiliación; teléfono | Hecho |
| Una sola llamada al modelo por mensaje, o ninguna | Hecho |
| Fuentes con enlace, fecha, vigencia, responsable y estado; borradores y vencidas fuera del texto público | Hecho. La copia de prueba muestra los borradores, marcados, para poder revisarlos |
| Cambios de configuración sin espera para el usuario | Hecho: se lee después de responder |
| Un grupo que falla no se presenta como «no hay empresas» | Hecho |
| Un mensaje antiguo que termina tarde no borra uno más nuevo | Hecho |
| Modelo más rápido para lo simple | Evaluado y descartado |
| Restricción geográfica de las operadoras | Se declara el límite: aparecen con su sede, sin filtrar por lugar |
| Mostrar solo texto validado en vivo | Parcial: la respuesta final se valida; una cifra ajena podría verse un instante mientras se escribe |
| Fuente por afirmación | Parcial: cada punto pertenece a una fuente con varios enlaces |

## Cómo funciona

```mermaid
flowchart LR
  U[Mensaje] --> M[Memoria de la sesión<br/>y configuración guardada]
  M --> Q{¿Petición<br/>inequívoca?}
  Q -- sí --> C[Compilar]
  Q -- no --> I[Intérprete<br/>gpt-6-luna] --> C
  F[(Fuentes de conocimiento<br/>aprobadas y vigentes)] --> M
  C --> N{¿Necesidad<br/>concreta?}
  N -- no --> R[Orientación, fuentes<br/>y una pregunta]
  N -- sí --> D[Directorio de afiliados] --> V[Verificar] --> T[Empresas con su motivo]
  R --> G[Responder]
  T --> G
  G --> S[Guardar memoria<br/>y refrescar configuración]
```

**Sin modelo** se contesta solo cuando todas las palabras del mensaje encajan en una petición inequívoca: saludo, inversión sin
detalle, afiliación, teléfono de la Cámara, abrir una empresa mostrada, «la segunda», «ver más» y «¿y en Zulia?». De 2.396
consultas reales, 11 habrían usado la regla de saludo, afiliación o teléfono, todas correctas.

**Datos legales.** Una línea con una cifra que no está en las fuentes se elimina. Una afirmación legal que no cita ninguna
fuente se sustituye por «no lo tengo confirmado».

## Menú de fuentes

El administrador agrega una fuente con título, destinatario, puntos, enlaces, fecha de consulta, vencimiento y responsable.
Puede aprobarla, apagarla, quitarla y restaurarla, y cada cambio queda en un historial con autor.

- CIRA usa solo las aprobadas, encendidas y no vencidas. Medido en staging: CIRA usó una fuente nueva a los 20 s y dejó de usarla 66 s después de apagarla.
  Tras un rato sin conversaciones, la primera respuesta puede usar todavía la lista anterior.
- **CIRA dice lo que está escrito en la fuente; no abre el enlace.**
- Cambiar el contenido de una fuente aprobada la devuelve a borrador.
- Usa el permiso que ya existe para el configurador (`configure_cira_search`).
- Se instala con las tres fuentes actuales (ley, reglamento y sanciones) como borrador.

Pruebas en el entorno desechable: suite completa en verde (872 pruebas, 9.356 comprobaciones) y recorrido completo en navegador, escritorio y
teléfono. En staging: tablas con seguridad por filas y sin acceso de los roles públicos, 407 empresas antes y después, sin
errores nuevos en el registro, y recorrido menú → buscador → CIRA con una fuente de prueba ya borrada. Un aviso de JavaScript, «table is not defined», aparece también en otras listas del panel.

## Tiempos

K y K2 intercalados, un mensaje a la vez, en segundos. Son 2 a 4 mediciones por caso: indican el orden de magnitud, no un p95.

| Mensaje | K | K2 | Meta |
|---|---|---|---|
| Quiere invertir, sin detalle | 6,3–7,1 | **0,6–1,1** | 1–3 |
| Afiliación | 2,4–2,5 | **0,4–0,5** | 1–3 |
| Abrir una empresa | 3,0–3,3 | **1,0–1,4** | – |
| Pregunta legal concreta | 5,8–6,4 | 3,8–6,1 | 1–3 |
| Proveedor que busca compradores | 5,5 | 5,7–6,0 | 2–5 |
| Búsqueda de empresas nueva | 5,5–7,1 | 5,6–6,1 | 2–5 |

- Seis sesiones a la vez, dos mensajes cada una: 12 de 12 con su contexto. «La primera», «ver más» y «¿y en Monagas?»
  tardaron 1,4–3,1 s.
- Con siete conversaciones en paralelo (185 turnos), p50 / p95: K 6,5 / 11,6 s; K2 6,7 / 10,7 s.
- Primeros mensajes tras republicar: hasta 7 s aunque no usen el modelo.

**Por qué las búsquedas no bajan.** El modelo tarda entre 4 y 6 s en empezar a escribir, y ese tiempo no cambia con:

| Prueba | Primer texto (mediana) |
|---|---|
| Prompt completo, o recortado a 6.000 caracteres | 7,5 / 7,2 s |
| `gpt-6-luna`, normal o con prioridad de pago | 6,2 / 5,9 s |
| `gpt-5.4-mini` con prioridad, sin razonar / razonando poco | 1,4 / 3,3 s |

`gpt-5.4-mini` se descartó: razonando poco pierde requisitos obligatorios en 3 casos (regresión 96,6 %) y solo baja 0,8 s la
mediana total; sin razonar, olvida lo que el usuario ya dijo y menciona permisos que no están en las fuentes.

## Calidad

| | K | K2 |
|---|---|---|
| Regresión (149 casos) | 147 | 147 (siguen N-08 e I-G7-04) |
| Desarrollo: cobertura / precisión / cinco primeras | 73,8 / 68,7 / 69,4 % | 71,3 / 71,0 / 74,3 % |
| Reservado: cobertura / precisión / cinco primeras | 68,0 / 73,3 / 83,5 % | 72,2 / 79,2 / 88,5 % |
| Falsos vacíos (reservado) | 0 | 0 |

Regresión en `8a3d748f`; lotes en `6a0eec40` (solo cambió de dónde se leen las fuentes). Una pasada cada una; hay variación entre pasadas. La misma búsqueda («mantenimiento de pozos en Zulia») dio 15 y luego 4
empresas en «Lo ofrecen», porque el modelo no propone siempre los mismos términos.

Fallos provocados, todos con respuesta correcta: sin fuentes, fuentes vencidas, modo público, directorio caído, corte a mitad
de la respuesta y dos mensajes solapados de la misma sesión.

## Corrección posterior: TASK-0047, categorías que no repiten el nombre de la superior (2026-12-28)

Esteban avisó de que una suplidora con válvulas en su taxonomía no salía al buscar válvulas de cabezal o para pozos. Salía,
pero sexta o novena y solo en la pestaña «Con experiencia relacionada», que está oculta al abrir la respuesta. Sus categorías
son «Compuerta, Globo, Retención», «Macho» o «Bola»: la palabra «válvulas» solo está en la categoría superior, y el buscador
comparaba únicamente el nombre propio de cada categoría.

- **Cambio:** con la opción `ramas`, una categoría también coincide por el nombre de sus superiores. No cuentan las
  superiores de nombre compuesto («Tuberías, Accesorios y Bridas»). Solo K2 envía la opción; sin ella la búsqueda no cambia.
- **Efecto en el buscador:** 113 búsquedas comparadas con y sin la opción: 102 iguales, 11 suman empresas, ninguna pierde.
- **Efecto en K2:** en las cuatro preguntas de válvulas la empresa pasó al puesto 2 o 3, dentro de «Lo ofrecen».
- **Falso vacío R-15, corregido:** «trabajado costa afuera después de 2020» salía vacío cuando el modelo añadía un tema (2 de 8). Si
  el filtro de experiencia ya contiene todo el tema, su evidencia basta. Después: 10 de 10 correctas.
- **Regresión:** base 147 de 149; con `ramas`, 146; con `ramas` y R-15 corregido, 145. Repiten N-08 e I-G7-04. Los otros dos fallos
  (I-G7-03 y E3-A09) son la misma pregunta, «venta de zapatos»: el modelo la toma a veces por un proveedor y orienta en vez de
  buscar (4 de 16 repeticiones). La interpretación no cambió en esta corrección. Queda sin corregir.
- **Límite visto:** «mantenimiento costa afuera» pierde el requisito «costa afuera» y muestra trabajos de mantenimiento en general.
- **Empresas de prueba en staging:** borradas cinco, con autorización de Esteban (407 → 402 empresas; 9 categorías, 17 vínculos de
  usuario y 4 documentos de búsqueda). Respaldo: `/root/backups/t47-qa-20261228T160251Z`.
- **Por revisar:** «Expansores» está dentro de «Compresores» en la taxonomía, así que esas empresas salen ahora, al final, al
  buscar compresores.
- **Versiones:** buscador aislado `ba7444b0` (código `fd9bb46`), K2 `d932d499`. Para volver atrás: `36d9c0d7` y `6a0eec40`.

## Corrección posterior: TASK-0047, K2 dice qué prueba cada empresa y excluye ciudades (2026-12-28)

Encargo de Esteban en el chat, a partir de la evaluación de Lorenzo (TASK-0043): «haz esos dos cambios en la versión K2 y
corrige K2». Solo en las copias aisladas; CIRA Test, el buscador vivo y producción no cambian.

**1. Lo que se pidió, comprobado empresa por empresa.** El intérprete devuelve ahora `exacto`: las palabras que prueban lo pedido
(«PVC», no «tubería»). Un paso determinista (`k/verificar_exacto.js`) las busca en el nombre, los servicios, las categorías y las
experiencias de cada empresa y la clasifica: declara lo pedido y la acción (vender, alquilar, fabricar, reparar); declara lo
pedido sin indicar la acción; declara algo más general; o declara «alquiler» sin decir de qué. La cabecera, el nombre de la
pestaña y los separadores lo dicen, y lo que no prueba nada de eso no se muestra.

| Pregunta | Antes | Ahora |
|---|---|---|
| venta de tubería de PVC | 31 «lo ofrecen» | «Ninguna empresa declara tubería de PVC»; de 10 a 15 declaran tubería en general |
| alquiler de generadores eléctricos | 34 «lo ofrecen» | Ninguna declara el alquiler; 5 o 6 tienen generadores en su catálogo |
| alquiler de grúas | 1, o unas 31 según el intento | Ninguna declara grúas; 2 en trabajos realizados y 2 con alquiler en general |
| equipos de protección personal | 3 ajenas al tema | 2 suplidoras del ramo y 4 en trabajos realizados |
| fabricantes de válvulas | 5 sin distinguir | 5: primero las 2 registradas como fabricantes |
| catering | 16, casi todas de fuentes de alimentación eléctrica | 1 de catering y 3 en trabajos realizados |
| venta de zapatos | 1 falsa («Proyecto Zapato Mata R», nombre de un campo) | Ninguna |

Causa de los «alquileres» falsos: el área de sostenibilidad «Funcionalidad en vez de propiedad» contiene la palabra
«arrendamiento», y unas 27 empresas la marcan. Ya no cuenta como prueba de que alquilan.

**2. Excluir una ciudad.** «Constructoras fuera de Caracas» y «y también quita las de Maracaibo» se aplican en el buscador
(`excluir_sede_ciudades`); antes CIRA respondía que no podía.

**3. También corregido.** «Venta de zapatos» y «alquiler de…» ya no se toman por un proveedor que se ofrece; «costa afuera» se trata
como lugar y ya no se pierde. «Que no sean de servicios a pozos» excluye siempre ese sector. Una norma escrita por el usuario
(«ISO 9001») que acompaña a una actividad no se pierde: CIRA avisa que no la comprobó.

**4. Sector principal.** El filtro por sector miraba solo los servicios marcados y omitía a las empresas que tienen el sector como
principal o secundario. Al menos 31 empresas de construcción quedaban fuera. Corregido en el buscador aislado: construcción en
Maracaibo pasa de 13 a 23; operadoras, de 9 a 12. El buscador vivo conserva el defecto.

**Regresión final** (K2 `dc33f3e4`, buscador aislado `27616cd5`): 147 de 149 (98,7 %), sin falsos vacíos ni errores. Fallan N-08
(ya fallaba; en una corrida anterior las 10 empresas sí mencionaban gasoductos) y N-14, un falso fallo: dos empresas tienen el sector
pedido como secundario y los datos del evaluador no lo incluyen. Entre corridas también falla a veces I-G7-04: busca y no encuentra
nada, en lugar de decir que está fuera de alcance. La comparación con la versión anterior, empresa por empresa, se hizo por muestreo
de las listas que se acortaron.

**Latencia.** Sin carga, 10 preguntas: mediana 5,7 s, máximo 10,3 s; la orientación, 0,5 s. Con 7 conversaciones a la vez, mediana
7,9 s y p95 12,7 s; en corridas anteriores del mismo día la mediana con carga fue de 6,2 a 7,5 s.

**Retirada.** K2 a `95453513` (antes de este encargo) o `6a0eec40` (antes de TASK-0047); buscador aislado a `95bc88ba` o
`36d9c0d7`. Código del buscador: `feat/t46-fuentes` @ `41dc75f`.

**Límites.** CIRA solo sabe lo que dice el perfil: «ninguna empresa declara PVC» no significa que ninguna lo venda. Las palabras de
`exacto` las propone el modelo y pueden variar entre intentos; si omite un sinónimo, una empresa puede pasar a «más general».

## K2 en CIRA Test (staging), 2026-12-29

Autorizado por Esteban en el chat: «si, reemplaza CIRA Test en staging por K2». Producción no cambia.

| | Antes | Ahora |
|---|---|---|
| Flujo `zbVLoCdR09IA9yQK` | `ff553344` | `12d0223d` |
| Buscador | `perfilafiliados-mcp` | `perfilafiliados-mcp-t42-prueba` @ `27616cd5` |

Se arma con `task0047/build_promo.mjs` a partir de K2 y del flujo anterior:

- **Se conserva** la dirección del chat, el origen permitido, el registro de búsquedas (votos y «Evaluar esta búsqueda») y CIRA_log.
- **Se quita** la entrada de la página de pruebas, los interruptores de prueba y la traza interna de la respuesta.
- **Solo fuentes aprobadas.** Las tres siguen en borrador, así que CIRA orienta al inversionista sin datos legales y remite a la Cámara.
- **Conversaciones** en una tabla propia (`cira_test_estado`); lo que tiene más de un día se borra.

**Comprobado:** copia temporal con 10 conversaciones (borrada después); en CIRA Test, 4 conversaciones y la página real en un navegador, con botones,
votos visibles y ficha, sin errores; registros guardados. No se envió ningún voto de prueba.

**Tiempos**, seis preguntas de una en una, antes → ahora: saludo 7,2 → 1,2 s; inversionista 3,8 → 1,1 s; cuatro búsquedas nuevas,
promedio 6,6 → 8,1 s. El registro añade unos 0,8 s; el resto de la diferencia es el modelo, con una muestra pequeña.

**Atención.** El buscador `-t42-prueba` ya no es solo de pruebas: CIRA Test depende de él y no debe usarse para experimentos. La vista previa
del configurador del panel sigue usando el buscador anterior y puede dar listas distintas.

**Volver atrás:** `publish_promo.mjs revertir <respaldo> <promo>`. Respaldo fuera del repo: `~/.cpv/t47/promo/cira_test_ff553344.json`.

## CIRA Test más rápida, operadoras y acceso a evaluar, 2026-12-29

Encargo de Esteban en el chat: acelerar las búsquedas nuevas, revisar el error 403 al evaluar y que CIRA entienda que «operadora» y
«OPERADOR PRIVADO» son lo mismo.

**Velocidad.** El nodo de modelo de n8n descarta el ajuste de razonamiento sin avisar, así que el intérprete gastaba entre 460 y 650 tokens
por respuesta y solo unos 120 eran útiles. Ahora llama al modelo directamente (`task0047/interprete_directo.mjs`) y el registro de la búsqueda se
guarda después de responder, con un número que asigna el propio flujo.

| Variante (149 casos) | Aciertos | Falsos vacíos | Mediana, 5 búsquedas de una en una |
|---|---|---|---|
| K2 anterior | 147 | 0 | 8,8 s |
| **Razonamiento bajo (elegida)** | 145–146 | 0 | 5,2 s |
| Sin razonamiento | 143 | 1 | 3,7 s |

Sin razonamiento es más rápida, pero dio un falso vacío y cambió más las listas. Con cuatro búsquedas en CIRA Test, el promedio pasó de 8,1 a
4,5 s (de 4,1 a 4,9 s); con varias conversaciones a la vez hubo respuestas de hasta 10 s. En dos corridas hubo N-14 (criterio del evaluador) y N-08 (gasoductos) siempre,
y N-09, R-16 e I-G7-04 solo a veces. El último ajuste (ignorar «50 empresas» como exigencia) se comprobó con casos dirigidos, sin repetir los 149.

**Transmisión progresiva.** La página de CIRA Test ya recibía la respuesta en un solo bloque y sigue igual. La llamada directa no admite
transmisión: quien trabaje en TASK-0048 debe tenerlo en cuenta. La copia K2 conserva su entrada con transmisión.

**Operadoras.** «Operadoras» reconoce OPERADOR PRIVADO y OPERADOR PÚBLICO. Lo que el directorio no registra («internacionales», «que estén
operando actualmente») se avisa. Además:

- El intérprete a veces escribe un texto donde va una lista y esa exigencia se perdía sin aviso (caso 39962). Ya no: 5 de 5 en la frase original.
- «Operadoras públicas» ya no presenta como públicas a las que declaran OPERADOR PRIVADO.
- **Pendiente (TASK-0048):** ante «operadoras públicas», CIRA muestra el sector sin decir que ninguna declara ser pública.
- Un mensaje que es solo un nombre propio («International Offshore») se trata como empresa.

**Evaluar resultados.** El 403 no era un fallo técnico: solo evaluaba quien tuviera invitación a la campaña abierta, y la cuenta del administrador no la
tenía. En la rama `feat/t47-evaluacion-administradores` (`4ded44a`, sin migraciones, 874 pruebas correctas) un administrador entra solo
en la campaña abierta más reciente. **Instalado en staging** el 2026-12-29 con autorización de Esteban en el chat: `ccdb3f1` → `4ded44a`.
Comprobado en vivo, en solo lectura: los cuatro usuarios del panel pueden evaluar, los 367 usuarios sin panel ni invitación no, y los conteos no
cambiaron. **Volver atrás:** imagen `pre-t47-ccdb3f1` y rama de staging a `ccdb3f1`; respaldo `/root/backups/t47-eval-20261229T094214Z`.

**Versiones.** CIRA Test `zbVLoCdR09IA9yQK`: `12d0223d` → `149cf292`. Buscador `-t42-prueba`: `27616cd5` → `d2a37660` (acepta el número del
flujo). **Volver atrás:** `publish_promo.mjs revertir` con el respaldo `cira_test_12d0223d.json`; el buscador nuevo sirve a las dos versiones.

## Pendiente de la Cámara

1. Revisar los nueve puntos de las tres fuentes y los dos resúmenes que aparecen en la primera respuesta.
2. Nombrar un responsable por fuente y confirmar los vencimientos propuestos (sanciones, 28/01/2027; ley y reglamento, 28/03/2027).
3. Decidir si agrega fuentes de afiliación (requisitos, costos) y de permisos, que hoy no existen.

## Sin comprobar

- El menú en staging con la sesión de un administrador real; el recorrido en navegador se hizo en el entorno desechable.
- p95 sin carga y consumo de tokens por respuesta.
- Respuestas en inglés: hoy CIRA contesta en español aunque le escriban en inglés.

## Recomendación

K2 ya está en CIRA Test. Probarlo allí antes de decidir sobre producción.

## Retirada

- **K2:** `publish_t45.mjs revertir <dir> <dir t42> K2`, y apuntar la página de prueba a K.
- **Buscador aislado:** `wrangler rollback` a `5913d081`.
- **Menú:** `php artisan migrate:rollback --step=1` (lote 70) borra solo `cira_fuentes` y `cira_fuentes_historial`, con lo escrito
  en ellas; después, imagen `pre-t46-c3d23a6` y rama de staging a `c3d23a6`. Respaldo: `/root/backups/t46-20261228T153208Z`.
