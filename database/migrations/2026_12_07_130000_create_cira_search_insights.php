<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Panel de búsquedas de CIRA, fase 2 (2026-12-07): el análisis con IA de una búsqueda. Una fila por análisis pedido
 * desde el panel: la causa probable del problema, un resumen y propuestas que una persona revisa. Nada se aplica solo.
 * `cira_search_log` y `cira_search_feedback` no se alteran. RLS activa sin política y sin acceso de los roles de la
 * API de datos, igual que las tablas de evaluación. Idempotente; `down()` borra solo esta tabla.
 */
return new class extends Migration
{
    public $connection = 'pgsql';

    public function up(): void
    {
        $db = DB::connection('pgsql');
        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_search_insights (
                id BIGSERIAL PRIMARY KEY,
                search_log_id BIGINT NOT NULL REFERENCES cira_search_log(id) ON DELETE CASCADE,
                status TEXT NOT NULL CONSTRAINT cira_search_insights_status_check CHECK (status IN ('completed', 'failed')),
                provider TEXT,
                model TEXT,
                prompt_version TEXT,
                cause TEXT,
                summary TEXT,
                confidence TEXT,
                proposals JSONB NOT NULL DEFAULT '[]'::jsonb,
                validation_issues JSONB NOT NULL DEFAULT '[]'::jsonb,
                input_tokens INTEGER,
                output_tokens INTEGER,
                cost_usd NUMERIC(12, 6),
                error_code TEXT,
                requested_by BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        SQL);
        $db->statement('CREATE INDEX IF NOT EXISTS cira_search_insights_log_idx ON cira_search_insights (search_log_id, created_at DESC)');
        $db->statement('CREATE INDEX IF NOT EXISTS cira_search_insights_created_idx ON cira_search_insights (created_at)');
        $db->statement('ALTER TABLE cira_search_insights ENABLE ROW LEVEL SECURITY');
        $db->unprepared(<<<'SQL'
            DO $revoke$
            DECLARE r text;
            BEGIN
                FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                        EXECUTE format('REVOKE ALL ON public.cira_search_insights FROM %I', r);
                    END IF;
                END LOOP;
            END
            $revoke$;
        SQL);
    }

    public function down(): void
    {
        DB::connection('pgsql')->statement('DROP TABLE IF EXISTS cira_search_insights');
    }
};
