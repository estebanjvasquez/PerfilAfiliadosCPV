# TASK-0035 — Paquete de hotfix para producción: eliminar/editar «Experiencia relevante»

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → ~~IN_PROGRESS~~ → ~~READY_FOR_REVIEW~~ → **MERGED_TO_MAIN (`27fb476`) — PENDIENTE DE DEPLOY DEL PROPIETARIO** (2026-12-17) |
| Fuente | Instrucción del propietario en el chat de Claude Code, 2026-12-17: «prepara el paquete para llevar e67c3ca a produccion». Antecedente en el mismo chat: el propietario reportó con un HAR de producción que eliminar una experiencia de prueba (empresa 141) no da error pero no la borra, y se diagnosticó como el defecto que corrige `e67c3ca`. No hay comentario del Issue #2 asignado: este archivo es la referencia versionada |
| Relación | No cambia TASK-0034 (que excluye producción y `main`) ni ninguna tarea anterior |
| Autoriza | Preparar el paquete: rama desde `origin/main` en un worktree aislado, port de `e67c3ca`, prueba de regresión, push de la rama del hotfix, runbook y documentación |
| No autoriza | Merge a `main`, despliegue en producción (cPanel), escrituras en la BD de producción (incluida la limpieza de la empresa 141), cambios en staging, n8n o Worker |

## Resultado

- Rama `hotfix/prod-experiences-string-key`, base `origin/main` `73853cd`: fails-before `721c3ac`, corrección `27fb476`.
- Pruebas: sin la corrección, 3/3 fallan y reproducen producción (clave `'590067'`); con la corrección, `tests/Unit` OK
  (4 tests, 10 assertions). `Feature/ExampleTest` falla igual con y sin la corrección por falta de `APP_KEY` en el worktree.
- Runbook del propietario, con respaldo, merge, cPanel, smoke, residuo de la empresa 141, inventario de solo lectura y
  reversión: [`../../deploy/HOTFIX_PRODUCCION_EXPERIENCIAS_2026-12-17.md`](../../deploy/HOTFIX_PRODUCCION_EXPERIENCIAS_2026-12-17.md).

## Addendum 2026-12-17: paso 2 del runbook confirmado por el propietario

cPanel → Git Version Control: rama activa `main`, HEAD `73853cd4fb978649d27360635bbcf9ca7dd5f6b4` (09/09/2026 22:03:39).
Es la misma base del hotfix, así que el despliegue lleva solo `721c3ac` y `27fb476`; `73853cd` ya está en producción. El
merge a `main` será *fast-forward*.

## Hallazgos fuera del alcance (sin asignar)

- El completado de «Experiencia relevante» se calcula por la existencia de la fila `experiences`, no por su contenido. Al
  eliminar la última experiencia, la empresa sigue en 100 %. Esto pasa en `main` y en staging no se verificó.
- Mientras el defecto estuvo en producción, cada edición pudo agregar una entrada con clave numérica en vez de reemplazar
  la original (duplicados). El runbook trae la consulta de solo lectura para inventariarlos.

## Siguiente

Revisión del propietario. Merge a `main` y despliegue solo con su autorización expresa (runbook §4). STOP.

## Addendum 2026-12-17: merge a `main` (autorización expresa del propietario en el chat: «si, haz el merge a main y el push»)

`origin/main` `73853cd` → **`27fb476`** por *fast-forward* (push sin force; se verificó antes que `main` seguía en `73853cd`).
Ningún workflow despliega `main`: producción sigue en `73853cd` hasta que el propietario haga el respaldo (runbook §3) y,
en cPanel, «Update from Remote» + «Deploy HEAD Commit» (§4). Después: smoke (§5) y, opcional, residuo de la empresa 141 (§6).
Estado: **MERGED_TO_MAIN — PENDIENTE DE DEPLOY DEL PROPIETARIO**.
