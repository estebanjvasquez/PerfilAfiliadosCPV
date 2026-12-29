<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** TASK-0048: un recorrido de un sitio web. Solo puede haber uno «en_curso» por sitio (índice único parcial). */
class CiraSincronizacion extends Model
{
    public const ESTADOS = ['en_curso' => 'En curso', 'completa' => 'Completa', 'parcial' => 'Sigue en el próximo turno', 'fallida' => 'Con errores', 'interrumpida' => 'Interrumpida'];

    public $timestamps = false;

    protected $connection = 'pgsql';

    protected $table = 'cira_sincronizaciones';

    protected $guarded = ['id'];

    protected $casts = ['conteo' => 'array', 'detalle' => 'array', 'inicio_at' => 'datetime', 'latido_at' => 'datetime', 'fin_at' => 'datetime'];

    public function sitio(): BelongsTo
    {
        return $this->belongsTo(CiraSitio::class, 'sitio_id')->withTrashed();
    }
}
