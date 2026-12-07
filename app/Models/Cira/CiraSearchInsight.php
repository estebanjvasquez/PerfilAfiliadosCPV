<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Schema;

/** Fase 2 del panel de búsquedas (2026-12-07): un análisis con IA de una búsqueda. Solo propuestas; nada se aplica solo. */
class CiraSearchInsight extends Model
{
    protected $connection = 'pgsql';

    protected $table = 'cira_search_insights';

    protected $guarded = ['id'];

    public const STATUS_COMPLETED = 'completed';

    public const STATUS_FAILED = 'failed';

    public const CAUSES = [
        'vinculo_equivocado' => 'Empresa vinculada a algo que no hace',
        'termino_faltante' => 'Falta vocabulario (sinónimo o término)',
        'perfil_incompleto' => 'Perfil de la empresa incompleto',
        'ruido_semantico' => 'Coincidencia por palabras, no por actividad',
        'empresa_no_afiliada' => 'Buscan una empresa que no está afiliada',
        'fuera_de_alcance' => 'Pregunta fuera del alcance del directorio',
        'sin_problema' => 'Sin problema aparente',
    ];

    public const PROPOSALS = [
        'alias' => 'Agregar sinónimo o término',
        'desvincular' => 'Revisar o quitar un vínculo',
        'revisar_perfil' => 'Pedir a la empresa que complete su perfil',
        'prospecto' => 'Posible empresa a invitar',
    ];

    /** Los mismos códigos saneados que el análisis de solicitudes de categoría. */
    public const ERRORS = \App\Models\TaxonomyCategoryRequestAnalysis::ERRORS;

    protected $casts = [
        'proposals' => 'array',
        'validation_issues' => 'array',
        'cost_usd' => 'float',
        'input_tokens' => 'integer',
        'output_tokens' => 'integer',
    ];

    public static function tableExists(): bool
    {
        try {
            return Schema::connection('pgsql')->hasTable('cira_search_insights');
        } catch (\Throwable) {
            return false;
        }
    }

    public function searchLog(): BelongsTo
    {
        return $this->belongsTo(CiraSearchLog::class, 'search_log_id');
    }
}
