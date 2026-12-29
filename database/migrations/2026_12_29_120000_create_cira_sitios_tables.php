<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0048: páginas web autorizadas que CIRA puede consultar (menú CIRA → Sitios web).
 *
 * - `cira_sitios`: un origen con su alcance, responsable, frecuencia, límites y dos permisos separados: recorrerlo
 *   (`aprobado_at`) y usar su texto en respuestas (`autorizado_respuestas`). Los dos nacen apagados.
 * - `cira_documentos`: una fila por URL canónica. `resultado` guarda lo hallado en el recorrido en curso; nada cambia para
 *   CIRA hasta que el recorrido completo se publica en una sola transacción.
 * - `cira_documento_versiones`: cada texto distinto de una página. Permite citar la versión exacta, revisar y volver atrás.
 * - `cira_fragmentos`: los trozos que se buscan y se citan, con su índice de texto.
 * - `cira_sincronizaciones`: cada recorrido, con su bloqueo, su conteo y sus errores.
 * - `cira_sitios_historial`: decisiones de personas (aprobar, revocar, bloquear, revertir).
 * - `cira_consultas_documentales`: preguntas informativas, qué se citó y qué faltó, para saber qué contenido falta publicar.
 *
 * No se reutiliza `cira_fuentes`: allí cada texto lo escribe y lo aprueba una persona. Mezclarlas permitiría que una
 * importación publicara un borrador. RLS activa y sin acceso de la API de datos. Idempotente; `down()` borra solo estas tablas.
 */
