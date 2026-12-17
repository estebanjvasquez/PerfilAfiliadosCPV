# Hotfix de producción: eliminar y editar «Experiencia relevante» (TASK-0035)

**Paquete preparado:** 2026-12-17. **Estado:** listo para revisión, **sin merge a `main` y sin despliegue**.
Los pasos 2 a 6 son del propietario y cada uno requiere su autorización expresa.

## Qué corrige

En producción, «Eliminar» en la pestaña «Experiencia relevante» pide confirmación, cierra el modal sin error y **no borra
nada**. «Editar» tiene el mismo origen: agrega una entrada nueva en vez de reemplazar la elegida.

Causa: las filas de esa tabla son virtuales y su clave es el UUID de la entrada en `experiences.exp_year`. El modelo
`Experience` trata la clave como entero, así que `590067ab-…` llega a la acción como `590067` (y `e1…` como `0`). La acción
busca `590067` en `exp_year`, no la encuentra y guarda el mismo arreglo. Evidencia: HAR del propietario del 2026-12-17
(empresa 141, `mountTableAction('eliminar', '590067')` → respuesta 200 con la fila todavía presente).

La corrección ya está en staging desde el 2026-10-16 (`e67c3ca`, rama `feature/upgrade-filament-v3`); nunca llegó a `main`,
que es lo que despliega cPanel en producción.

## Contenido del paquete

| Elemento | Valor |
|---|---|
| Rama | `hotfix/prod-experiences-string-key` |
| Base | `origin/main` `73853cd4fb978649d27360635bbcf9ca7dd5f6b4` |
| Prueba que falla antes (fails-before) | `721c3ac277cb439a152acd990958b3953728df79` |
| Corrección (port de `e67c3ca`) | `27fb47645d85c391cc9d6b37b2319ae8d0dbbd15` |
| Archivos | `app/Filament/Resources/EmpresaResource/RelationManagers/ExperiencesRelationManager.php` (+5 líneas: `setKeyType('string')`, `setIncrementing(false)` y comentario); `tests/Unit/ExperiencesRelationManagerRowKeyTest.php` (nueva) |
| Migraciones, `composer.lock`, `.cpanel.yml` | Sin cambios |

### Pruebas (2026-12-17, worktree aislado, PHP 8.2, dependencias de `composer.lock` de `main`)

- En `721c3ac`, sin la corrección: la prueba nueva **falla 3/3** y reproduce el caso de producción: la clave sale `'590067'`,
  dos claves salen `'0'`, y eliminar deja 3 entradas en vez de 2.
- En `27fb476`, con la corrección: `tests/Unit` **OK (4 tests, 10 assertions)**.
- `tests/Feature/ExampleTest` falla con `MissingAppKeyException` con y sin la corrección: el worktree no tiene `.env`. Es una
  limitación del entorno de prueba y no tiene relación con el cambio.
- La prueba no usa la base de datos. `main` no tiene una batería de pruebas de integración ni un runner aislado para MySQL,
  así que la verificación funcional de punta a punta es el paso 5 (smoke en producción).

## Pasos para el propietario

### 1. Revisión
Revisar el diff: `git diff 73853cd..27fb476`.

### 2. Confirmar qué corre hoy en producción
En cPanel → Git Version Control, anotar el HEAD desplegado. Lo esperado es `73853cd`. Si es `fbb74bb`, este despliegue
también lleva `73853cd` (solo Super Admin puede modificar el RIF; solo `EditEmpresa.php`, sin migraciones). Desde el
despliegue del 2026-08-11 `main` no tiene migraciones ni cambios de dependencias.

### 3. Respaldo de la tabla afectada (antes de tocar nada)
```
mysqldump -u <usuario> -p <base> experiences > backup_experiences_pre_hotfix_$(date +%Y%m%d_%H%M%S).sql
```
O con phpMyAdmin → `experiences` → Exportar. Guardarlo fuera del servidor.

### 4. Merge a `main` y despliegue (gate del propietario)
```
git fetch origin
git switch main
git pull --ff-only origin main
git merge --ff-only origin/hotfix/prod-experiences-string-key
git push origin main
```
Después, en cPanel → Git Version Control: «Update from Remote» y luego «Deploy HEAD Commit». En el log de despliegue,
confirmar que las tareas de `.cpanel.yml` terminaron sin error. `migrate --force` no debe aplicar nada.

### 5. Smoke en producción (también limpia la prueba)
1. Abrir la empresa 141 → pestaña «Experiencia relevante».
2. «Eliminar» la entrada de prueba (año 2026, registrada el 17/12/2026 18:57) → «Confirmar».
3. Esperado: la fila desaparece. Al recargar la página sigue sin aparecer.

### 6. Residuo de la empresa 141 (opcional, gate de escritura en BD)
La prueba creó la fila padre de `experiences` de la empresa 141; antes no existía. El completado de ese módulo se calcula por
la **existencia de la fila**, no por su contenido. Por eso, tras el paso 5 la empresa sigue en 100 % en «Experiencia
relevante» con `exp_year` vacío. Es un defecto aparte: pasa con cualquier empresa cuando se elimina su última experiencia, y
no lo corrige este paquete. Para dejar la empresa 141 como estaba, después del paso 5:
```sql
SELECT id, empresa_id, exp_year, created_at FROM experiences WHERE empresa_id = 141;
-- Esperado: 1 fila, exp_year = [] o {}, created_at 2026-12-17. Solo si es así:
DELETE FROM experiences WHERE empresa_id = 141 AND JSON_LENGTH(exp_year) = 0;
-- Esperado: 1 fila afectada. Repetir el SELECT: 0 filas.
```
Después, abrir y guardar la empresa para comprobar que su porcentaje de completado se actualiza.

## Revisión posterior recomendada (solo lectura)

Mientras el defecto estuvo en producción, cada «Editar» guardó la entrada editada bajo una clave numérica (`590067`, `0`…)
en vez de reemplazar la original. Para ver qué empresas pueden tener duplicados:
```sql
SELECT e.id, e.empresa_id, JSON_LENGTH(e.exp_year) AS entradas, JSON_KEYS(e.exp_year) AS claves, e.updated_at
FROM experiences e
WHERE JSON_KEYS(e.exp_year) REGEXP '"[0-9]+"'
ORDER BY e.updated_at DESC;
```
Una clave solo numérica no siempre es un error, porque podría venir de datos antiguos. Con la corrección desplegada, los
duplicados se pueden quitar desde la misma pestaña con «Eliminar».

## Reversión

No hay cambios de esquema ni de datos, así que basta con volver al código anterior:
```
git switch main && git pull --ff-only
git revert --no-edit 27fb476 721c3ac
git push origin main
```
Luego, en cPanel, «Update from Remote» y «Deploy HEAD Commit». El respaldo del paso 3 solo hace falta si se ejecutó el paso 6.
