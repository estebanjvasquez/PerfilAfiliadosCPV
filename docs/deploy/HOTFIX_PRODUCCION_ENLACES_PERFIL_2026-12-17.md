# Hotfix de producción: error 500 al guardar el perfil con un enlace largo (TASK-0037)

**Paquete preparado:** 2026-12-17. **Estado:** **merge a `main` hecho el 2026-12-18** con autorización del propietario
(*fast-forward* `41aaf9c` → `7948982`, push a GitHub). **En producción, smoke PASS:** el 2026-12-18 la empresa 141
confirmó que ya no tiene el error 500. Port a staging:
[`../orquestador/PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md`](../orquestador/PORT_STAGING_HOTFIXES_PRODUCCION_2026-12.md). Trae una
**migración**: el despliegue de cPanel la aplica con `php artisan migrate --force`.

## Causa (confirmada con `laravel.log` de producción)

```
[2026-12-17 19:42:58] local.ERROR: SQLSTATE[22001]: ... 1406 Data too long for column 'otros_profile' ...
update `empresas` set `phone` = ..., `linkedin_profile` = https://www.linkedin,
`otros_profile` = https://whatsapp.com/channel/0029Vb9AVKZAInPoIh7xCI0c ... where `id` = 141
```

`otros_profile` es `VARCHAR(20)` y el formulario no le ponía límite: el enlace de 53 caracteres hizo fallar el `UPDATE` en
MySQL estricto y no se guardó nada. LinkedIn, Twitter, Instagram, Facebook y YouTube tenían una máscara de 20 caracteres
que **corta los enlaces sin avisar** (`https://www.linkedin`). Afecta a cualquier empresa y a cualquier usuario.

## Contenido del paquete

| Elemento | Valor |
|---|---|
| Rama | `hotfix/prod-profile-link-lengths` |
| Base | `origin/main` `41aaf9c2b1a750b6b4fc7f47e23eae83963cfc2e` (producción tras TASK-0036) |
| Prueba que falla antes (fails-before) | `f1f22c6` |
| Corrección | `7948982b90ed8acb40c9448860dc9156867918c9` |
| Migración | `database/migrations/2026_12_17_000001_widen_empresas_profile_link_columns.php`: las seis columnas `*_profile` pasan de `VARCHAR(20)` a `VARCHAR(255)` con `MODIFY`; conserva el juego de caracteres, la colación y el NULL de cada columna, leídos de `information_schema`. No toca datos |
| Formularios | `EditEmpresa`, `CreateEmpresa` y `EmpresaResource::form()`: enlaces sin máscara y con `maxLength(255)` (`App\Filament\Support\EmpresaProfileFields`); «Nombre de la empresa» con `maxLength(100)` |
| Sin cambios | `composer.lock`, `.cpanel.yml`, «Website» (sigue con su máscara de 32) |

### Pruebas

- Unitarias (worktree aislado, PHP 8.2, dependencias de `main`): sin la corrección, la prueba nueva falla 3/3; con la
  corrección, `tests/Unit` da **OK (11 tests, 38 assertions)**.
- Migración en contenedores desechables con modo estricto: **MySQL 8.0.46** y **MariaDB 10.6.28**. Se crea `empresas` con sus
  migraciones reales y una empresa con enlaces de 20 caracteres. Resultados:
  1. Antes de migrar, el enlace de 53 caracteres falla con `1406 Data too long`: el error de producción.
  2. La migración deja las seis columnas en `varchar(255)`, con el mismo `utf8mb4`/`utf8mb4_unicode_ci`, `NULL` y default, y los datos intactos.
  3. El enlace de 53 caracteres ahora se guarda.
  4. El rollback con un valor de más de 20 caracteres **se niega** y deja las columnas en 255.
  5. Con valores de 20 caracteres o menos, el rollback vuelve a 20 y se puede migrar de nuevo.
- Hallazgo de la prueba: las migraciones de `main` no construyen una base desde cero, porque `empresas` referencia `cities`
  antes de que exista. No afecta a este despliegue (producción ya tiene el esquema), pero sí a cualquier reconstrucción.

