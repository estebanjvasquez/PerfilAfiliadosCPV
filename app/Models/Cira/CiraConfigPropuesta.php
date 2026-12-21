<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

/**
 * TASK-0041: una instrucción del configurador del buscador (chat con la IA o cambio manual), con sus cambios, la vista
 * previa y cómo deshacerla. Nada se aplica sin «Aprobar».
 */
class CiraConfigPropuesta extends Model
{
    protected $connection = 'pgsql';

    protected $table = 'cira_config_propuestas';

    protected $guarded = ['id'];

    public const BORRADOR = 'borrador';

    public const APLICADA = 'aplicada';

    public const DESCARTADA = 'descartada';

    public const REVERTIDA = 'revertida';

    public const FALLIDA = 'fallida';

    public const ESTADOS = [
        self::BORRADOR => 'Pendiente de aprobar',
        self::APLICADA => 'Aplicada',
        self::DESCARTADA => 'Descartada',
        self::REVERTIDA => 'Revertida',
        self::FALLIDA => 'Sin propuesta',
    ];

    protected $casts = [
        'cambios' => 'array',
        'consultas' => 'array',
        'vista_previa' => 'array',
        'problemas' => 'array',
        'preguntas' => 'array',
        'deshacer' => 'array',
        'cost_usd' => 'float',
        'input_tokens' => 'integer',
        'output_tokens' => 'integer',
        'decidido_at' => 'datetime',
        'revertido_at' => 'datetime',
    ];

    public static function tableExists(): bool
    {
        try {
            return Schema::connection('pgsql')->hasTable('cira_config_propuestas');
        } catch (\Throwable) {
            return false;
        }
    }
}
