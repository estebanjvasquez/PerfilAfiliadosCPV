# TASK-0039 — CIRA: voz más cálida y conversacional (A + B), solo en el flujo de CIRA Test

| Campo | Valor |
|---|---|
| Estado | **A + B: DEPLOYED_FOR_OWNER_UAT en CIRA Test** (2026-12-18; `zbVLoCdR09IA9yQK` 836a1649 → ddc6f128 (A) → db4dfd08 (B en la misma llamada, costo aceptado por el propietario)). B en paralelo: medida, no publicada. Tuteo de la página desplegado en staging (`e77af77`) |
| Fuente | Chat de Claude Code, 2026-12-18. El propietario comparó la respuesta de CIRA a «necesito saber que expresas operan en la faja del orinoco» (CIRA Test, 7,2 s) con la de ChatGPT y pidió que CIRA «interactúe de forma más amigable, cálida y profesional, que la experiencia sea la de un chat de IA, sin perder el enfoque en el perfil de afiliados y la Cámara Petrolera de Venezuela». Eligió las capas **A + B** de la propuesta («si crear la task con A+B para hacer pruebas, verifica a qué flujo se conecta cira-test para no tocar producción»). No hay comentario del Issue #2: este archivo es la referencia versionada |
| Relación | TASK-0038 sigue siendo la tarea activa del agente de staging; esta tarea no la toca. TASK-0034 (latencia, Worker `03c3ca97`) fija la línea base de latencia: total p50 ~4,2 s en frío |

## Diagnóstico (2026-12-18)

1. En una búsqueda, el modelo solo emite el JSON `{tool, params, humanSummary…}`; todo lo que lee el usuario lo arma la
   plantilla del nodo `Format Cards2` (base: [`../../cira/task0030/n8n/format_cards2_vistas.js`](../../cira/task0030/n8n/format_cards2_vistas.js)).
2. La plantilla habla como informe: «empresa(s)», «Solo capacidades», «puntaje», «≈ parecida», la advertencia de
   experiencias repetida en cada tarjeta, fragmentos en mayúsculas y cortados.
3. Una pregunta de lugar de operación («operan en la Faja») se trata como búsqueda de producto: abre la vista de
   capacidades y no da contexto ni sugiere cómo seguir.
4. El prompt del agente (`Build System Prompt`) está escrito con voseo («elegís», «podés», «vos»), que puede colarse en
   las respuestas en texto libre (aclaraciones, rechazos). Regla del proyecto: español neutro o venezolano.

## Verificación de flujos (2026-12-18, solo lectura por la API de n8n)

| Cliente | Webhook | Workflow n8n | Estado |
|---|---|---|---|
| CIRA Test (`public/cira-test/index.html` en `feature/upgrade-filament-v3` @ `299c47a`, solo staging) | ruta `4882…` | **`zbVLoCdR09IA9yQK` «Chat CIRA V5 - MCP»** | activo, versión `836a1649`, editada 2026-12-18 12:27:33Z |
| Votos de CIRA Test | ruta `4a8c…` | `iVDEEo0oaEHDOvlp` «CIRA votos (staging)» | activo; fuera de alcance |
| Kioscos de producción (`public/kiosko-*/bot.html` en `main` @ `7948982`) | ruta `cira…` | **`Z2OvMPk0zj2MSYwL` «Chat CIRA V5»** | activo, versión `706c8ca5`, gpt-5.6-luna + Gemini, sin el Worker MCP |

- Ningún otro workflow referencia el id ni la ruta del webhook de `zbVLoCdR09IA9yQK`. El workflow inactivo
  `m0B93x2GUX7P8F0X` comparte la ruta de producción, pero está apagado.
- Compartido entre los dos flujos: la tabla `chat_memory` (memoria por `sessionId`) y el subflujo `CIRA_log`
  (`TwCZ9EawQGayFxlS`). **No se modifican.** Cambiar nodos propios de `zbVLoCdR09IA9yQK` (prompt, parseo, plantilla)
  no alcanza a producción.
- **Discrepancia:** el registro previo daba `zbVLoCdR09IA9yQK` en `b24b8f8d`; hoy está en `836a1649` (12:27:33Z, cambio
  que no hizo esta tarea). La base de esta tarea es `836a1649`; antes de publicar se compara de nuevo.

## Alcance

### A. Voz de la plantilla (sin llamadas nuevas al modelo)

- Encabezado en lenguaje natural que retoma la necesidad; singular y plural correctos (sin «empresa(s)»).
- Cada tarjeta explica en una línea, en lenguaje llano, por qué aparece; fragmentos de experiencia sin mayúsculas
  sostenidas y sin cortes a media palabra.
- La advertencia de experiencias, una sola vez por vista. Puntaje, tipo de coincidencia y origen, dentro del desplegable.
- Nombres de vistas más claros. Cierre con 2 o 3 sugerencias clicables (`sendPrompt`), además del voto.
- Pregunta de lugar de operación («operan en», «trabajan en», «con experiencia en» + zona): la vista de experiencias
  se abre primero, con un encabezado acorde («registran trabajos en…»).
- Los mensajes de «sin resultados» y de rechazo, en el mismo tono.

### B. Entrada redactada por el modelo, en la misma llamada

- El agente agrega al JSON `intro` (1 o 2 frases, tono cálido y profesional, tuteo, español neutro o venezolano),
  `enfoque` (`capacidad` | `experiencia`) y hasta 2 `sugerencias` de refinamiento.
- `intro` da solo contexto general del término o la zona y dice que revisó el directorio de la Cámara. **Nunca**
  nombra empresas, cifras, operadoras ni empresas mixtas, ni promete resultados; las empresas las pone la plantilla
  con los datos devueltos.
