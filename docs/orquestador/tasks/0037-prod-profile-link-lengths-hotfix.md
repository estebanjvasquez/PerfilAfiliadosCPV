# TASK-0037 — Hotfix de producción: error 500 al guardar el perfil con un enlace largo («Otros» y redes sociales)

| Campo | Valor |
|---|---|
| Estado | ~~ASSIGNED~~ → ~~IN_PROGRESS~~ → ~~READY_FOR_REVIEW~~ (2026-12-17) → ~~MERGED A `main`~~ (2026-12-18: el propietario autorizó en el chat «si, haz el merge y push»; *fast-forward* `41aaf9c` → `7948982`, push a GitHub) → **EN PRODUCCIÓN — SMOKE PASS** (cPanel: último SHA desplegado `7948982b90ed8acb40c9448860dc9156867918c9`, 18/12/2026 12:47:16; el propietario informó que la empresa 141 confirma que ya no tiene el error 500. En la comprobación previa, solo `otros_profile` estaba en 20; las otras cinco ya eran 255) |
| Fuente | Chat de Claude Code, 2026-12-17. El propietario reportó que el usuario de la empresa 141 recibe un error 500 al guardar su perfil. Se diagnosticó con el `laravel.log` de producción que aportó el propietario (`1406 Data too long for column 'otros_profile'`). El propietario aprobó preparar el paquete («si»). No hay comentario del Issue #2 asignado: este archivo es la referencia versionada |
| Antecedentes | TASK-0035 y TASK-0036 (cerradas, en producción) |
| Autoriza | Rama desde `main` con migración, formularios y prueba; push de la rama; pruebas en contenedores locales desechables |
| No autoriza (gates) | Merge a `main`, despliegue en cPanel, cambios en el `.env` de producción, staging |

## Resultado

- Rama `hotfix/prod-profile-link-lengths` sobre `main` `41aaf9c`: fails-before `f1f22c6`, corrección `7948982`.
- La migración ensancha las seis columnas `*_profile` a `VARCHAR(255)` y conserva el juego de caracteres, la colación y el
  NULL; el rollback está protegido. Los formularios quedan sin máscara de 20 y con el límite de la columna; el nombre, con 100.
- Pruebas: unitarias OK (11 tests); sin la corrección, la prueba nueva falla 3/3. Migración probada en MySQL 8.0.46 y MariaDB
  10.6.28 en modo estricto: antes falla como en producción, después cabe, datos intactos, rollback protegido y ciclo repetible.
- Runbook con comprobación previa, despliegue, smoke, reversión y otros hallazgos:
  [`../../deploy/HOTFIX_PRODUCCION_ENLACES_PERFIL_2026-12-17.md`](../../deploy/HOTFIX_PRODUCCION_ENLACES_PERFIL_2026-12-17.md).

## Hallazgos fuera del alcance (sin asignar)

`APP_ENV=local` en producción; un PDF agota la memoria de PHP (128 MB, mPDF); staging tiene el mismo defecto; `/form` con
`dd()` sigue publicado en producción (F-04); las migraciones de `main` no construyen una base desde cero (`empresas` →
`cities`); el país de los clientes sobrescribe `empresas.country_id`; los campos deshabilitados para afiliados (RIF, sector
principal) se siguen guardando en Filament v2; los archivos `error_log` versionados se copian a producción en cada
despliegue.

## Siguiente

Cerrada en producción. Port a staging asignado como [TASK-0038](0038-staging-port-prod-hotfixes.md); el contexto está en
[`../PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md`](../PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md).
