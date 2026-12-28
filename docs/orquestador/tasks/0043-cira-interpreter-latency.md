# TASK-0043 — CIRA: reducir la latencia del nuevo CIRA (intérprete) y repetir la validación en staging aislado

| Campo | Valor |
|---|---|
| Estado | **READY_FOR_REVIEW** (2026-12-22), sin despliegue: solo copias aisladas en n8n (O1, O2, O3); revisión humana a ciegas pendiente |
| Fuente | Issue #2, comentario **[`7924244231`](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-7924244231)** (2026-12-21 19:40Z, de `estebanjvasquez`, «Encargo de Esteban · Reducir la latencia del nuevo CIRA y repetir la validación en staging»). Es la fuente del alcance, las pruebas y los criterios de aceptación. El mismo día el propietario pegó en el chat la asignación y la orden de empezar la implementación en esta sesión |
| Relación | Continúa TASK-0042 (informe `7923931666`, [`docs/cira/task0042/RESULTADOS.md`](../../cira/task0042/RESULTADOS.md)). No existe trabajo equivalente: TASK-0043 no aparece en `tasks/` ni en `current_task.md`, y TASK-0042 quedó en READY_FOR_REVIEW sin optimizar el intérprete |
| Rama / HEAD / árbol al materializar | `fix/sec-01-r4-01-role-editor-preserve` @ `f9fb454`. Cambios locales del propietario conservados sin tocar: `AGENTS.md`, `CLAUDE.md`, `docs/orquestador/PROTOCOL.md`, `docs/orquestador/SESSION_RESUME.md`, `docs/task.md`, `docs/sectores actualizado (1).xlsx`, `docs/uat/RESULTADOS_BUSCADOR_LOTE001.xlsx` |

## Encargo (resumen del comentario `7924244231`; el texto completo manda)

**Optimización:**
1. Congelar tres versiones: copia del chat actual (referencia de solo comparación), candidato de TASK-0042 sin cambios y
   candidato optimizado. Registrar modelo, versiones, configuración y datos. Mismo recuperador, catálogo y condiciones;
   webhooks, sesiones y cachés separados.
2. Confirmar la latencia por etapa (en TASK-0042 el intérprete tenía p50 4,5 s frente a 3,2 s del actual). Empezar por
   compactar el JSON y el contexto, omitir campos vacíos o de presentación innecesarios y mantener una sola llamada de
   interpretación. Conservar el contrato semántico y separar los efectos de cualquier cambio adicional. Investigar y
   reportar el extremo de latencia del Worker de E3, sin quitar los atípicos válidos de las métricas.
3. Conservar el análisis de intención antes del JSON de ejecución, la validación determinista, los requisitos
   obligatorios y el estado de conversación: sede y experiencia, exclusiones, referencias a tarjetas, aclaraciones y
   errores. Reglas generales y catálogos. Machiques, Cabimas y el diálogo de bombas son regresiones, sin excepciones
   por frase, localidad, empresa o ID.

**Pruebas y criterios:**
- Corpus anterior como regresión y un lote reservado nuevo, inédito, con expectativas y evidencia fijadas antes de
  usarlo y fuera de los ajustes. Geográficas y no geográficas, filtros combinados, negaciones, cambios de criterio en
  varios turnos, ambiguas, vacíos legítimos y fallos inducidos.
- Tres variantes con las mismas entradas, orden intercalado, sesión nueva por caso y continuidad dentro del diálogo,
  en frío y en caliente. Desde el cliente: primer contenido útil y respuesta completa; p50/p95, muestra, errores,
  reintentos, tiempo por etapa y tokens de entrada, salida y caché por tarea resuelta.
- Márgenes sobre la nueva medición emparejada del chat actual: p50 ≤ 1,25× y p95 ≤ 1,30×. Ganancia frente al
  candidato sin optimizar, por familia y global.
- Calidad frente al candidato sin optimizar en el mismo lote. Cero pérdidas de requisitos obligatorios, búsquedas con
  aclaración pendiente, evidencias inventadas, cruces de sesión y fallos presentados como vacíos. Márgenes de
  TASK-0042 frente al actual. Revisar toda regresión. Verificación aparte de sesiones con solicitudes simultáneas.