## Pasos para el propietario

1. Revisar el diff: `git diff 41aaf9c..7948982`.
2. Comprobación previa (solo lectura, phpMyAdmin). Se esperan 6 filas `varchar(20)`:
   ```sql
   SELECT COLUMN_NAME, COLUMN_TYPE, CHARACTER_SET_NAME, COLLATION_NAME, IS_NULLABLE
   FROM information_schema.COLUMNS
   WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'empresas' AND COLUMN_NAME LIKE '%\_profile'
   ORDER BY ORDINAL_POSITION;
   ```
3. Respaldar la tabla `empresas` (phpMyAdmin → Exportar).
4. ~~Merge a `main` (*fast-forward* de `41aaf9c` a `7948982`)~~ (hecho el 2026-12-18) y, en cPanel, «Update from Remote» + «Deploy HEAD Commit». En el log,
   `migrate --force` debe mostrar **una sola** migración: `2026_12_17_000001_widen_empresas_profile_link_columns`.
5. Repetir la consulta del paso 2: 6 filas `varchar(255)`, con el mismo juego de caracteres y la misma colación.
6. Smoke: en la empresa 141, paso «Datos de contacto», poner el enlace de WhatsApp en «Otros» y un enlace completo de
   LinkedIn, y guardar. Debe guardar sin error y los enlaces deben quedar completos. Pedir después al usuario de la empresa
   que repita su cambio de teléfono, que se perdió con el error.

### Resultado real de la comprobación previa (propietario, 2026-12-18)

- **Columnas:** producción **no** coincide con las migraciones. `linkedin_profile`, `twitter_profile`, `instagram_profile`,
  `facebook_profile` y `youtube_profile` ya son `varchar(255)`: alguien las cambió a mano fuera de las migraciones. Solo
  `otros_profile` sigue en `varchar(20)`. Las seis columnas son `utf8mb4` / `utf8mb4_unicode_ci` y admiten `NULL`.
- **Selección de base en phpMyAdmin:** `DATABASE()` devolvió `information_schema`, así que la consulta con `DATABASE()` sale
  vacía. Hay que poner el nombre de la base como literal y seleccionar la base de la aplicación antes de ejecutar cualquier
  `ALTER`.
- **La migración:** deja el mismo estado final. Para las cinco columnas que ya están en 255 no cambia nada; solo ensancha
  `otros_profile`.
- **Los enlaces cortados:** con las columnas de redes sociales ya en 255, los enlaces a 20 caracteres (por ejemplo
  `https://www.linkedin`) los cortaba solo la máscara del formulario. La corrección del formulario sigue siendo necesaria.
- **Reversión:** **no usar** `migrate:rollback` de esta migración en producción. Su `down()` llevaría las seis columnas a 20,
  también las cinco que en producción ya eran de 255. Si alguna vez hiciera falta revertir, devolver a 20 solo
  `otros_profile`, y solo si ningún valor pasa de 20 caracteres.

SQL mínimo para producción, con la base de la aplicación seleccionada. Este cambio y el registro en `migrations` bastan:
```sql
ALTER TABLE `empresas`
  MODIFY `otros_profile` VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_17_000001_widen_empresas_profile_link_columns', MAX(`batch`) + 1
FROM `migrations`
HAVING SUM(`migration` = '2026_12_17_000001_widen_empresas_profile_link_columns') = 0;
```

## SQL manual equivalente a la migración (opcional)

Solo si se prefiere aplicar el cambio a mano en phpMyAdmin en lugar de dejarlo al `migrate --force` del despliegue. Debe ejecutarse
**antes** de desplegar, después del respaldo del paso 3. El código anterior funciona igual con las columnas anchas.

- **Juego de caracteres y colación:** usar los que muestre la comprobación del paso 2. Abajo van `utf8mb4` y
  `utf8mb4_unicode_ci`, los de `config/database.php`.
