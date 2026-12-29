<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** TASK-0048: un texto distinto de una página web. El contenido no se edita; solo cambia su estado. */
class CiraDocumentoVersion extends Model
{
    public const ESTADOS = ['lista' => 'Lista para publicar', 'pendiente' => 'Espera revisión', 'vigente' => 'Vigente', 'reemplazada' => 'Anterior', 'rechazada' => 'Rechazada', 'revertida' => 'Revertida', 'revocada' => 'Revocada'];

    public $timestamps = false;

    protected $connection = 'pgsql';

    protected $table = 'cira_documento_versiones';

    protected $guarded = ['id'];

    protected $casts = ['secciones' => 'array', 'motivos' => 'array', 'publicado' => 'date', 'modificado' => 'date', 'aprobada_at' => 'datetime', 'created_at' => 'datetime'];

    public function documento(): BelongsTo
    {
        return $this->belongsTo(CiraDocumento::class, 'documento_id');
    }

    public function fragmentos(): HasMany
    {
        return $this->hasMany(CiraFragmento::class, 'version_id')->orderBy('orden');
    }
}
