<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;

/** Decisión de una persona sobre una propuesta de la IA. No aplica nada: las aprobadas son la lista de trabajo. */
class CiraInsightDecision extends Model
{
    protected $connection = 'pgsql';

    protected $table = 'cira_insight_decisions';

    protected $guarded = ['id'];

    public const DECISIONS = ['aprobada' => 'Aprobada', 'rechazada' => 'Rechazada'];
}
