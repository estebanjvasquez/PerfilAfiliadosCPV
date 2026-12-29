<?php

namespace App\Services\CiraWeb;

/** Fallo pasajero (sin conexión, tiempo agotado, 5xx). Nunca justifica retirar contenido. */
class FalloDeRed extends \RuntimeException
{
}
