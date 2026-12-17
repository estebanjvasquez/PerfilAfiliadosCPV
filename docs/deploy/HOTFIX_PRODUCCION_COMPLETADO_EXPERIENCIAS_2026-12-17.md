# Hotfix de producción: completado de «Experiencia relevante» y limpieza de la empresa 141 (TASK-0036)

**Paquete preparado:** 2026-12-17. **Estado:** listo para revisión, **sin merge a `main` y sin despliegue**. El agente no
tiene acceso a la base de datos MySQL de producción. Las consultas de abajo las ejecuta el propietario en phpMyAdmin.

## Qué corrige

`Empresa::moduleBreakdown()` daba el módulo «Experiencia relevante» por completo con solo existir la fila `experiences`
(`experiences()->count() > 0`). Cada empresa guarda todas sus experiencias como entradas de `exp_year` en **una sola fila**, y
al eliminar la última la fila queda con `exp_year` vacío: el módulo seguía en 100 %. Ahora cuenta solo si alguna fila tiene
al menos una entrada (`Experience::hasEntries()`), o si el módulo está marcado «No Aplica». Ese cálculo alimenta la insignia
del módulo, el porcentaje del perfil y el reporte de completitud.

## Contenido del paquete

| Elemento | Valor |
|---|---|
| Rama | `hotfix/prod-experiences-completion` |
| Base | `origin/main` `27fb47645d85c391cc9d6b37b2319ae8d0dbbd15` (producción, TASK-0035) |
| Prueba que falla antes (fails-before) | `09ea8b5` |
| Corrección | `41aaf9c2b1a750b6b4fc7f47e23eae83963cfc2e` |
| Archivos | `app/Models/Empresa.php` (`hasExperienceEntries()` y su uso en `moduleBreakdown()`), `app/Models/Experience.php` (`hasEntries()`), `tests/Unit/ExperienceCompletionTest.php` (nueva) |
| Migraciones, `composer.lock`, `.cpanel.yml` | Sin cambios |

Pruebas (worktree aislado, PHP 8.2, dependencias del `composer.lock` de `main`): sin la corrección, la prueba nueva falla
4/4. Con la corrección, `tests/Unit` da **OK (8 tests, 16 assertions)**: la nueva prueba más la de TASK-0035.
`Feature/ExampleTest` falla igual con y sin la corrección por la falta de `APP_KEY` en el worktree. La prueba nueva no usa la base de datos:
la consulta de `Empresa` se reemplaza por la colección que devolvería.

**Efecto esperado al desplegar:** toda empresa cuya única fila de `experiences` esté vacía y que no tenga «No Aplica» pasa de
100 % a 0 % en ese módulo, y su porcentaje general baja. La consulta A lista cuáles son antes de desplegar.

## Consultas para phpMyAdmin

### A. Impacto (solo lectura): empresas con la fila de experiencias vacía
```sql
SELECT e.id AS experiences_id, e.empresa_id, emp.name, e.exp_year, e.created_at, e.updated_at
FROM experiences e
JOIN empresas emp ON emp.id = e.empresa_id
WHERE e.exp_year IS NULL OR JSON_LENGTH(e.exp_year) = 0
ORDER BY e.updated_at DESC;
```

### B. Paso 6 de TASK-0035: limpieza de la empresa 141 (escritura; respaldo de `experiences` antes)
```sql
SELECT id, empresa_id, exp_year, created_at FROM experiences WHERE empresa_id = 141;
-- Esperado: 1 fila, exp_year = [] (o {}), created_at 2026-12-17. Solo si es así:
DELETE FROM experiences WHERE empresa_id = 141 AND JSON_LENGTH(exp_year) = 0;
-- Esperado: «1 fila afectada». Repetir el SELECT: 0 filas.
```
Con esta corrección desplegada, la limpieza ya no cambia el porcentaje de la empresa 141 (la fila vacía no cuenta). Solo
deja la tabla como estaba antes de la prueba.

### C. Posibles duplicados de la época del defecto (solo lectura)
Mientras estuvo el defecto de TASK-0035, «Editar» guardaba la versión editada bajo una clave **solo numérica** (`590067`,
`0`…) y conservaba la original con su UUID. Una clave solo numérica dentro de `exp_year` es la huella de esa edición.

Resumen por empresa:
```sql
SELECT e.empresa_id, emp.name, JSON_LENGTH(e.exp_year) AS entradas, JSON_KEYS(e.exp_year) AS claves, e.updated_at
FROM experiences e
JOIN empresas emp ON emp.id = e.empresa_id
WHERE JSON_TYPE(e.exp_year) = 'OBJECT'
  AND JSON_KEYS(e.exp_year) REGEXP '"[0-9]+"'
ORDER BY e.updated_at DESC;
```

Detalle de cada entrada de esas empresas, para comparar la original con la editada. Requiere MySQL 8 o MariaDB 10.6; si
`JSON_TABLE` no existe en el servidor, basta con el resumen:
```sql
SELECT e.empresa_id, emp.name, k.clave,
       (k.clave REGEXP '^[0-9]+$') AS clave_numerica,
       JSON_UNQUOTE(JSON_EXTRACT(e.exp_year, CONCAT('$."', k.clave, '".data.exp_year'))) AS anio,
       JSON_EXTRACT(e.exp_year, CONCAT('$."', k.clave, '".data')) AS datos
FROM experiences e
JOIN empresas emp ON emp.id = e.empresa_id
JOIN JSON_TABLE(JSON_KEYS(e.exp_year), '$[*]' COLUMNS (clave VARCHAR(64) PATH '$')) AS k
WHERE JSON_TYPE(e.exp_year) = 'OBJECT'
  AND e.empresa_id IN (
      SELECT empresa_id FROM experiences
      WHERE JSON_TYPE(exp_year) = 'OBJECT' AND JSON_KEYS(exp_year) REGEXP '"[0-9]+"'
  )
ORDER BY e.empresa_id, anio, k.clave;
```
Una entrada con clave numérica y otra con UUID del mismo año y datos casi iguales son la edición y su original. Con
TASK-0035 desplegada, la que sobra se elimina desde la pestaña «Experiencia relevante» de la empresa.

## Pasos para el propietario

1. Revisar el diff: `git diff 27fb476..41aaf9c`.
2. Ejecutar la consulta A y anotar cuántas empresas bajarán de porcentaje.
3. Respaldar `experiences` (phpMyAdmin → Exportar).
4. Merge a `main` (*fast-forward* de `27fb476` a `41aaf9c`) y, en cPanel, «Update from Remote» + «Deploy HEAD Commit».
5. Smoke: la empresa 141 (si aún no se ejecutó B) o cualquier empresa de la consulta A muestra 0 % en «Experiencia relevante».
   Una empresa con experiencias reales sigue en 100 %.
6. Si se desea, ejecutar B. Revisar C.

## Reversión

Sin cambios de esquema: `git revert --no-edit 41aaf9c 09ea8b5`, push a `main` y desplegar de nuevo desde cPanel. Para
revertir B, se restaura la fila desde el respaldo del paso 3.
