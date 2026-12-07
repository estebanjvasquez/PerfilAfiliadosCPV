<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Panel de búsquedas de CIRA, fase 2 (2026-12-07): la decisión de una persona sobre una propuesta de la IA (aprobada o
 * rechazada, con una nota). Registrar una decisión NO cambia el catálogo, los sinónimos ni los perfiles: las aprobadas
 * son la lista de trabajo. Una decisión por propuesta (análisis + posición). RLS sin acceso de la API de datos.
 */
return new class extends Migration
{
    public $connection = 'pgsql';

    public function up(): void
    {
        $db = DB::connection('pgsql');
        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_insight_decisions (
                id BIGSERIAL PRIMARY KEY,
                insight_id BIGINT NOT NULL REFERENCES cira_search_insights(id) ON DELETE CASCADE,
                proposal_index SMALLINT NOT NULL CONSTRAINT cira_insight_decisions_index_check CHECK (proposal_index >= 0),
                decision TEXT NOT NULL CONSTRAINT cira_insight_decisions_decision_check CHECK (decision IN ('aprobada', 'rechazada')),
                note TEXT,
                decided_by BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                CONSTRAINT cira_insight_decisions_unique UNIQUE (insight_id, proposal_index)
            )
        SQL);
        $db->statement('ALTER TABLE cira_insight_decisions ENABLE ROW LEVEL SECURITY');
        $db->unprepared(<<<'SQL'
            DO $revoke$
            DECLARE r text;
            BEGIN
                FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                        EXECUTE format('REVOKE ALL ON public.cira_insight_decisions FROM %I', r);
                    END IF;
                END LOOP;
            END
            $revoke$;
        SQL);
    }

    public function down(): void
    {
        DB::connection('pgsql')->statement('DROP TABLE IF EXISTS cira_insight_decisions');
    }
};