- Si `intro` falta o no pasa la validación del parseo (longitud, sin nombres en mayúsculas, sin cifras), se usa el
  encabezado de A.
- El prompt se pasa a español neutro (sin voseo) y se agrega una sección de tono para las respuestas en texto libre.

## Método

1. Respaldo de `zbVLoCdR09IA9yQK` @ `836a1649` en `%USERPROFILE%\.cpv\n8n_backups\` (fuera del repo).
2. Construcción reproducible desde el respaldo (script en `docs/cira/task0039/`), sin secretos en el repo.
3. Copia aislada con webhook propio y registro desactivado (método de TASK-0031/0034,
   [`../../cira/task0031/bench/`](../../cira/task0031/bench/)); corpus de TASK-0034 contra la copia; la copia se
   desactiva y se borra al terminar.
4. Criterios para publicar: los mismos resultados (mismas empresas y orden) que la base en todo el corpus; latencia
   p50 sin aumento mayor de 0,6 s; `intro` sin nombres de empresas ni cifras en todo el corpus; respuestas en texto
   libre sin voseo.
5. Si cumple: publicación en `zbVLoCdR09IA9yQK` (solo CIRA Test), con la versión anterior anotada y un rollback
   probado (PUT del respaldo). Prueba E2E con la consulta de la Faja y otras del corpus.

## Autoriza

Respaldo del flujo de CIRA Test; copias aisladas temporales en n8n; corpus contra la copia; cambios de los nodos
propios de `zbVLoCdR09IA9yQK` (prompt, parseo, plantilla) y su publicación **solo en ese flujo**, si cumple los
criterios; documentos y scripts en el repo, sin secretos.

## No autoriza (gates)

El flujo de producción `Z2OvMPk0zj2MSYwL` y los kioscos; `CIRA_log`, `chat_memory` y el flujo de votos; el Worker
MCP; `feature/upgrade-filament-v3`, `main`, staging (Laravel) y producción; cambiar el modelo. Llevar esto a
producción es una tarea aparte con autorización expresa.

## Resultado (2026-12-18)

Detalle en [`docs/cira/task0039/RESULTADOS.md`](../../cira/task0039/RESULTADOS.md).

- **A + B en la misma llamada (rondas 1 y 2):** mismos resultados y golden, 0 voseo y la intro siempre válida, pero
  suma +0,63 s y +0,90 s al p50 en frío. **No cumple** el criterio de ≤ +0,6 s. No se publicó.
- **Decisión del propietario (chat):** «A ya, B en paralelo».
- **A sola (ronda 3):** +0,02 s, golden 23/31 igual, 84/89 resultados iguales (las diferencias son variación del modelo)
  y 0 voseo. Tras el ensayo en una copia inactiva, **publicada en el flujo de CIRA Test**: `zbVLoCdR09IA9yQK`
  836a1649 → **ddc6f128**. Smoke E2E 4/4.
- **Reversión:** `node docs/cira/task0039/publish_t39.mjs revertir %USERPROFILE%\.cpv\n8n_backups\zbVLoCdR09IA9yQK_836a1649_t39-base.json`.
- **Sin tocar:** el flujo de producción `Z2OvMPk0zj2MSYwL`, los kioscos, `CIRA_log`, `chat_memory`, votos, el
  Worker, Laravel y `main`.

- **B en paralelo (rondas 4 y 5):** probada con el modelo del agente (sonda: +1,6 s) y con `gpt-5.4-mini` y
  `gpt-5.4-nano` (benchmark completo: +0,92 s y +0,82 s). **No cumple; no publicada.** Ninguna copia quedó en n8n.

- **Decisión del propietario (chat):** «sí, cierra y publica la capa B», aceptando el costo, y corregir el voseo que
  CIRA Test sigue mostrando.
- **B en la misma llamada publicada** en CIRA Test: `zbVLoCdR09IA9yQK` ddc6f128 → **db4dfd08** (ensayo PASS; smoke
  E2E 4/4 con intro). Respaldo de A: `%USERPROFILE%\.cpv\n8n_backups\zbVLoCdR09IA9yQK_ddc6f128_t39-A.json`.
  Para volver a A: `node docs/cira/task0039/publish_t39.mjs revertir <ese respaldo>`.
- **Voseo de CIRA Test:** el flujo y el prompt ya no tienen voseo (la única mención es la regla que lo prohíbe). Quedaba
  en los textos fijos de la página: la bienvenida («Probá … usá»), «¿Qué querés probar?», «usá /debug-on» y «acá».
  Corregido en la rama `fix/cira-test-tuteo` (`e77af77`, sobre `feature/upgrade-filament-v3` @ `babdc20`).
  **Desplegado en staging** (autorizado por el propietario en el chat: «sí», 2026-12-18): avance directo de
  `feature/upgrade-filament-v3` `babdc20` → **`e77af77`** a las 18:18Z, workflow «Deploy a Contabo» por push; el servidor
  corre `e77af77` con la imagen `437275e50359`. `/`, `/admin/login` y `/cira-test/` responden 200, y la página sirve
  «Prueba cualquier consulta o usa…» y «¿Qué quieres probar?», sin «Probá», «usá», «querés» ni «acá».
  Reversión: en el servidor, `git reset --hard babdc20` y retag de `perfilafiliados-app:pre-t39-babdc20`
  (`8281a0de9bca`) a `latest`, `docker compose up -d`; o `git revert e77af77` empujado a la rama.

## Siguiente

1. El propietario prueba A + B en CIRA Test (UAT).
2. Sin pendientes técnicos en esta tarea. STOP.
