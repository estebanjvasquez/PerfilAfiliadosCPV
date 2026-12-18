# TASK-0038 — Staging: port de los *hotfixes* de producción de diciembre (completado de «Experiencia relevante» y enlaces del perfil)

| Campo | Valor |
|---|---|
| Estado | **ASSIGNED** (2026-12-18) |
| Fuente | Chat de Claude Code, 2026-12-18. Instrucción del propietario: «deja listo para que el agente de staging pueda iniciar la tarea». No hay comentario del Issue #2 asignado: este archivo es la referencia versionada |
| Contexto | [`../PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md`](../PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md): qué se corrigió en producción, el estado de staging y las lecciones aprendidas |
| Base | `origin/feature/upgrade-filament-v3` @ `299c47a` (= staging, revisado el 2026-12-18). Antes de empezar, comprobar que sigue siendo el HEAD |
| Relación | TASK-0034 sigue abierta. Su alcance excluye el DDL, así que este port va en una tarea aparte. Hay que hacerlo antes del corte del 2027-01-30 |
| Autoriza | Rama nueva desde la base. Pruebas que fallan antes y corrección. Migración, solo como código. Suite en el runner aislado. Push de la rama. **Lecturas** del esquema de la BD de staging (preflight, abajo). Ensayo de la migración en una copia aislada |
| No autoriza (gates) | Integrar en `feature/upgrade-filament-v3`. Desplegar en staging. Ejecutar la migración en la BD de staging, que es DDL sobre la BD compartida. Producción y `main`. Datos de afiliados (por ejemplo, completar los enlaces cortados). Cambios en n8n o en el Worker. Cada gate requiere la autorización expresa del propietario |

## Producción, como referencia (ya cerrada)

| Tarea | En `main` | Producción |
|---|---|---|
| TASK-0035: eliminar o editar «Experiencia relevante» | `27fb476` | Desplegado, smoke PASS. **Staging ya lo tiene** |
| TASK-0036: completado por entradas, no por la fila | `41aaf9c` | Desplegado, smoke PASS |
| TASK-0037: enlaces del perfil (error 500) | `7948982` | Desplegado: cPanel muestra «Último SHA desplegado `7948982b90ed8acb40c9448860dc9156867918c9`» el 18/12/2026 a las 12:47:16, hora de cPanel. La empresa 141 confirmó que ya no tiene el error 500 |

## Alcance

### A. Completado de «Experiencia relevante» (port de TASK-0036)

- **El defecto:** `app/Models/Empresa.php` (línea 433 en `299c47a`) marca 100 % con
  `$this->relationHasAny('experiences')`, aunque `exp_year` (un JSON en una sola fila por empresa) esté vacío.
- **La corrección:** la misma que en `main` `41aaf9c`. `Experience::hasEntries()` (`! empty($this->exp_year)`) y
  `Empresa::hasExperienceEntries()`; el módulo da 100 % solo con alguna entrada o con la marca «no aplica».
- **Antes de cambiarlo:** buscar en staging otros sitios que calculen el completado de experiencias, por ejemplo
  `EmpresaModuleStatus`, informes o vistas. En `main` solo existía `moduleBreakdown()`.
- **La prueba:** `tests/Unit/ExperienceCompletionTest.php` de `main` sirve de referencia. Debe fallar antes de la corrección.

### B. Enlaces del perfil (port de TASK-0037)

Cómo está staging en `299c47a`:
- `EditEmpresa.php` (líneas 327 a 335) y `CreateEmpresa.php` (líneas 65 a 69): `->mask('@********************')` en
  LinkedIn, Twitter, Instagram, Facebook y YouTube. La máscara corta los enlaces en 20 caracteres.
- `otros_profile`: no tiene límite.
- `EmpresaResource::form()`: los seis campos no tienen `maxLength`.
- La migración de creación deja las seis columnas `*_profile` en `string(..., 20)`.
- «Nombre de la empresa»: no tiene `maxLength` y su columna es de 100.

La corrección, adaptando la de `main` `7948982` a Filament v3:
- un campo de enlace común sin máscara y con `maxLength(255)`;
- «Nombre de la empresa» con `maxLength(100)`;
- una migración que ensanche las seis columnas a 255;
- la prueba que falla antes, como `tests/Unit/EmpresaProfileFieldsTest.php`.

Si la migración se reutiliza, conviene revisar dos cosas:
- **Fecha del nombre:** que no choque con migraciones de staging.
- **Rama no MySQL:** usa `->change()`, que en Laravel 12 funciona de forma nativa.

Si en staging ya hay columnas en 255 (ver el preflight), su `down()` no debe llevarlas a 20.

`CompanyDossier` solo muestra los valores, así que mostrar un enlace completo no cambia su lógica.

### C. Preflight de solo lectura en la BD de staging (antes de proponer la migración)

```sql
-- Tipos reales: en producción había deriva. Cinco columnas ya eran 255 y solo otros_profile seguía en 20
SELECT column_name, data_type, character_maximum_length, is_nullable
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'empresas' AND column_name LIKE '%\_profile'
ORDER BY ordinal_position;

-- En PostgreSQL, ALTER COLUMN TYPE falla si una vista depende de la columna. Ninguna migración define vistas
-- con estas columnas, pero puede haberlas creadas a mano (CIRA u otras)
SELECT DISTINCT view_schema, view_name, column_name
FROM information_schema.view_column_usage
WHERE table_name = 'empresas' AND column_name LIKE '%\_profile';

-- Enlaces cortados por la máscara: valores de exactamente 20 caracteres
SELECT count(*) FROM empresas
WHERE char_length(linkedin_profile) = 20 OR char_length(twitter_profile) = 20 OR char_length(instagram_profile) = 20
   OR char_length(facebook_profile) = 20 OR char_length(youtube_profile) = 20;
```

Si alguna vista depende de las columnas, no tocarla. Documentarla y proponer el orden: quitar la vista, alterar y recrearla.
Esa propuesta necesita su propio gate.

## Entregable y STOP

- **Lo que se entrega:**
  - la rama con los commits de las pruebas que fallan antes y de la corrección;
  - la suite completa en el runner aislado;
  - el ensayo de la migración en una copia aislada de la BD, con los tipos antes y después y la reversión;
  - el resultado del preflight.
- **Cierre:** un acta en este archivo y un bloque en `current_task.md`. Luego **READY_FOR_REVIEW** y STOP. Integrar y
  desplegar en staging requiere la autorización expresa del propietario. Por la migración, eso incluye respaldo, `SHA` y
  workflow, y smoke en staging con una empresa de prueba.
