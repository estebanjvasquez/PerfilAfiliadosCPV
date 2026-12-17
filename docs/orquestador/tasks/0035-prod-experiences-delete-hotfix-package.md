# TASK-0035 — Paquete de hotfix para producción: eliminar/editar «Experiencia relevante»

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → ~~IN_PROGRESS~~ → **READY_FOR_REVIEW — SIN MERGE NI DEPLOY** (2026-12-17) |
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

## Hallazgos fuera del alcance (sin asignar)

- El completado de «Experiencia relevante» se calcula por la existencia de la fila `experiences`, no por su contenido. Al
  eliminar la última experiencia, la empresa sigue en 100 %. Esto pasa en `main` y en staging no se verificó.
- Mientras el defecto estuvo en producción, cada edición pudo agregar una entrada con clave numérica en vez de reemplazar
  la original (duplicados). El runbook trae la consulta de solo lectura para inventariarlos.

## Siguiente

Revisión del propietario. Merge a `main` y despliegue solo con su autorización expresa (runbook §4). STOP.
