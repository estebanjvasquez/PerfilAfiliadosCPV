# TASK-0034 — Candidato de staging verificado para el corte objetivo del 30/01/2027

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → **IN_PROGRESS** (2026-12-16 ~15:30Z). Primer ciclo registrado en Issue #2; el encargo sigue abierto |
| Fuente | Encargo del propietario pegado en el chat de Claude Code el 2026-12-16 («Proyecto PerfilAfiliadosCPV + perfilafiliados-mcp + n8n CIRA — Objetivo: entregar un candidato de staging verificado para el corte objetivo del 30/01/2027»), con la instrucción expresa «actualiza el issue 2». No hay un comentario del Issue #2 asignado: este archivo es la referencia versionada |
| Rama de trabajo (código) | `feat/panel-busquedas-cira`, worktree aislado `PerfilAfiliadosCPV-wt-panel`; BASE `0716be51458d14346eea60814d0ca6f7c03d1f4d` (= staging) |
| Rama de continuidad | `fix/sec-01-r4-01-role-editor-preserve` @ `70c67a0` con cambios locales del propietario (AGENTS.md, CLAUDE.md, PROTOCOL.md, SESSION_RESUME.md, docs/task.md, xlsx) **conservados sin tocar** |
| Autoriza | Desarrollar, probar e integrar los cambios Laravel del encargo y desplegarlos en staging si superan pruebas y preflight; lecturas de Worker y n8n; copias aisladas |
| No autoriza | Producción, main/master, corte, compra de servidor, migración de PostgreSQL, traslado de n8n, cambios en Worker/n8n activos, datos de afiliados, taxonomía, roles reales, credenciales, infraestructura, Cloudflare, DDL; G8 queda a decisión del propietario; evaluación de infraestructura la semana próxima |

## Resumen del alcance (íntegro en el chat del 2026-12-16)

1. Base de trabajo: versiones vivas con hora y fuente; E1–E6 con estado y dueño; backlog.
2. P0 seguridad y reversión: permisos del panel y la cola, preservación del editor, B-05/B-06, descargas PDF/XLS y caché entre sesiones; restauración fuera de staging con vistas y permisos por rol; imagen sin configuración sensible; ensayo de reversión de Laravel, Worker y n8n; revalidar bloqueos altos/críticos de E2.
   P1: dec11b0 con regresión dirigida; CU-02 y CU-03; JoinViews 500 y acción PDF; ciclo de propuestas en un clon.
3. Candidato y medición de CIRA: 32 casos técnicos, benchmark de 35 y casos web E3; latencia p50/p95 con y sin caché; coste por tokens.
4. Despliegue Laravel en staging con preflight, SHA y workflow; smoke de solo lectura; reversión si falla.
5. Acta con versiones antes/después, resultados, reversión, coste y bloqueos; revalidar G4–G9 con la Cámara; GO de producción solo con aceptación de la Cámara, bloqueos resueltos, reversión verificada y autorización expresa del propietario.

## Registro de ciclos

