# TASK-0043 — CIRA: reducir la latencia del nuevo CIRA (intérprete) y repetir la validación en staging aislado

| Campo | Valor |
|---|---|
| Estado | **IN_PROGRESS** (2026-12-21) |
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
