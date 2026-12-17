# TASK-0036 — Hotfix de producción: completado de «Experiencia relevante», limpieza de la empresa 141 y consulta de duplicados

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → ~~IN_PROGRESS~~ → ~~READY_FOR_REVIEW~~ → ~~MERGED_TO_MAIN~~ → **DEPLOYED — SMOKE PASS** (2026-12-17, verificado por el propietario) |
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

## Addendum 2026-12-17: resultado de la consulta C en producción (propietario)

El propietario ejecutó la consulta de detalle. Hay 5 empresas con claves numéricas. Ninguna edición sobrescribió su
original, así que no hay pérdida de datos: solo sobran entradas. Comparación clave por clave (sin copiar datos de los
afiliados):

| Empresa | Clave numérica | Original | Diferencia | Recomendación |
|---|---|---|---|---|
| 86 | `6856` | `6856a01b-5b5d-46a5-8f9e-e5cb34335238` | La edición solo añade texto a la descripción | Conservar `6856`, quitar el original |
| 560 | `0` | `fec002e3-469c-4081-a83b-98fcbb8e8620` | Idénticas | Quitar `0` |
| 636 | `0` | `a69074d4-5526-4c60-a2da-8dbaa1fec464` | La edición solo añade un encabezado a la descripción | Conservar `0`, quitar el original |
| 508 | `6` | `6cbcca56-4e91-457b-8ca5-8551a6b78e79` | La edición cambia el sector 8 → 6 y deja `services_id` en null | Confirmar con el afiliado antes de borrar |
| 571 | `0` | `af6a1a00-…` / `acc73719-…` (ambos se convertían en 0) | Contenido nuevo (2026). Los originales siguen | Conservar; `prof_tech`/`manpower` atípicos, verificar con el afiliado |

Limpieza propuesta: `JSON_REMOVE` por clave, con guarda `JSON_CONTAINS_PATH` y respaldo previo de `experiences`,
ejecutado por el propietario en phpMyAdmin (sentencias entregadas en el chat). En la tabla de la pestaña los duplicados se
ven iguales (solo año y fechas): el borrado por SQL es más preciso que por la interfaz. El agente no ejecuta escrituras en
producción (sin acceso).

## Addendum 2026-12-17: merge a `main` (autorización expresa del propietario en el chat: «si, haz el merge a main y el push»)

`origin/main` `27fb476` → **`41aaf9c`** por *fast-forward* (push sin force; se verificó antes que `main` seguía en `27fb476`).
Producción sigue en `27fb476` hasta el despliegue del propietario en cPanel (runbook, pasos 3 a 5). Estado:
**MERGED_TO_MAIN — PENDIENTE DE DEPLOY DEL PROPIETARIO**.

## Addendum 2026-12-17: despliegue en producción y smoke (propietario)

El propietario desplegó `main` (`41aaf9c`) desde cPanel y comprobó que la empresa 141, con su fila de `experiences` vacía,
muestra **0 %** en «Experiencia relevante» (antes 100 %): **SMOKE PASS**. La contraprueba (una empresa con experiencias
reales sigue en 100 %) no se reportó. Estado: **DEPLOYED — SMOKE PASS**. La tarea queda cerrada.

Queda en manos del propietario, sin asignar al agente: la limpieza opcional de la empresa 141 (consulta B) y la de
duplicados (86, 560, 636; 508 tras confirmar con el afiliado; 571 a verificar). Queda sin asignar: el port de la corrección a
staging (`feature/upgrade-filament-v3`), necesario antes del corte del 30/01/2027.