- Ciclo 1 (2026-12-16): Issue #2 `7778676310`. Staging `0716be5` → `3b1ec54` (workflow `49849422376`): dec11b0 + regresión, «floristería», CU-02, CU-03, PF-03 JoinViews; suite 839/839; respaldo `t34-20261216T162235Z`. Resto del encargo abierto.
- Ciclo 2 (2026-12-16): Issue #2 `7779478190`. Sin cambios en vivo. Restauración fuera de staging (vistas y permisos por rol idénticos; anon/authenticated denegados), exportaciones y acceso por rol en el clon, B-05/B-06 con buzón ficticio, ciclo de propuestas sin tocar catálogo, reversión ensayada de Laravel, Worker (32/32) y n8n (copia inactiva), benchmark 31 golden (0 peores que V1b) + 9 E3, p50 frío 5,6 s / caché 4,3 s, 0,00057 USD por búsqueda. Abiertos: 2 hallazgos altos de n8n (autorización), G4–G9. Evidencia: `docs/cira/task0034/`.
- Corrección n8n (2026-12-16 17:47Z, autorización del propietario en el chat): Issue #2 `7780254134`. `zbVLoCdR09IA9yQK` `2edd390a` → `7147cdc4`; probada antes en copia inactiva. Otros flujos activos fuera de staging, sin tocar: diagnóstico por canal privado.
- Corrección n8n en producción (2026-12-16 17:55Z, autorización del propietario en el chat): Issue #2 `7780456695`. Flujo público de CIRA `d6baef2f` → `d7ce40c7` (CORS limitado al dominio de la Cámara); copia duplicada desactivada. Probada antes en copias inactivas. Pendiente: cambio de credencial, revisión de aprendizajes y una búsqueda real de confirmación.
- Acta (2026-12-16): `docs/cira/task0034/ACTA_TASK0034.md`. El propietario confirmó con búsquedas reales que CIRA Test y el sitio de la Cámara responden correctamente. El retiro de la función de aprendizaje se evalúa el 2026-12-17.
- Correo (2026-12-16): la prueba del propietario mostró que el alta manual no enviaba la verificación y que el registro público llega a spam. Corrección `299c47a`: un solo correo tras confirmar la transacción; regresiones para el alta correcta y la revertida; suite 841/841. Staging `3b1ec54` → `299c47a` (workflow `49873047776`), reversión `pre-t34b-3b1ec54`. Verificación del propietario con buzones de prueba: alta manual y registro público **PASS** en envío, recepción y enlace (cuentas 3956–3958; Issue #2 `7781829582`). SPF, DKIM y DMARC pasan. La llegada a no deseados en Hotmail se debe a la regla de remitentes seguros de ese buzón (observación). El SPF del dominio .app no interviene.
- D1 sector principal (2026-12-16, instrucción expresa del propietario): en staging se llenaron 186 empresas sin sector principal desde la hoja actualizada, con las equivalencias aprobadas; quedan 6 sin sector (3 en conflicto con el secundario); el 2026-12-17 esas 3 se alinearon con producción (principal = sector de la hoja, secundario vacío) y quedan 3 sin sector. Producción (2026-12-17, ejecutado por el propietario): 134 empresas llenadas, 438/438 de la hoja coinciden, 0 conflictos; respaldo de 454 filas en tabla; quedan 2 sin sector. Acta §5c; Issue #2 `7818593172`.
- Aprendizajes de n8n (2026-12-17, decisión del propietario): el diccionario de términos no puede absorber las reglas de lugar ni la respuesta sobre el autor. Se retiró la lectura de aprendizajes y las reglas vigentes quedaron fijas en el prompt. Staging `7147cdc4` → `b24b8f8d` y producción `d7ce40c7` → `706c8ca5`, ensayados antes en copias aisladas y con respaldos fuera del repositorio. Pendiente: «faja» en staging (zonas con nombre en el Worker). Acta §5d.
- Retiro de «X» (2026-12-17, decisión de la Cámara): en staging, 15 empresas recibieron como secundario el sector que solo tenían por «X»; se borraron 249 vínculos y 8 servicios, y se regeneraron 406 documentos del buscador (respaldo `/root/backups/x-20261217/`). Producción (ejecutado por el propietario): 246 vínculos en 231 empresas retirados, 11 secundarios aplicados, 0 «X» restantes; respaldos en tablas. Issue #2 `7820511343`. Decisiones de la Cámara registradas en el acta §5f.
- Evidencia del propietario (2026-12-17, Issue #2 `7820719452`): recuperación de contraseña y por RIF PASS parcial con SMTP real (falta el formulario público y confirmar el cambio); propuesta → CIRA 5/5 con mediana 0,45 s en entorno aislado; PostgreSQL junto a Laravel ahorra 0,8–1,9 s por pantalla (decisión pendiente). Punto 18: CIRA web público en `https://camarapetrolera.org/cira/` (WordPress con Divi). Acta §5f y §6.
- Mediciones con infraestructura temporal (2026-12-17, aprobadas por el propietario). Entorno: clon anonimizado de staging en el VPS, con un rol de solo lectura y TLS; Hyperdrive temporal; vistas previas del Worker; copias de n8n.
  - A/B de CIRA, Supabase frente al VPS (80 consultas por brazo): el nodo del Worker baja 0,12 s de mediana (2,56 → 2,26 s en frío); el total de punta a punta no cambia (≈5,4 s en frío, ≈4,2 s con caché); 63 de 65 pares con iguales parámetros dieron resultados idénticos.
  - Propuesta → tarjeta por el recorrido completo: visible en la primera consulta en 4 de 5 rondas; si la misma consulta se hizo en el último minuto, hasta ~60 s por el caché de Hyperdrive.
  - Todo retirado a las 21:40Z: puerto cerrado, Hyperdrive borrado, copias borradas; Worker en vivo `ad065139`.
  - Acta §5g y §6 n.º 3 y n.º 11; Issue #2 `7821988437`.
- Decisión del propietario (2026-12-18): se acepta el caché de ~60 s. El nuevo encargo es acelerar el flujo y evaluar n8n en el VPS y la búsqueda con cuatro señales. Evaluación sin cambios en vivo: `docs/cira/task0034/EVALUACION_LATENCIA_Y_SENALES.md`.
  - El Worker llamado desde el VPS tarda 0,44 s en frío (p50), frente a 2,56 s llamado desde n8n en Europa.
  - Opciones: A (n8n en el VPS, total estimado ≈2,5–3 s) y B (ubicar el Worker cerca de la base, ≈3,2–3,5 s), frente a 4,85 s de hoy. C (cuatro señales) va en el arnés aislado con benchmark.
  - Pendiente de autorización.
- Pruebas B y C (2026-12-18, autorizadas por el propietario). Se hicieron en Workers temporales aparte, ya borrados; el Worker en vivo sigue en `ad065139`.
  - B (placement `aws:us-west-2`, cerca de la base): Worker en frío 2,51 → 0,68 s; total en n8n en frío 5,79 → 4,79 s; resultados idénticos (67/67).
  - C (cuatro señales): golden 22 → 20 PASS (5 casos peores, 1 mejor), E3 9/9. No se recomienda sin recalibrar las compuertas; rama local `exp/t34-cuatro-senales`, sin publicar.
  - Issue #2 `7839883296`. Siguiente paso: B en vivo, pendiente de autorización.
- Opción B en vivo (2026-12-18, autorizada por el propietario). Worker `ad065139` → `03c3ca97`: mismo código `d836042` con `[placement] region="aws:us-west-2"` (commit local `e33147f`); `cf-placement: remote-SEA`.
  - Prueba de humo en copia aislada: 4/4 con los conteos esperados; Worker en 0,7–1,0 s.
  - Reversión: desplegar sin el bloque `[placement]`. Issue #2 `7840063071`.
- Benchmark repetido con el Worker en vivo `03c3ca97` (2026-12-18, 80 búsquedas ficticias, 0 errores). Medianas: total 4,17 s en frío y 4,05 s con caché (antes 5,34–5,79 s y 4,17–4,50 s); Worker 0,74/0,50 s; modelo OpenAI 1,97/1,81 s, ya fuera del pico de la prueba de humo, aunque por encima de 1,50 s del 17-dic. Detalle en `EVALUACION_LATENCIA_Y_SENALES.md` §8.1. Issue #2 `7846812273`.
