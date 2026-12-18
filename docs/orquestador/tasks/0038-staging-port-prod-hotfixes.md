# TASK-0038 — Staging: port de los *hotfixes* de producción de diciembre (completado de «Experiencia relevante» y enlaces del perfil)

| Campo | Valor |
|---|---|
| Estado | **DEPLOYED en staging, smoke PASS** (2026-12-18). `feature/upgrade-filament-v3` `299c47a` → `babdc20`, workflow `50348821304`, migración a 255 en el batch 68. Acta y despliegue al final |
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

## Acta de ejecución (2026-12-18) — READY_FOR_REVIEW

**Rama:** `fix/staging-port-prod-hotfixes`, creada desde `origin/feature/upgrade-filament-v3` @ `299c47a`. Se comprobó que seguía siendo el HEAD. La rama está publicada; no se integró ni se desplegó.

| Commit | Contenido |
|---|---|
| `c2da48c` | Pruebas que fallan antes y el preflight de solo lectura (`docs/deploy/preflight_task_0038.sql`) |
| `b4327c5` | Las pruebas de guardado completan `status_id`, que el formulario exige |
| `a4b0e4b` | Prueba: el porcentaje guardado sigue al cálculo cuando la fila de experiencias queda vacía |
| `b889b65` | **Corrección** (A + B) y migración |
| `babdc20` | Ensayo de la migración en PostgreSQL |

### C. Preflight de solo lectura en la BD de staging

Se ejecutó con `run_readonly_preflight.php`: transacción READ ONLY y ROLLBACK, a las 16:45Z. Resultado `COMPATIBLE`, código 0.

| Bloque | Resultado |
|---|---|
| P2 tipos | Las seis columnas `*_profile` son `character varying(20)` y admiten NULL. **No hay deriva**, a diferencia de producción |
| P3 `name` | `character varying(100)` |
| P4 y P5 vistas | 0 dependencias, ni en `information_schema` ni en el catálogo (incluye las materializadas) |
| P6 enlaces de 20 | 27 de 407 empresas tienen al menos un enlace de exactamente 20 caracteres: LinkedIn 18, Instagram 14, Facebook 11, YouTube 5, Twitter 2, Otros 0. Ningún valor pasa de 20 |
| P7 migración | No está registrada. La última registrada es `2026_12_07_140100` |
| P8 experiencias | `exp_year` es `json`, en 95 filas y 95 empresas. **1 empresa** tiene la fila vacía sin «no aplica» y pasará de 100 % a 0 % en el módulo |

### Corrección

**A. Experiencias.**
- Se agregaron `Experience::hasEntries()` y `Empresa::hasExperienceEntries()`. `moduleBreakdown()` usa `hasExperienceEntries()` en lugar de `relationHasAny('experiences')`.
- **Diferencia con `main`:** en staging, `withCompletionData()` cargaba `experiences:id,empresa_id`. Ahora también carga `exp_year`; sin él, los reportes y Gerencia darían 0 % a todas las empresas.
- No hay otros sitios que calculen este módulo. El caché `completion_percentage` se recalcula con `EmpresaCompletionObserver` al guardar la fila, y la reconciliación de cada 15 minutos corrige el de la empresa de P8.

**B. Enlaces.**
- `App\Filament\Support\EmpresaProfileFields` es el mismo que en `main`; ya usaba la API de Filament v3.
- Las seis columnas de enlaces quedan sin máscara y con `maxLength(255)` en alta, edición y `EmpresaResource`. «Nombre de la empresa» tiene `maxLength(100)` en los tres.
- La migración `2026_12_17_000001_widen_empresas_profile_link_columns.php` es **idéntica** a la de `main` `7948982`; `git diff` está vacío. No choca con las migraciones de staging. Su `down()` baja a 20, que en staging es el estado real según P2.

### Pruebas (runner aislado, PHP 8.2.35, PostgreSQL)

| SHA | Alcance | Resultado |
|---|---|---|
| `b4327c5` (antes) | Filtro de las 3 clases nuevas | **RED como se esperaba:** 12 pruebas, 9 errores y 3 fallos. Guardar un enlace largo reproduce el error de producción en PostgreSQL: `value too long for type character varying(20)`. La fila vacía da 100 %. La máscara es `@********************` |
| `b889b65` | Suite completa | **GREEN:** `OK (853 tests, 9213 assertions)` |
| `babdc20` | Suite completa con el ensayo | **GREEN:** `OK (855 tests, 9220 assertions)` |

En las tres corridas, staging respondió 200 antes y después, y no quedó ningún contenedor `cpvtest-*`.

### Ensayo de la migración

