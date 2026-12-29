<?php

namespace App\Services\CiraWeb;

/** El contenido no se puede procesar (tamaño, compresión). No es un fallo pasajero ni una baja. */
class ContenidoNoAdmitido extends \RuntimeException
{
}
