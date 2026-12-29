<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;

/** TASK-0048: una pregunta informativa hecha a CIRA, qué se citó y qué faltó. La escribe el Worker; el panel solo la lee. */
class CiraConsultaDocumental extends Model
{
    public $timestamps = false;

    protected $connection = 'pgsql';

    protected $table = 'cira_consultas_documentales';

    protected $guarded = ['id'];

    protected $casts = ['fragmentos' => 'array', 'falta' => 'array', 'fallo' => 'boolean', 'created_at' => 'datetime'];
}