- **Registro en `migrations`:** el `INSERT` registra la migración en el lote siguiente, para que el despliegue no la repita.
  Repetirla tampoco haría daño. Si la migración ya está registrada, el `INSERT` no inserta nada.

Probado el 2026-12-18 en un MySQL 8.0 desechable en modo estricto:
- antes del cambio, el `UPDATE` con el enlace de 53 caracteres da 1406;
- después del cambio, las seis columnas quedan en `varchar(255)`, `utf8mb4_unicode_ci`, `NULL`, los datos quedan intactos y el
  enlace de 53 caracteres se guarda;
- ejecutado dos veces, la migración queda registrada una sola vez.

```sql
ALTER TABLE `empresas`
  MODIFY `linkedin_profile`  VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `twitter_profile`   VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `instagram_profile` VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `facebook_profile`  VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `youtube_profile`   VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `otros_profile`     VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_17_000001_widen_empresas_profile_link_columns', MAX(`batch`) + 1
FROM `migrations`
HAVING SUM(`migration` = '2026_12_17_000001_widen_empresas_profile_link_columns') = 0;
```

Reversión manual, solo si la primera consulta da 0. Si da más de 0, alguna empresa ya guardó un enlace largo y volver a 20
fallaría en modo estricto:
```sql
SELECT COUNT(*) FROM empresas
WHERE CHAR_LENGTH(linkedin_profile) > 20 OR CHAR_LENGTH(twitter_profile) > 20 OR CHAR_LENGTH(instagram_profile) > 20
   OR CHAR_LENGTH(facebook_profile) > 20 OR CHAR_LENGTH(youtube_profile) > 20 OR CHAR_LENGTH(otros_profile) > 20;

ALTER TABLE `empresas`
  MODIFY `linkedin_profile`  VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `twitter_profile`   VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `instagram_profile` VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `facebook_profile`  VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `youtube_profile`   VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL,
  MODIFY `otros_profile`     VARCHAR(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NULL;
DELETE FROM `migrations` WHERE `migration` = '2026_12_17_000001_widen_empresas_profile_link_columns';
```

## Después del despliegue (opcional, solo lectura)

Enlaces cortados por la máscara antigua (exactamente 20 caracteres): conviene pedir a esas empresas que los vuelvan a cargar.
```sql
SELECT id, name, linkedin_profile, twitter_profile, instagram_profile, facebook_profile, youtube_profile
FROM empresas
WHERE CHAR_LENGTH(linkedin_profile) = 20 OR CHAR_LENGTH(twitter_profile) = 20 OR CHAR_LENGTH(instagram_profile) = 20
   OR CHAR_LENGTH(facebook_profile) = 20 OR CHAR_LENGTH(youtube_profile) = 20;
```

## Reversión

- **Código:** `git revert --no-edit 7948982 f1f22c6`, push a `main` y desplegar de nuevo. Las columnas anchas no afectan al código
  anterior, así que **no hace falta revertir la migración**.
- **Migración, solo si se quisiera:** `php artisan migrate:rollback --step=1` por SSH. Se niega a volver a `VARCHAR(20)` si alguna
  empresa ya guardó un enlace más largo, para no perder ni truncar datos.

## Otros hallazgos del log (fuera de este paquete)

- **`APP_ENV=local` en producción** (las entradas dicen `local.ERROR`). El propietario debe revisar el `.env` de producción:
  `APP_ENV=production` y `APP_DEBUG=false`, y después `php artisan config:cache`.
- **16:33:48, `userId` 765:** un PDF agotó la memoria de PHP (128 MB) dentro de mPDF. Se corrige subiendo `memory_limit` en
  cPanel o aligerando el PDF. Es una tarea aparte.
- **Staging** (`feature/upgrade-filament-v3`) tiene las mismas columnas de 20 caracteres y el mismo formulario: necesita un port
  antes del corte del 30/01/2027.
- **`/form`** sigue publicado en producción con un `dd()` (hallazgo F-04, retirado solo en staging).
