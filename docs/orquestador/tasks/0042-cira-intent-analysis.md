# TASK-0042 — CIRA conversacional: análisis de intención antes del JSON de ejecución (candidato y comparación A/B/C en staging aislado)

| Campo | Valor |
|---|---|
| Estado | **IN_PROGRESS** (2026-12-21) |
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
