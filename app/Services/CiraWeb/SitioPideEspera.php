<?php

namespace App\Services\CiraWeb;

/** El sitio pidió bajar el ritmo (429 o 503 con Retry-After). El recorrido se detiene y sigue más tarde. */
class SitioPideEspera extends \RuntimeException
{
    public function __construct(public readonly int $segundos)
    {
        parent::__construct("el sitio pidió esperar {$segundos} segundos");
    }
}
