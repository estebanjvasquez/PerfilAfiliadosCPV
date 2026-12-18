-- =====================================================================================
-- PREFLIGHT DE SOLO LECTURA de TASK-0038 (port a staging de los hotfixes de producción de diciembre).
-- Solo SELECT; se ejecuta con docs/deploy/run_readonly_preflight.php (READ ONLY + ROLLBACK).
-- Solo devuelve tipos, nombres de objetos y conteos: ningún dato de una empresa.
-- =====================================================================================

-- @block P1 | Identidad y solo lectura
SELECT current_schema() AS esquema,
       current_setting('transaction_read_only') AS transaccion_solo_lectura,
       CASE WHEN current_schema() = 'public' AND current_setting('transaction_read_only') = 'on'
                 AND to_regclass('public.empresas') IS NOT NULL
            THEN 'OK' ELSE 'PARAR: identidad o modo inesperados' END AS veredicto;

-- @block P2 | Tipo real de las seis columnas de enlaces (en producción había deriva)
SELECT column_name AS columna, data_type AS tipo, character_maximum_length AS ancho, is_nullable AS admite_nulo,
       'INFO' AS veredicto
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'empresas' AND column_name LIKE '%\_profile'
ORDER BY ordinal_position;

-- @block P3 | Tipo de empresas.name
SELECT column_name AS columna, data_type AS tipo, character_maximum_length AS ancho, 'INFO' AS veredicto
FROM information_schema.columns
WHERE table_schema = current_schema() AND table_name = 'empresas' AND column_name = 'name';

-- @block P4 | Vistas que dependen de esas columnas (information_schema)
SELECT count(*) AS dependencias,
       COALESCE(string_agg(DISTINCT view_schema || '.' || view_name || ':' || column_name, ', '), '-') AS detalle,
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'INFO: hay vistas que dependen de las columnas' END AS veredicto
FROM information_schema.view_column_usage
WHERE table_schema = current_schema() AND table_name = 'empresas' AND column_name LIKE '%\_profile';

-- @block P5 | Vistas y vistas materializadas que dependen de esas columnas (catálogo; information_schema omite las materializadas)
SELECT count(*) AS dependencias,
       COALESCE(string_agg(DISTINCT v.relname || '(' || v.relkind::text || '):' || a.attname, ', '), '-') AS detalle,
       CASE WHEN count(*) = 0 THEN 'OK' ELSE 'INFO: hay vistas que dependen de las columnas' END AS veredicto
FROM pg_depend d
JOIN pg_rewrite r ON r.oid = d.objid
JOIN pg_class v ON v.oid = r.ev_class
JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid
WHERE d.refobjid = to_regclass('public.empresas') AND v.oid <> d.refobjid AND a.attname LIKE '%\_profile';

-- @block P6 | Enlaces de exactamente 20 caracteres (posible corte por la máscara) y el más largo, por columna
SELECT count(*) FILTER (WHERE char_length(linkedin_profile) = 20) AS linkedin_20,
       count(*) FILTER (WHERE char_length(twitter_profile) = 20) AS twitter_20,
       count(*) FILTER (WHERE char_length(instagram_profile) = 20) AS instagram_20,
       count(*) FILTER (WHERE char_length(facebook_profile) = 20) AS facebook_20,
       count(*) FILTER (WHERE char_length(youtube_profile) = 20) AS youtube_20,
       count(*) FILTER (WHERE char_length(otros_profile) = 20) AS otros_20,
       count(*) FILTER (WHERE char_length(linkedin_profile) = 20 OR char_length(twitter_profile) = 20
                           OR char_length(instagram_profile) = 20 OR char_length(facebook_profile) = 20
                           OR char_length(youtube_profile) = 20 OR char_length(otros_profile) = 20) AS empresas_con_alguno,
       GREATEST(max(char_length(linkedin_profile)), max(char_length(twitter_profile)), max(char_length(instagram_profile)),
                max(char_length(facebook_profile)), max(char_length(youtube_profile)), max(char_length(otros_profile))) AS mas_largo,
       count(*) AS empresas,
       'INFO' AS veredicto
FROM empresas;

-- @block P7 | La migración de ensanche no está registrada
SELECT EXISTS (SELECT 1 FROM migrations WHERE migration = '2026_12_17_000001_widen_empresas_profile_link_columns') AS registrada,
       (SELECT max(migration) FROM migrations) AS ultima_migracion,
       CASE WHEN EXISTS (SELECT 1 FROM migrations WHERE migration = '2026_12_17_000001_widen_empresas_profile_link_columns')
            THEN 'ATENCION: ya registrada' ELSE 'OK' END AS veredicto;

-- @block P8 | Experiencias: filas sin entradas (el módulo marca 100 % hoy y pasará a 0 % sin «no aplica»)
SELECT (SELECT data_type FROM information_schema.columns
         WHERE table_schema = current_schema() AND table_name = 'experiences' AND column_name = 'exp_year') AS tipo_exp_year,
       count(*) AS filas,
       count(DISTINCT e.empresa_id) AS empresas_con_fila,
       count(DISTINCT e.empresa_id) FILTER (WHERE COALESCE(e.exp_year::text, '') IN ('', '[]', '{}', 'null')) AS empresas_con_fila_vacia,
       count(DISTINCT e.empresa_id) FILTER (
           WHERE COALESCE(e.exp_year::text, '') IN ('', '[]', '{}', 'null')
             AND NOT EXISTS (SELECT 1 FROM experiences e2
                             WHERE e2.empresa_id = e.empresa_id AND COALESCE(e2.exp_year::text, '') NOT IN ('', '[]', '{}', 'null'))
             AND NOT EXISTS (SELECT 1 FROM empresa_module_status s
                             WHERE s.empresa_id = e.empresa_id AND s.module = 'experiencias' AND COALESCE(s.sub_type, '') = '' AND s.no_aplica)
       ) AS empresas_que_bajan_a_0,
       'INFO' AS veredicto
FROM experiences e;