- Revisión humana a ciegas (actual frente a optimizado): lado aleatorio, sin señales de versión, tiempos ni trazas,
  clave aparte, intención esperada, evidencia y ficha de puntuación. Pendiente hasta recibir las valoraciones.

**Entrega:** resumen en el Issue #2 (versiones, corpus y método reproducibles, resultados por familia, PASS/FAIL/BLOQUEADO
por criterio, diferencias frente a ambas referencias, pendientes), evidencia saneada en el repo, acceso al candidato y
paquete a ciegas por el canal habitual. Recomendar avanzar solo si la evidencia respalda latencia y calidad.

## Autoriza / no autoriza

- **Autoriza:** implementar y probar en copias aisladas de staging.
- **No autoriza:** los flujos activos, incluido el chat actual (`zbVLoCdR09IA9yQK`) y el de producción
  (`Z2OvMPk0zj2MSYwL`), producción, sustituir el chat activo (decisión posterior de Esteban), merge a `main`/`master`.

## Avance

- 2026-12-21: asignación registrada.
- 2026-12-21: latencia por etapa confirmada con las ejecuciones de la corrida final de TASK-0042 (266 turnos por
  variante):
  - el intérprete de C tiene un p50 de 4,57 s (modelo 4,47 s) con 390 tokens de salida y 2.028 de entrada;
  - el agente de B tiene un p50 de 3,17 s (modelo 2,29 s) con 208 de salida y 6.437 de entrada;
  - en ambos el tiempo del modelo sigue a los tokens de salida, a unos 11 ms por token;
  - el JSON visible de C ocupa unos 190 tokens: el resto es razonamiento oculto de `gpt-6-luna`, que n8n no desglosa;
  - Worker: p50 1,08 s en C y 1,15 s en B.
- 2026-12-21: extremo de latencia del Worker en E3 investigado: E3-A06, caliente, `Call MCP` de 103,6 s.
  - Analítica de Cloudflare: la invocación duró 103,2 s de reloj con un máximo de 34 ms de CPU, es decir, estuvo
    esperando una respuesta externa.
  - Workers AI registra una inferencia de `@cf/baai/bge-m3`, el embedding de la consulta, de 102.730 ms y sin código de
    error. Las 25 consultas a Postgres por Hyperdrive se completaron justo después, en 0,6 s.
  - En toda la ventana de la corrida hubo 910 inferencias de `bge-m3`: p50 394 ms, p99 1,23 s y solo esa por encima de
    5 s.
  - n8n no cortó a los 30 s porque el Worker enviaba comentarios SSE `: keepalive`, y el límite de n8n es de inactividad
    del socket, no de duración total.
  - El valor se conserva en las métricas.
- 2026-12-21: lote reservado nuevo N fijado **antes de construir el candidato optimizado**: 36 casos y 52 turnos
  (`docs/cira/task0043/casos/lote_reservado_n.json`). Las expectativas salen de la instantánea de staging.
  - SHA-256 del contenido (LF): `de32261dab3f42c0a4bed51af8a6fa9569acb053212d9c9a093dce294c7aa09c`.
  - El método, las claves nuevas y los criterios están en `docs/cira/task0043/ESQUEMA_CASOS.md`.
  - El lote queda fuera de los ajustes.
- 2026-12-21: versiones congeladas para medir (n8n, comprobadas antes y después de cada publicación):
  - B = copia del chat actual `9idnoVLqyx754Rra` @ `6f3099e0`;
  - C = candidato de TASK-0042 `24jpSCEh8GmvJnVK` @ `705d012b`;
  - las dos con `gpt-6-luna` y la misma copia del Worker, `perfilafiliados-mcp-t42-prueba` `9ec00e6c`.
