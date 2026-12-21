<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;

/**
 * TASK-0041: un ajuste vigente del perfil de prueba de CIRA (mapa de lugares, vocabulario de prueba o regla del agente).
 * Lo lee el Worker solo para CIRA Test. Quitar un ajuste lo desactiva; no se borra, para poder revertir.
 */
class CiraConfigAjuste extends Model
{
    protected $connection = 'pgsql';

    protected $table = 'cira_config_ajustes';

    protected $guarded = ['id'];

    protected $casts = [
        'datos' => 'array',
        'activo' => 'boolean',
    ];
}
