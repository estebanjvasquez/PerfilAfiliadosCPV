# TASK-0042 — CIRA conversacional: análisis de intención antes del JSON de ejecución (candidato y comparación A/B/C en staging aislado)

| Campo | Valor |
|---|---|
| Estado | **READY_FOR_REVIEW** (2026-12-21), sin despliegue. Resultados: [`docs/cira/task0042/RESULTADOS.md`](../../cira/task0042/RESULTADOS.md) |
| Fuente | Issue #2, comentario **`7919814415`** (2026-12-21 16:55Z, «Asignación de implementación y validación en staging · CIRA conversacional»), por encargo expreso de Esteban. Es la fuente del encargo y de los criterios de aceptación. El mismo día el propietario pegó en el chat un resumen previo y la instrucción de ejecutar el comentario |
| Relación | Sigue a TASK-0041 (CIRA Test `ff553344`, Worker `6db3ccd9`). No existe otra tarea con este alcance: TASK-0042 no aparece en `tasks/`, en `current_task.md` ni en los últimos 200 comentarios del Issue #2 (307 en total, revisados con una búsqueda de identificadores) |
| Rama / HEAD / árbol al materializar | `fix/sec-01-r4-01-role-editor-preserve` @ `e661687c36bc86a1cd4e4390e2e3498b5799eeb0`. Cambios locales del propietario conservados sin tocar: `AGENTS.md`, `CLAUDE.md`, `docs/orquestador/PROTOCOL.md`, `docs/orquestador/SESSION_RESUME.md`, `docs/task.md`, `docs/sectores actualizado (1).xlsx`, `docs/uat/RESULTADOS_BUSCADOR_LOTE001.xlsx` |

## Encargo (resumen del comentario `7919814415`; el texto completo manda)

**Qué debe conseguir el usuario:**
- expresar una necesidad con sus palabras, encontrar empresas pertinentes, entender por qué aparecen y afinar sin
  repetir;
- «empresas en Machiques» y «empresas en Cabimas» son síntomas y casos de regresión, junto con consultas sin geografía.

**Prohibido:**
- excepciones por frase, localidad, empresa, ID, reglas del configurador, o ejemplos del examen copiados al prompt;
- los parches geográficos previos se revisan como hipótesis.

**Implementación:**
1. **Interpretar.** Un intérprete con salida estructurada y versionada que recibe el turno y el estado mínimo
   confirmado. No elige SQL, campos internos ni herramientas. Distingue lo explícito de lo inferido. Sin dos agentes
   encadenados por defecto.
2. **Resolver la conversación.** Por sesión: filtros confirmados, orden e identificadores de las tarjetas mostradas.
   Distingue añadir, sustituir, quitar, corregir, reiniciar, pedir más y abrir ficha. Una sola pregunta cuando dos
   lecturas cambian la respuesta. Sin mezclar sesiones.
3. **Compilar y comprobar.** Un nodo determinista con una única acción: buscar, detalle, aclarar, conversar,
   limitación o fuera de alcance.
   - Usa una matriz versionada de capacidades y rechaza contradicciones y campos desconocidos.
   - Con aclaración pendiente, cero búsquedas.
   - Si falta soporte y el dato existe: cambio mínimo tipado en una **copia aislada del Worker**.
   - Nunca simula un filtro obligatorio con similitud, recorte o texto.
4. **Recuperar y ordenar.** Distingue sede, cobertura declarada y experiencia documentada; lugar civil y activo
   petrolero. Primero las condiciones obligatorias, luego la pertinencia. No amplía ni relaja sin consentimiento.
5. **Responder con lo recuperado.** Distingue cero coincidencias, información insuficiente, fuera de alcance y fallo
   técnico (timeout, error MCP, respuesta malformada). No presenta el tamaño de página como total. Conserva tarjetas,
   valoración, trazabilidad y configurador.
6. **Fluidez y coste.** Medición por etapa y consumo real de tokens.

**Comparación A/B/C:**
- A = copia del chat viejo, B = copia del actual sin cambios, C = candidato.
- Webhooks, memoria, cachés y registros separados. Producción nunca es banco de pruebas: si falta aislamiento, esa
  parte queda **BLOQUEADA**.
- B y C también se comparan sobre el mismo recuperador.
- Expectativas fijadas antes de ajustar. Familias reportadas por separado: 32 técnicos, 35 institucionales, E3 web y
  un lote reservado inédito.
- Conversaciones de varios turnos, paráfrasis, un requisito cambiado por vez, frío y caliente, revisión a ciegas
  (humana, pendiente).

