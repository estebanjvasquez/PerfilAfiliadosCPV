<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;

/** TASK-0048: el trozo de una página que se busca y se cita. */
class CiraFragmento extends Model
{
    public $timestamps = false;

    protected $connection = 'pgsql';

    protected $table = 'cira_fragmentos';

    protected $guarded = ['id'];

    /** La referencia que guarda una respuesta. Cambia si cambia el texto: siempre señala la versión exacta. */
    public function referencia(): string
    {
        return "d{$this->documento_id}.{$this->orden}-".substr($this->huella, 0, 8);
    }
}