- 2026-12-21: candidato optimizado, en tres variantes para separar efectos. Las tres son flujos nuevos con webhook propio,
  armados desde C con `docs/cira/task0043/build_t43.mjs`:
  - O1: prompt (7,6 k → 5,0 k caracteres), contexto y salida compactos. La salida omite vacíos y valores por defecto, y
    una expansión determinista (`o/expandir.js`) la convierte a `t42-intencion-1` antes de validar, así que el
    compilador, la matriz, el estado y las acciones son los de C. Mismo nodo de agente y mismo modelo;
  - O2: O1 con la llamada al modelo por HTTP (misma credencial, mismo modelo, JSON, una sola llamada), que expone los
    tokens en caché y los de razonamiento;
  - O3: O2 con `reasoning_effort: low`.
  - Regla general añadida tras la prueba de humo, con familias visibles: un lugar o un sector solos son una búsqueda con
    el lugar `sin_precisar`, no una ambigüedad.
  - Pruebas sin red: `pruebas/probar_equivalencia.mjs` da 127/127 (cada escenario del compilador de TASK-0042 da la
    misma decisión y el mismo estado en C con la forma canónica y en O con la compacta; además, fallo HTTP del
    intérprete → fallo técnico y contexto compacto). Las pruebas del compilador de TASK-0042 dan 25/25 en O2.
- 2026-12-21: evaluador `runner/evaluar_t43.mjs`, comprobado sobre la corrida final de TASK-0042 (reproduce B 81,0 % y
  C 225/226). Añade:
  - evidencia inventada: tarjeta o ficha de una empresa que el Worker no devolvió;
  - latencia por etapa, primer contenido y tokens en caché y de razonamiento;
  - regresiones caso por caso.
- 2026-12-21: ablación con familias visibles (T, E3 y D; 48 casos, 60 turnos por variante, una pasada, orden rotado),
  en `evidencia/ablacion.md`.

  | Variante | p50 (s) | p95 (s) | Intérprete p50 (s) | Salida por turno (tokens) |
  |---|---|---|---|---|
  | B | 5,91 | 8,84 | 3,37 | 238 |
  | C | 7,11 | 10,69 | 3,92 | 428 |
  | O1 | 4,94 | 8,02 | 2,33 | 220 |
  | O2 | 5,04 | 8,10 | 2,63 | 224 |
  | O3 | 4,47 | 6,90 | 1,98 | 167 |

  - La compactación (O1) explica la mayor parte de la ganancia. La llamada directa (O2) no cambia la latencia. El
    razonamiento bajo (O3) quita otros 0,5 s de p50 y 1,2 s de p95.
  - Calidad: las tres variantes O regresaron en T-B12 («caballito»), donde preguntaron en vez de buscar.
  - Regla general añadida: un mensaje de una o dos palabras sin más pistas es una búsqueda con esa actividad, aunque
    el término sea coloquial; no se pregunta qué significa.
  - Comprobación posterior sobre T y D (`evidencia/ajuste2.md`): O2 y O3 dan 39/39.
- 2026-12-21: variantes congeladas para la corrida final:
  - O1 `R7vyuAimx3on0SYV` @ `075e0506`;
  - O2 `2RzX30nlVA5eqUZ7` @ `724af197`;
  - O3 `FIL6y8t0iyuioxoh` @ `e38e65b9`.

  **Candidato optimizado = O3** (compacto + llamada directa + `reasoning_effort: low`). O2 queda como control de la
  compactación sola, para separar el efecto del razonamiento. La corrida final usa B, C, O2 y O3 con todas las familias,
  dos pasadas y orden rotado.
- 2026-12-22: corrida final completa: 1.480 turnos (B, C, O2 y O3 × 185 turnos × 2 pasadas, frío y caliente), sin
  reintentos. Resultados en [`docs/cira/task0043/RESULTADOS.md`](../../cira/task0043/RESULTADOS.md) y evidencia en
  `docs/cira/task0043/evidencia/final.*`.
  - Latencia O3: p50 4,04 s y p95 6,66 s; B: 5,26 s y 8,73 s; C: 6,18 s y 9,68 s. Frente a B, 0,77× y 0,76× (PASS);
    frente a C, −34,7 % y −31,2 %.
  - Calidad O3: 96,0 % (C 97,3 %, B 75,5 %). Sin evidencia inventada, sin búsquedas con aclaración pendiente y sin
    fallos mostrados como vacíos.
  - Regresiones frente a C: R-04 (2 de 2 pasadas), R-D3 (1 de 2) e I-G7-04 (1 de 2), por dos huecos de reglas
    generales del prompt compacto. FAIL.
  - Fallos comunes a C y O: el alias `LECHERIA`/`LECHERIAS` del catálogo de lugares y N-08.
  - Picos atribuidos a contención de los nodos de código de n8n en staging (también en B) y un tiempo de espera de
    OpenAI de 60 s en O2. Ningún extremo del Worker.