`tests/Feature/WidenProfileLinkColumnsMigrationTest.php` corre sobre la base aislada del runner, construida con las migraciones de staging. El DDL de PostgreSQL es transaccional y se deshace al terminar.

| Paso | Resultado |
|---|---|
| Después de `migrate` | Seis columnas `character varying(255)`, que admiten NULL |
| `down()` | Vuelven a `character varying(20)` |
| `up()` y `up()` otra vez | Vuelven a 255; aplicarla dos veces no cambia nada |
| `down()` con un enlace de 53 caracteres | Se niega con «1 empresa(s)…»; las columnas y el dato no cambian |

### Observaciones fuera de alcance (no se cambiaron)

- `CreateEmpresa` sigue con `->mask('http://**********************************')` en `website`. Puede cortar direcciones largas en el alta. En la edición ya está corregido.
- `GerenciaMetrics` cuenta como «proyectos» las filas de `experiences`, que son una por empresa, y no las entradas.
- Las 27 empresas de P6 probablemente tienen enlaces cortados por la máscara. Corregirlos es un cambio de datos de afiliados y queda para el propietario.

### Gates pendientes (requieren autorización expresa del propietario)

1. Integrar `fix/staging-port-prod-hotfixes` en `feature/upgrade-filament-v3`.
2. Desplegar en staging. Incluye `migrate --force` (DDL sobre la BD compartida, a 255), respaldo, SHA y workflow, y smoke con una empresa de prueba: guardar un enlace largo y comprobar el completado de experiencias.

**Estado: READY_FOR_REVIEW. STOP.**

## Despliegue en staging (2026-12-18, autorizado por el propietario en el chat: «si, integra y despliega en staging») — DEPLOYED, smoke PASS

| Paso | Resultado |
|---|---|
| Respaldo | `/root/backups/t38-20261218T172310Z`, con permisos 700/600 y fuera de git: `.env`, imagen `perfilafiliados-app:pre-t38-299c47a` (`467d060704c4`), `pg_dump -Fc -n public` (21,5 MB, 1181 entradas, 0 errores) y `pg_dump -Fc -t public.empresas`, con sha256. Antes del despliegue: columnas en `varchar(20)`, migraciones `67 140` (batch y total) y 407 empresas |
| Integración | Avance directo de `feature/upgrade-filament-v3`: `299c47a` → **`babdc20`**. Sin commit de merge ni *force-push* |
| Workflow | `Deploy a Contabo` run `50348821304`, **success**, de 17:23:42Z a 17:24:53Z |
| Servidor | HEAD `babdc20`; imagen nueva `8281a0de9bca`; sin mantenimiento; 0 errores en `laravel.log` |
| Migración | `2026_12_17_000001_widen_empresas_profile_link_columns` en el batch 68 (`68 141`); 0 pendientes; seis columnas `character varying(255)` que admiten NULL; siguen las 407 empresas |
| Rutas | `/`, `/admin/login` y `/admin/register` responden 200 |
| Smoke | Empresa de prueba «ZZZ» dentro de una transacción que siempre se revierte. Resultado: **7/7 PASS** (detalle abajo) |

Detalle del smoke:
- Guardó un enlace de 53 caracteres en «Otros» y uno largo en LinkedIn.
- Experiencias: 0 % sin fila, 0 % con la fila vacía y 100 % con una entrada, tanto para una empresa como en bloque.
- El caché de completado sigue al cálculo.
- El campo queda sin máscara y con un máximo de 255.
- Hay 1 empresa real con fila de experiencias y el módulo en 0, como anticipaba P8. Su `completion_percentage` lo corrige la reconciliación programada de cada 15 minutos.
- Después del ROLLBACK quedan 0 empresas de prueba.

**Reversión**
- **R1, inmediata:** en el servidor, `git reset --hard 299c47a`; retag de `pre-t38-299c47a` a `latest`; `docker compose up -d`; `config:cache` y `view:cache`; reload de nginx.
- **Columnas:** pueden quedarse en 255, porque el código anterior funciona igual con columnas anchas. Si hiciera falta bajarlas, la migración tiene un `down()` que se niega cuando un enlace pasa de 20 caracteres.
- **R2, persistente:** `git revert` de `299c47a..babdc20` empujado a la rama, sin *force-push*.

**Pendientes del propietario (datos de afiliados, fuera del alcance):** pedir a las 27 empresas de P6 que vuelvan a cargar los enlaces que la máscara cortó. Las observaciones fuera de alcance del acta siguen abiertas.

Registro: Issue #2 `7848189937`.

**Estado: DEPLOYED en staging, smoke PASS. STOP.**
