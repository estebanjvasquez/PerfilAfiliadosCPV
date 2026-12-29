<?php

namespace App\Jobs;

use App\Models\Cira\CiraSitio;
use App\Services\CiraWeb\Sincronizador;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;

/** TASK-0048: un recorrido pedido desde el panel. Corto: lo que no alcance lo sigue el comando programado. */
class SincronizarSitioCira implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;

    public int $tries = 1;

    public int $timeout = 180;

    public function __construct(public readonly int $sitioId, public readonly string $tipo)
    {
    }

    public function handle(Sincronizador $sincronizador): void
    {
        $sitio = CiraSitio::query()->find($this->sitioId);
        if ($sitio === null || ! $sitio->activo || ($this->tipo !== 'previa' && ! $sitio->recorrible())) {
            return;
        }
        @set_time_limit($this->timeout);
        $sincronizador->ejecutar($sitio, $this->tipo, 60);
    }
}