- 2026-12-22: paquete a ciegas B frente a O3 (43 pares, N + D, pasada 0) generado fuera del repo y entregado por chat.
  Huella de la clave: `3e845018a6941f330133ce46009676b2f29ce080f858cab1fe4fbf8a720c8cb1`. Páginas de acceso locales
  generadas para O3 y para la copia del chat actual, con los votos desactivados. Ensayo de reversión correcto.
- 2026-12-22: sesiones simultáneas (3 rondas × 6 sesiones por variante): 0 cruces de sesión en todas.
  - C y O3 pierden el estado en 15 de 18, frente a 3 de 3 en secuencia, porque el estado de TASK-0042 vive en los
    datos estáticos del flujo. Es un defecto heredado e impide promover.
  - B no resuelve «la primera» ni en secuencia.
- 2026-12-22, a pedido del propietario: revisión a ciegas y versiones en línea, para que la hagan Esteban y Lorenzo.
  - Revisión: artifact privado de claude.ai, con los mismos 43 pares, los mismos lados y la misma clave. Lo genera
    `revision/revision_en_linea.mjs` a partir del paquete.
    - Cada revisor guarda sus puntuaciones en la base del artifact (`revisiones/<id de su cuenta>`), escritas solo por
      él.
    - La página no muestra las de otros; el dueño las lee para consolidar.
  - Chats: sitio estático aparte en Cloudflare (Worker de archivos estáticos con nombre aleatorio y `noindex`), que llama
    a los webhooks aislados de B y O3.
    - Se generó con `acceso_t43.mjs --neutro`: rótulos «Versión 1» y «Versión 2» sorteados, sin votos, sin depuración.
    - La correspondencia queda junto a la clave, fuera del repo, con huella
      `3308f2862e617ebd49eb426ce7518412f00e4091a2f2fa9d6a5635b8661ca221`.
    - La URL no va al repo porque da acceso a los webhooks. Se retira con `wrangler delete`.
  - No se tocó el chat activo, staging ni producción.
- 2026-12-28: revisión humana, primer resultado.
  - La base del artifact guarda una sola evaluación, la de Esteban: 2 de 43 casos puntuados (N-01 y N-02), y se
    detuvo ahí.
  - La evaluación de Lorenzo no está en la base. Lo probable es que la hiciera sin sesión iniciada, en cuyo caso queda
    solo en su navegador. Se le pidió recuperarla.
  - Veredicto de Esteban: 0 en general. Considera que el CIRA de producción (`Z2OvMPk0zj2MSYwL`, flujo simple) sigue
    dando mejores resultados y entiende mejor al usuario que ambas versiones comparadas.
  - En N-01 («empresas de electricidad industrial con sede en Valencia»), las dos versiones omiten afiliadas
    pertinentes con sede en Valencia, como ELEKTROMEK (83), Interamericana de Cables (401) y Costel (95). El evaluador
    automático lo dio por bueno porque mide requisitos y no exhaustividad.
  - En N-02 (Lechería), las dos fallan.
  - Consecuencia de método: la referencia de la comparación debe ser el CIRA de producción y no la copia de CIRA Test,
    y la evaluación automática necesita medir exhaustividad (empresas esperadas que faltan), no solo requisitos.
- 2026-12-22: **READY_FOR_REVIEW**. Resumen publicado en el Issue #2, comentario [`7930484046`](https://github.com/estebanjvasquez/PerfilAfiliadosCPV/issues/2#issuecomment-7930484046) (respuesta al encargo `7924244231`).
  - Latencia: PASS frente a B y frente a C.
  - Calidad frente a C: FAIL (3 regresiones, 1 requisito perdido).
  - Concurrencia: FAIL, común a C.
  - Revisión a ciegas: pendiente.
  - Recomendación: no promover O3 tal como está. Antes, guardar el estado por sesión, reponer las dos reglas generales
    y validar con un lote reservado nuevo.
