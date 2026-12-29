<?php

namespace App\Services\CiraWeb;

/** TASK-0048: parte las secciones en trozos que se pueden citar. Corta entre líneas o entre frases, nunca a mitad de una. */
class Fragmentador
{
    private const MAX = 900;

    /**
     * @param  list<array{titulo: ?string, texto: string}>  $secciones
     * @return list<array{seccion: ?string, texto: string, huella: string}>
     */
    public static function partir(array $secciones): array
    {
        $salida = [];
        foreach ($secciones as $s) {
            $trozo = '';
            $guardar = function () use (&$trozo, &$salida, $s): void {
                if (trim($trozo) !== '') {
                    $salida[] = ['seccion' => $s['titulo'], 'texto' => trim($trozo), 'huella' => hash('sha256', Extractor::llano($s['titulo'].'|'.trim($trozo)))];
                }
                $trozo = '';
            };
            foreach (explode("\n", $s['texto']) as $linea) {
                $partes = mb_strlen($linea) > self::MAX ? (preg_split('/(?<=[.;!?])\s+(?=\S)/u', $linea) ?: [$linea]) : [$linea];
                foreach ($partes as $i => $p) {
                    if ($trozo !== '' && mb_strlen($trozo) + mb_strlen($p) + 1 > self::MAX) {
                        $guardar();
                    }
                    $trozo .= ($trozo === '' ? '' : ($i > 0 ? ' ' : "\n")).$p;
                }
            }
            $guardar();
        }

        return $salida;
    }
}