**Entrega:**
- tabla A/B/C por familia y global;
- por caso: PASS, FAIL o BLOQUEADO, con evidencia;
- versiones, esquema, matriz de capacidades, pruebas y comando de reproducción, acceso al candidato para Esteban y
  reversión ensayada;
- resumen en el Issue #2 y evidencias saneadas en el repo.

**Bloquean la recomendación:** perder un requisito obligatorio, ejecutar con aclaración pendiente, inventar evidencia,
cruzar sesiones o disfrazar errores de búsquedas vacías.

## Autoriza / no autoriza

- **Autoriza:** desarrollar y probar el candidato en staging aislado, incluida una copia aislada del Worker.
- **No autoriza:** sustituir los chats activos (`Z2OvMPk0zj2MSYwL`, `zbVLoCdR09IA9yQK`), modificar producción, merge a
  `main`/`master`, ni cambiar datos de afiliados, permisos, credenciales, taxonomía o reglas institucionales.

## Decisiones del propietario

| Fecha | Decisión |
|---|---|
| 2026-12-21 | El «chat viejo» es el flujo de producción en copia aislada (pregunta en el chat, antes de conocer el comentario). Prevalece la regla del comentario: producción nunca es banco de pruebas, así que la copia de A solo se ejecuta con datos aislados. Si no se pueden aislar, A queda BLOQUEADO |

## Avance

- 2026-12-21: respaldos de lectura fuera del repo: A `Z2OvMPk0zj2MSYwL` `706c8ca5` (MySQL `ChatView`, OpenAI) y B
  `zbVLoCdR09IA9yQK` `ff553344` (MCP).
  - Diagnóstico inicial, por verificar con pruebas sintéticas:
    - `Parse Intent JSON3` busca si `isSearchReady` es verdadero aunque `needsClarification` también lo sea, y asume
      `SERVICE` si falta la clase;
    - el Worker cae a todo el país cuando el lugar no tiene empresas (`respaldo`);
    - el Worker no admite años ni exclusiones (`exp_year` existe en `empresa_experiencias`, pero no se expone).
  - Conjuntos identificados:
    - 32 técnicos (`scripts/fixtures/regression-cases.json` del Worker);
    - 35 institucionales (G1–G7 de `docs/uat/GOLDEN_SET_LOTE001.md`);
    - 9 E3 web (corpus de `docs/cira/task0039/entradas_t39.json`).
- 2026-12-21: reproducción sintética, 9 de 9 reproducidos (`docs/cira/task0042/repro/repro_riesgos.mjs`, evidencia
  `docs/cira/task0042/evidencia/repro_riesgos.json`).
  - Usa el código real de `Parse Intent JSON3` de B con salidas simuladas del modelo, y el Worker vivo de solo lectura.
  - Hallazgos de `Parse Intent JSON3`:
    - P1: busca aunque `needsClarification` sea verdadero;
    - P2: asume `SERVICE`;
    - P3: deja pasar parámetros desconocidos;
    - P4: con JSON malformado devuelve el texto crudo del modelo como conversación.
  - Hallazgos del Worker:
    - W1: descarta sin aviso `desde` y `excluir_sector` (28 resultados idénticos, 2 de ellos OPERADORES);
    - W2: `tipo_oferta` sin `categoria_codigo` no hace nada;
    - W3: «mantenimiento» con `lugar` Machiques pasa a `respaldo` con 49 resultados nacionales;
    - W4: `lugar` Machiques solo queda como `como_texto`, con 1 empresa de sede en Maracaibo;
    - W5: Cabimas queda en modo experiencia, ambiguo, con 0 resultados; con un servicio pasa a `respaldo` nacional.
- 2026-12-21: datos de staging (lectura, para fijar expectativas sin mirar las respuestas de los motores):
  - 406 empresas activas;
  - 961 experiencias, todas con `exp_year` válido (1919–2026), 227 desde 2022. Filtrar por fecha es factible;
  - Cabimas: 2 empresas con sede, 0 experiencias que la mencionen;
  - Machiques: 0 empresas con sede, 3 experiencias de 1 empresa;
  - Zulia, sedes por ciudad: Maracaibo 87, Ciudad Ojeda 7, San Francisco 3, Cabimas 2;
  - no hay dato de «cobertura declarada» o zona atendida: `customers_country` guarda clientes. «Atiende zona» queda
    como limitación explícita, no como filtro.