return new class extends Migration
{
    public $connection = 'pgsql';

    private const TABLAS = ['cira_sitios', 'cira_documentos', 'cira_documento_versiones', 'cira_fragmentos', 'cira_sincronizaciones', 'cira_sitios_historial', 'cira_consultas_documentales'];

    public function up(): void
    {
        $db = DB::connection('pgsql');
        $db->unprepared(<<<'SQL'
            CREATE TABLE IF NOT EXISTS cira_sitios (
                id BIGSERIAL PRIMARY KEY,
                nombre TEXT NOT NULL,
                url_base TEXT NOT NULL,
                dominios JSONB NOT NULL DEFAULT '[]'::jsonb,
                rutas_permitidas JSONB NOT NULL DEFAULT '["/"]'::jsonb,
                exclusiones JSONB NOT NULL DEFAULT '[]'::jsonb,
                responsable TEXT,
                frecuencia_horas INTEGER NOT NULL DEFAULT 24 CONSTRAINT cira_sitios_frecuencia_check CHECK (frecuencia_horas BETWEEN 1 AND 720),
                vigencia_dias INTEGER NOT NULL DEFAULT 30 CONSTRAINT cira_sitios_vigencia_check CHECK (vigencia_dias BETWEEN 1 AND 365),
                politica_actualizacion TEXT NOT NULL DEFAULT 'automatica' CONSTRAINT cira_sitios_politica_check CHECK (politica_actualizacion IN ('automatica', 'revision')),
                max_paginas INTEGER NOT NULL DEFAULT 60 CONSTRAINT cira_sitios_paginas_check CHECK (max_paginas BETWEEN 1 AND 500),
                max_segundos INTEGER NOT NULL DEFAULT 240 CONSTRAINT cira_sitios_segundos_check CHECK (max_segundos BETWEEN 10 AND 900),
                pausa_ms INTEGER NOT NULL DEFAULT 1000 CONSTRAINT cira_sitios_pausa_check CHECK (pausa_ms BETWEEN 500 AND 60000),
                activo BOOLEAN NOT NULL DEFAULT true,
                aprobado_por BIGINT,
                aprobado_at TIMESTAMPTZ,
                autorizado_respuestas BOOLEAN NOT NULL DEFAULT false,
                autorizacion_nota TEXT,
                autorizado_por BIGINT,
                autorizado_at TIMESTAMPTZ,
                senal_robots TEXT,
                ciclo_desde TIMESTAMPTZ,
                proxima_at TIMESTAMPTZ,
                publicado_at TIMESTAMPTZ,
                fallos_seguidos INTEGER NOT NULL DEFAULT 0,
                aviso TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                deleted_at TIMESTAMPTZ
            );

            CREATE TABLE IF NOT EXISTS cira_sincronizaciones (
                id BIGSERIAL PRIMARY KEY,
                sitio_id BIGINT NOT NULL REFERENCES cira_sitios(id) ON DELETE CASCADE,
                tipo TEXT NOT NULL DEFAULT 'programada' CONSTRAINT cira_sincronizaciones_tipo_check CHECK (tipo IN ('programada', 'manual', 'previa')),
                estado TEXT NOT NULL DEFAULT 'en_curso' CONSTRAINT cira_sincronizaciones_estado_check CHECK (estado IN ('en_curso', 'completa', 'parcial', 'fallida', 'interrumpida')),
                conteo JSONB NOT NULL DEFAULT '{}'::jsonb,
                detalle JSONB NOT NULL DEFAULT '[]'::jsonb,
                error TEXT,
                usuario_id BIGINT,
                inicio_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                latido_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                fin_at TIMESTAMPTZ
            );
            CREATE UNIQUE INDEX IF NOT EXISTS cira_sincronizaciones_una_uidx ON cira_sincronizaciones (sitio_id) WHERE estado = 'en_curso';
            CREATE INDEX IF NOT EXISTS cira_sincronizaciones_sitio_idx ON cira_sincronizaciones (sitio_id, id DESC);

            CREATE TABLE IF NOT EXISTS cira_documentos (
                id BIGSERIAL PRIMARY KEY,
                sitio_id BIGINT NOT NULL REFERENCES cira_sitios(id) ON DELETE CASCADE,
                url_canonica TEXT NOT NULL,
                titulo TEXT,
                estado TEXT NOT NULL DEFAULT 'descubierto' CONSTRAINT cira_documentos_estado_check CHECK (estado IN ('descubierto', 'publicado', 'en_revision', 'omitido', 'duplicado', 'redirigido', 'retirado', 'bloqueado')),
                motivo TEXT,
                sensible BOOLEAN NOT NULL DEFAULT false,
                version_vigente_id BIGINT,
                version_pendiente_id BIGINT,
                apunta_a BIGINT REFERENCES cira_documentos(id) ON DELETE SET NULL,
                etag TEXT,
                last_modified TEXT,
                http_estado INTEGER,
                fallos_seguidos INTEGER NOT NULL DEFAULT 0,
                bajas_seguidas INTEGER NOT NULL DEFAULT 0,
                visitado_at TIMESTAMPTZ,
                comprobado_at TIMESTAMPTZ,
                valido_hasta DATE,
                resultado JSONB,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                CONSTRAINT cira_documentos_url_uniq UNIQUE (sitio_id, url_canonica)
            );
            CREATE INDEX IF NOT EXISTS cira_documentos_estado_idx ON cira_documentos (sitio_id, estado);

            CREATE TABLE IF NOT EXISTS cira_documento_versiones (
                id BIGSERIAL PRIMARY KEY,
                documento_id BIGINT NOT NULL REFERENCES cira_documentos(id) ON DELETE CASCADE,
                n INTEGER NOT NULL,
                hash TEXT NOT NULL,
                titulo TEXT NOT NULL,
                idioma TEXT,
                texto TEXT NOT NULL,
                secciones JSONB NOT NULL DEFAULT '[]'::jsonb,
                publicado DATE,
                modificado DATE,
                estado TEXT NOT NULL DEFAULT 'lista' CONSTRAINT cira_versiones_estado_check CHECK (estado IN ('lista', 'pendiente', 'vigente', 'reemplazada', 'rechazada', 'revertida', 'revocada')),
                motivos JSONB NOT NULL DEFAULT '[]'::jsonb,
                sincronizacion_id BIGINT REFERENCES cira_sincronizaciones(id) ON DELETE SET NULL,
                aprobada_por BIGINT,
                aprobada_at TIMESTAMPTZ,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
                CONSTRAINT cira_versiones_n_uniq UNIQUE (documento_id, n),
                CONSTRAINT cira_versiones_hash_uniq UNIQUE (documento_id, hash)
            );
            CREATE INDEX IF NOT EXISTS cira_versiones_hash_idx ON cira_documento_versiones (hash);

            CREATE TABLE IF NOT EXISTS cira_fragmentos (
                id BIGSERIAL PRIMARY KEY,
                version_id BIGINT NOT NULL REFERENCES cira_documento_versiones(id) ON DELETE CASCADE,
                documento_id BIGINT NOT NULL REFERENCES cira_documentos(id) ON DELETE CASCADE,
                orden INTEGER NOT NULL,
                seccion TEXT,
                texto TEXT NOT NULL,
                huella TEXT NOT NULL,
                busqueda TSVECTOR NOT NULL,
                CONSTRAINT cira_fragmentos_orden_uniq UNIQUE (version_id, orden)
            );
            CREATE INDEX IF NOT EXISTS cira_fragmentos_busqueda_idx ON cira_fragmentos USING gin (busqueda);
            CREATE INDEX IF NOT EXISTS cira_fragmentos_huella_idx ON cira_fragmentos (huella);

            CREATE TABLE IF NOT EXISTS cira_sitios_historial (
                id BIGSERIAL PRIMARY KEY,
                sitio_id BIGINT NOT NULL REFERENCES cira_sitios(id) ON DELETE CASCADE,
                documento_id BIGINT REFERENCES cira_documentos(id) ON DELETE SET NULL,
                accion TEXT NOT NULL,
                antes JSONB,
                despues JSONB,
                usuario_id BIGINT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS cira_sitios_historial_idx ON cira_sitios_historial (sitio_id, id);

            CREATE TABLE IF NOT EXISTS cira_consultas_documentales (
                id BIGSERIAL PRIMARY KEY,
                turno TEXT NOT NULL CONSTRAINT cira_consultas_turno_uniq UNIQUE,
                session_ref TEXT,
                pregunta TEXT NOT NULL,
                afirmaciones INTEGER NOT NULL DEFAULT 0,
                descartadas INTEGER NOT NULL DEFAULT 0,
                fragmentos JSONB NOT NULL DEFAULT '[]'::jsonb,
                falta JSONB NOT NULL DEFAULT '[]'::jsonb,
                fallo BOOLEAN NOT NULL DEFAULT false,
                version TEXT,
                created_at TIMESTAMPTZ NOT NULL DEFAULT now()
            );
            CREATE INDEX IF NOT EXISTS cira_consultas_fecha_idx ON cira_consultas_documentales (created_at DESC);
        SQL);

        foreach (self::TABLAS as $tabla) {
            $db->statement("ALTER TABLE {$tabla} ENABLE ROW LEVEL SECURITY");
            $db->unprepared(<<<SQL
                DO \$revoke\$
                DECLARE r text;
                BEGIN
                    FOREACH r IN ARRAY ARRAY['anon', 'authenticated'] LOOP
                        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
                            EXECUTE format('REVOKE ALL ON public.{$tabla} FROM %I', r);
                        END IF;
                    END LOOP;
                END
                \$revoke\$;
            SQL);
        }
    }

    public function down(): void
    {
        foreach (array_reverse(self::TABLAS) as $tabla) {
            DB::connection('pgsql')->statement("DROP TABLE IF EXISTS {$tabla} CASCADE");
        }
    }
};
