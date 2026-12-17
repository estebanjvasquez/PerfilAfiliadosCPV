# TASK-0036 — Hotfix de producción: completado de «Experiencia relevante», limpieza de la empresa 141 y consulta de duplicados

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → ~~IN_PROGRESS~~ → **READY_FOR_REVIEW — SIN MERGE NI DEPLOY** (2026-12-17) |
| Fuente | Instrucción del propietario en el chat de Claude Code, 2026-12-17: «ejecuta el paso 6 para empresa 141 y corrige el defecto de general completion relacionado con experiencias relevantes tambien dame el query para verificar los posibles duplicados». No hay comentario del Issue #2 asignado: este archivo es la referencia versionada |
| Antecedente | TASK-0035 (cerrada: `27fb476` en producción, smoke PASS) |
| Autoriza | Corregir el defecto en una rama desde `main` con prueba de regresión, push de esa rama y dar las consultas |
| No autoriza (gates) | Merge a `main` y despliegue en cPanel, cada uno con autorización expresa; staging |

## Resultado

- **Paso 6 (empresa 141): no ejecutado por el agente.** No hay acceso a la base MySQL de producción desde esta máquina: el
  almacén de accesos solo cubre PostgreSQL de staging, Cloudflare, n8n y GitHub. Se entrega la consulta B del runbook para
  phpMyAdmin.
- Corrección en `hotfix/prod-experiences-completion`: fails-before `09ea8b5`, corrección `41aaf9c`, sobre `main` `27fb476`.
  `tests/Unit` OK (8 tests, 16 assertions); sin la corrección, la prueba nueva falla 4/4.
- Consultas de impacto (A), limpieza (B) y duplicados (C), más los pasos de despliegue, smoke y reversión:
  [`../../deploy/HOTFIX_PRODUCCION_COMPLETADO_EXPERIENCIAS_2026-12-17.md`](../../deploy/HOTFIX_PRODUCCION_COMPLETADO_EXPERIENCIAS_2026-12-17.md).

## Fuera del alcance (sin asignar)

- **Staging tiene el mismo defecto** (`feature/upgrade-filament-v3`, `relationHasAny('experiences')` en `moduleBreakdown()`).
  Si no se corrige, el corte del 30/01/2027 lo vuelve a llevar a producción. Requiere un port aparte, con el runner aislado.
- `app/Exports/EmpresaResource.php` usa el mismo criterio por fila, pero Composer omite ese archivo (PSR-4) y no se carga.

## Siguiente

Revisión del propietario. Merge a `main` y despliegue solo con su autorización expresa. STOP.
