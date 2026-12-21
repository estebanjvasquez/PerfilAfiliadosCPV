<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0041 (2026-12-21): configurador del buscador de CIRA (perfil de prueba).
 *
 * - `cira_config_propuestas`: cada instrucción del chat (o cambio manual) del configurador: lo que pidió la persona, lo
 *   que respondió la IA, los cambios propuestos, la vista previa, quién la aprobó o descartó y cómo deshacerla.
 * - `cira_config_ajustes`: ajustes vigentes del perfil de prueba (mapa de lugares, vocabulario de prueba y reglas del
 *   agente). El Worker los lee solo cuando CIRA Test pide el perfil `test`; producción no los usa.
 *
 * Los interruptores y pesos de las fuentes van en `taxonomy_settings` (claves `cira_test.*`), sin DDL. RLS activa sin
 * política y sin acceso de los roles de la API de datos, igual que las tablas de CIRA. Idempotente; `down()` borra solo
 * estas dos tablas.
 */
return new class extends Migration
{
    public $connection = 'pgsql';

    public function up(): void
    {
        $db = DB::connection('pgsql');
        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_config_propuestas (
                id BIGSERIAL PRIMARY KEY,
                perfil TEXT NOT NULL DEFAULT 'test' CONSTRAINT cira_config_propuestas_perfil_check CHECK (perfil IN ('test')),
                origen TEXT NOT NULL DEFAULT 'chat' CONSTRAINT cira_config_propuestas_origen_check CHECK (origen IN ('chat', 'manual')),
                instruccion TEXT NOT NULL,
                respuesta TEXT,
                cambios JSONB NOT NULL DEFAULT '[]'::jsonb,
                consultas JSONB NOT NULL DEFAULT '[]'::jsonb,
                vista_previa JSONB,
                problemas JSONB NOT NULL DEFAULT '[]'::jsonb,
                preguntas JSONB NOT NULL DEFAULT '[]'::jsonb,
                estado TEXT NOT NULL CONSTRAINT cira_config_propuestas_estado_check
                    CHECK (estado IN ('borrador', 'aplicada', 'descartada', 'revertida', 'fallida')),
                deshacer JSONB,
                provider TEXT,
                model TEXT,
                prompt_version TEXT,
                input_tokens INTEGER,
                output_tokens INTEGER,
                cost_usd NUMERIC(12, 6),
                error_code TEXT,
                solicitado_por BIGINT,
                decidido_por BIGINT,
                decidido_at TIMESTAMPTZ,
                revertido_por BIGINT,
                revertido_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        SQL);
        $db->statement('CREATE INDEX IF NOT EXISTS cira_config_propuestas_created_idx ON cira_config_propuestas (created_at)');

        $db->statement(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_config_ajustes (
                id BIGSERIAL PRIMARY KEY,
                perfil TEXT NOT NULL DEFAULT 'test' CONSTRAINT cira_config_ajustes_perfil_check CHECK (perfil IN ('test')),
                area TEXT NOT NULL CONSTRAINT cira_config_ajustes_area_check CHECK (area IN ('lugar', 'vocabulario', 'regla')),
                tipo TEXT NOT NULL,
                datos JSONB NOT NULL,
                activo BOOLEAN NOT NULL DEFAULT true,
                propuesta_id BIGINT REFERENCES cira_config_propuestas(id) ON DELETE SET NULL,
                creado_por BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
            )
        SQL);
        $db->statement('CREATE INDEX IF NOT EXISTS cira_config_ajustes_activos_idx ON cira_config_ajustes (perfil, activo, id)');

        foreach (['cira_config_propuestas', 'cira_config_ajustes'] as $table) {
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
    }

    public function down(): void
    {
        $db = DB::connection('pgsql');
        $db->statement('DROP TABLE IF EXISTS cira_config_ajustes');
        $db->statement('DROP TABLE IF EXISTS cira_config_propuestas');
    }
};
