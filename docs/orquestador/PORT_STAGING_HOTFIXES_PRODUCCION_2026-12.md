# Para el agente de staging: *hotfixes* de producción de diciembre de 2026 que faltan en staging

**Fecha:** 2026-12-18. **Para:** el agente que trabaja en staging (`feature/upgrade-filament-v3`, Filament v3, Laravel 12,
PostgreSQL, pruebas.camarapetrolera.app).

**Qué es esto:** el contexto de **[TASK-0038](tasks/0038-staging-port-prod-hotfixes.md)**, asignada por el propietario el
2026-12-18. El alcance, lo que autoriza y los gates están en el archivo de la tarea. Hay que hacerlo antes del corte a
producción previsto para el 2027-01-30. Si no, el corte vuelve a llevar los defectos a producción.

## Contexto

Producción (camarapetrolera.app) corre la rama `main`: Filament v2, Laravel 9 y MySQL estricto, desplegada por el
propietario desde cPanel. En diciembre se corrigieron en `main` tres defectos que encontraron usuarios reales. Staging se
revisó en `299c47a`: tiene el primer defecto corregido y le faltan los otros dos.

| Tarea | Defecto en producción | Corrección en `main` | Estado en producción | Staging (`299c47a`) |
|---|---|---|---|---|
| TASK-0035 | Eliminar o editar una «Experiencia relevante» no hacía nada (la clave UUID de la fila virtual se convertía a entero) | `27fb476` (port de `e67c3ca`) | Desplegado, smoke PASS | **Ya corregido** (`ExperiencesRelationManager::buildRow`, `setKeyType('string')`) |
| TASK-0036 | El módulo «Experiencia relevante» marcaba 100 % con solo existir la fila de `experiences`, aunque `exp_year` estuviera vacío | `41aaf9c` | Desplegado, smoke PASS (la empresa 141 pasó a 0 %) | **Falta**: `Empresa::moduleBreakdown()` sigue con `relationHasAny('experiences')` |
| TASK-0037 | **Error 500 al guardar el perfil**: un enlace en «Otros» de más de 20 caracteres fallaba en `VARCHAR(20)` (`1406 Data too long`). Además, la máscara de 20 caracteres cortaba sin avisar los enlaces de redes sociales | `7948982` (con migración) | Corregido; la empresa 141 confirmó el 2026-12-18 que ya no tiene el error | **Falta**: ver abajo |

## TASK-0037 en staging: qué revisar

Archivos que hay que cambiar en staging:
- **Columnas:** `database/migrations/2022_05_31_223828_create_empresas_table.php` crea las seis columnas `*_profile` como
  `string(..., 20)`.
- **Máscaras:** `EditEmpresa.php` (líneas 327 a 335) y `CreateEmpresa.php` (líneas 65 a 69) siguen con
  `->mask('@********************')` en LinkedIn, Twitter, Instagram, Facebook y YouTube. Esa máscara corta los enlaces en 20
  caracteres.
- **«Otros» y el recurso:** `otros_profile` y los campos de `EmpresaResource::form()` no tienen `maxLength`.

En PostgreSQL, un valor de más de 20 caracteres da `value too long for type character varying(20)`. También termina en
error 500.

La corrección de `main` sirve de referencia:
- `App\Filament\Support\EmpresaProfileFields`: un campo de enlace sin máscara y con `maxLength(255)`; el nombre de la
  empresa con `maxLength(100)`.
- La migración `2026_12_17_000001_widen_empresas_profile_link_columns.php`. En MySQL hace `MODIFY` y conserva el juego de
  caracteres y la colación. En otros motores usa `->change()`, que en staging (Laravel 12) funciona de forma nativa.
- La prueba `tests/Unit/EmpresaProfileFieldsTest.php`.

En Filament v3, la API de máscaras y de `maxLength` cambia. Hay que adaptar el código y no copiarlo tal cual.

## Lecciones que aplican a staging

1. **Comprobar el esquema real antes de asumirlo.** En producción, cinco de las seis columnas ya eran `varchar(255)`: alguien
   las había cambiado a mano, fuera de las migraciones. Solo `otros_profile` seguía en 20. Antes de migrar, consultar
   `information_schema.columns` en la base de staging. Esa base viene de otra carga y puede tener su propia deriva.
2. **El `down()` de esa migración baja las seis columnas a 20.** En una base donde ya eran de 255, eso no devuelve el estado
   anterior. No usar `migrate:rollback` de esa migración donde hubo cambios manuales. El `down()` se niega si algún valor
   pasa de 20 caracteres.
3. **Para detectar enlaces cortados por la máscara,** buscar valores de exactamente 20 caracteres. Hay que pedir a esas
   empresas que vuelvan a cargarlos.
4. **El completado de «Experiencia relevante» debe mirar las entradas,** no la fila. Ver `Experience::hasEntries()` y
   `Empresa::hasExperienceEntries()` en `41aaf9c`. Las experiencias viven como entradas dentro del JSON `exp_year` de una
   sola fila por empresa.

## Referencias

- Runbooks:
  - [`../deploy/HOTFIX_PRODUCCION_EXPERIENCIAS_2026-12-17.md`](../deploy/HOTFIX_PRODUCCION_EXPERIENCIAS_2026-12-17.md)
  - [`../deploy/HOTFIX_PRODUCCION_COMPLETADO_EXPERIENCIAS_2026-12-17.md`](../deploy/HOTFIX_PRODUCCION_COMPLETADO_EXPERIENCIAS_2026-12-17.md)
  - [`../deploy/HOTFIX_PRODUCCION_ENLACES_PERFIL_2026-12-17.md`](../deploy/HOTFIX_PRODUCCION_ENLACES_PERFIL_2026-12-17.md)
- Tareas:
  - [`tasks/0035-prod-experiences-delete-hotfix-package.md`](tasks/0035-prod-experiences-delete-hotfix-package.md)
  - [`tasks/0036-prod-experiences-completion-hotfix.md`](tasks/0036-prod-experiences-completion-hotfix.md)
  - [`tasks/0037-prod-profile-link-lengths-hotfix.md`](tasks/0037-prod-profile-link-lengths-hotfix.md)
- Diffs en `main`:
  - `git diff 73853cd..27fb476` (TASK-0035)
  - `git diff 27fb476..41aaf9c` (TASK-0036)
  - `git diff 41aaf9c..7948982` (TASK-0037)