- 2026-12-21: aislamiento de A.
  - A (`Z2OvMPk0zj2MSYwL`) consulta la MySQL de producción en tres puntos: las herramientas `Catalog Sectores2` y
    `Catalog Servicios2` del agente, y `MySQL Query3` (`ChatView`). n8n corre en otro servidor y no hay una MySQL
    aislada alcanzable desde él.
  - Vía elegida, sin exponer puertos ni crear credenciales:
    - una copia de A con las herramientas de catálogo como herramientas de código (catálogo de staging) y memoria en
      proceso;
    - la copia se detiene antes de la consulta y devuelve la cláusula `WHERE`;
    - el corredor ejecuta esa cláusula en una MySQL 8 desechable con datos de staging, sin puertos publicados;
    - luego aplica el código real de `Format Cards2` o `Code in JavaScript1`.
  - La memoria de A solo guarda la salida del agente, no los resultados, así que la conversación no cambia.
  - `ChatView` no existe en staging y no hay acceso a la definición de producción. Se reconstruye por analogía con
    `catalogoView` (sectores y servicios agregados, estado, ciudad). Es una aproximación declarada.
- 2026-12-21: casos, expectativas y márgenes fijados **antes de construir el candidato** (`docs/cira/task0042/ESQUEMA_CASOS.md`).
  - Visibles: T 32, I 35, E3 9 (`casos/casos_visibles.json`) y D, 7 diálogos con 19 turnos (`casos/dialogos_visibles.json`).
  - Reservado: R, 30 casos con 38 turnos (`casos/lote_reservado.json`). SHA-256 del contenido confirmado (LF):
    `3fc48a4c83aba1d1a0a140f53e17938df583157f0a763014955dac1603af3f6a`. Queda fuera del ajuste.
  - Los márgenes son propuestos, porque no hay objetivos vigentes.
- 2026-12-21: copia aislada del Worker, `perfilafiliados-mcp-t42-prueba`, versión `9ec00e6c`.
  - Repo del Worker, rama `feat/t42-filtros` @ `f0e0719`, base `e7112d3`. No está fusionada.
  - Añade el parámetro opcional y estricto `filtros`: sede, sector, experiencia con lugar y años, lugar sin precisar, ids
    y `sin_ampliar`. Se aplica antes del corte y cada fila trae la experiencia que lo prueba.
  - `scripts/probar-filtros.mjs`: 19/19 PASS. Sin `filtros` es idéntica al vivo: 41/41, con perfil y sin él.
  - El Worker vivo `perfilafiliados-mcp` no se tocó.
- 2026-12-21: copias en n8n, nuevas y activas, con webhook propio, sin registros, con memoria en proceso y apuntadas a
  la copia del Worker. Ids y rutas fuera del repo (`~/.cpv/t42/flujos/estado.json`):
  - A `SZ9QLVqNbrnKxRZV`;
  - B `9idnoVLqyx754Rra`;
  - C `24jpSCEh8GmvJnVK`.
  - A usa catálogos de staging y una MySQL 8 desechable (`t42-mysql`, `--network none`) con la `ChatView` reconstruida.
  - Los flujos activos no cambiaron (comprobado en cada publicación).
- 2026-12-21: ajuste de C solo con las familias visibles.
  - Primera corrida: 80/83 casos.
  - Dos reglas generales:
    - la palabra de un sector seguida de una actividad es la relación, no el sector;
    - como máximo una pregunta seguida («otro» = sustituir).
  - Después: los 9 casos afectados pasan.
  - Pruebas del compilador: 25/25.
  - El lote reservado no se miró.
- 2026-12-21: corrida final A/B/C sobre las 5 familias, en frío y en caliente con orden alterno: 798 turnos, 226 casos
  por motor.
  - Éxito global: C 99,6 %, B 81,0 %, A 65,5 %.
  - Lote reservado: C 98,3 %, B 45 %, A 70,4 %.
  - C sin bloqueantes. B: 28 turnos con requisitos perdidos y 4 errores disfrazados de vacío.
  - Tokens por tarea resuelta: C 0,30 veces B.
  - Latencia de C: p50 1,40 veces y p95 1,43 veces B. No cumple el margen propuesto.
  - Veredicto: no se recomienda sustituir todavía; decide Esteban.
  - Evidencia saneada en `docs/cira/task0042/evidencia/`.
  - Reversión ensayada: copia inactiva creada y borrada; flujos activos y Worker vivo sin cambios.
- 2026-12-21: resumen publicado en el Issue #2, comentario `7923931666`.
