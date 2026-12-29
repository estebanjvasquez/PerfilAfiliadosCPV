<?php

namespace App\Models\Cira;

use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** TASK-0048: una decisión sobre un sitio web de CIRA o una de sus páginas. Solo se agrega; nunca se edita. */
class CiraSitioHistorial extends Model
{
    public $timestamps = false;

    protected $connection = 'pgsql';

    protected $table = 'cira_sitios_historial';

    protected $guarded = ['id'];

    protected $casts = ['antes' => 'array', 'despues' => 'array', 'created_at' => 'datetime'];

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(User::class, 'usuario_id');
    }

    public function documento(): BelongsTo
    {
        return $this->belongsTo(CiraDocumento::class, 'documento_id');
    }
}
