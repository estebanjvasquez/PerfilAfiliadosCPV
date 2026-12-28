<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0046 (2026-12-28): fuentes de conocimiento de CIRA (menú CIRA → Fuentes de conocimiento).
 *
 * - `cira_fuentes`: qué puede decir CIRA sobre inversión, leyes, afiliación, etc., con sus enlaces, fecha de consulta,
 *   vigencia y responsable. CIRA usa solo las aprobadas, activas y no vencidas. Quitar una fuente la oculta
 *   (`deleted_at`); se puede restaurar.
 * - `cira_fuentes_historial`: cada cambio, con el antes, el después y quién lo hizo.
 *
 * Si la tabla está vacía, carga las tres fuentes iniciales como BORRADOR: ninguna se publica sin que alguien la apruebe.
 * RLS activa sin política y sin acceso de los roles de la API de datos, igual que las demás tablas de CIRA. Idempotente;
 * `down()` borra solo estas dos tablas.
 */
return new class extends Migration
{
    public $connection = 'pgsql';

    public function up(): void
    {
        $db = DB::connection('pgsql');
        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_fuentes (
                id BIGSERIAL PRIMARY KEY,
                titulo TEXT NOT NULL,
                ambito TEXT NOT NULL CONSTRAINT cira_fuentes_ambito_check CHECK (ambito IN ('inversion', 'proveedores', 'afiliacion', 'general')),
                resumen TEXT,
                puntos JSONB NOT NULL DEFAULT '[]'::jsonb,
                enlaces JSONB NOT NULL DEFAULT '[]'::jsonb,
                consultada DATE,
                vence DATE,
                responsable TEXT,
                estado TEXT NOT NULL DEFAULT 'borrador' CONSTRAINT cira_fuentes_estado_check CHECK (estado IN ('borrador', 'aprobada')),
                activa BOOLEAN NOT NULL DEFAULT true,
                aprobada_por BIGINT,
                aprobada_at TIMESTAMPTZ,
                creada_por BIGINT,
                actualizada_por BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                deleted_at TIMESTAMPTZ
            )
        SQL);
        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_fuentes_historial (
                id BIGSERIAL PRIMARY KEY,
                fuente_id BIGINT NOT NULL REFERENCES cira_fuentes(id) ON DELETE CASCADE,
                accion TEXT NOT NULL,
                antes JSONB,
                despues JSONB,
                usuario_id BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        SQL);
        $db->statement('CREATE INDEX IF NOT EXISTS cira_fuentes_historial_fuente_idx ON cira_fuentes_historial (fuente_id, id)');

        foreach (['cira_fuentes', 'cira_fuentes_historial'] as $table) {
            $db->statement("ALTER TABLE {$table} ENABLE ROW LEVEL SECURITY");
            $db->unprepared(<<<SQL
                DO \$revoke\$
                DECLARE r text;
                BEGIN
                    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                            EXECUTE format('REVOKE ALL ON public.{$table} FROM %I', r);
                        END IF;
                    END LOOP;
                END
                \$revoke\$;
            SQL);
        }

        if ($db->table('cira_fuentes')->count() === 0) {
            $json = json_decode(file_get_contents(database_path('data/cira_fuentes_iniciales.json')), true, 512, JSON_THROW_ON_ERROR);
            foreach ($json['fuentes'] as $f) {
                $db->table('cira_fuentes')->insert([
                    'titulo' => $f['titulo'],
                    'ambito' => $f['ambito'],
                    'resumen' => $f['resumen'] ?: null,
                    'puntos' => json_encode($f['puntos'], JSON_UNESCAPED_UNICODE),
                    'enlaces' => json_encode($f['enlaces'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    'consultada' => $f['consultada'],
                    'vence' => $f['vence'],
                    'responsable' => null,
                    'estado' => 'borrador',
                    'activa' => true,
                ]);
            }
        }
    }

    public function down(): void
    {
        $db = DB::connection('pgsql');
        $db->statement('DROP TABLE IF EXISTS cira_fuentes_historial');
        $db->statement('DROP TABLE IF EXISTS cira_fuentes');
    }
};
