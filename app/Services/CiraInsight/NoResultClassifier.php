<?php

namespace App\Services\CiraInsight;

/**
 * Clasifica una pregunta que no devolvió resultados, sin IA y sin costo (idea tomada del tablero CIRADashboard):
 * - prospecto: nombra una empresa o un RIF (posible empresa no afiliada, interés comercial para la Cámara);
 * - ruido: 3 letras o menos, o sin vocales;
 * - fallo_buscador: el catálogo tiene categorías para el término y aun así no hubo resultados;
 * - falta_vocabulario: el catálogo no reconoce el término (sinónimo o categoría que falta).
 */
class NoResultClassifier
{
    public const CLASSES = [
        'fallo_buscador' => ['Fallo del buscador', 'El catálogo reconoce el término: revisar por qué no devolvió empresas.', 1],
        'prospecto' => ['Posible empresa no afiliada', 'Verificar si existe y si conviene invitarla.', 2],
        'falta_vocabulario' => ['Falta vocabulario', 'Agregar sinónimo o proponer la categoría.', 3],
        'ruido' => ['Ruido', 'Sin acción.', 4],
    ];

    private const COMPANY = '/\b(c\.?\s?a|s\.?\s?a|s\.?\s?r\.?\s?l|rif|compa[ñn][ií]a|corporaci[oó]n|consorcio|inversiones)\b\.?|\b[jvgep]-?\d{6,9}(-?\d)?\b/iu';

    public function __construct(private readonly CandidateCategories $catalog)
    {
    }

    /** @return array{clase: string, etiqueta: string, accion: string, prioridad: int, categorias: list<string>} */
    public function classify(string $question): array
    {
        $q = mb_strtolower(trim($question));
        $letters = preg_replace('/[^\p{L}]/u', '', $q);
        $categories = [];

        if (preg_match(self::COMPANY, $q)) {
            $class = 'prospecto';
        } elseif (mb_strlen($letters) <= 3 || ! preg_match('/[aeiouáéíóúü]/u', $letters)) {
            $class = 'ruido';
        } else {
            try {
                $categories = array_slice(array_column($this->catalog->forQuestion($q, false), 'nombre'), 0, 3);
            } catch (\Throwable) {
                $categories = [];
            }
            $class = $categories === [] ? 'falta_vocabulario' : 'fallo_buscador';
        }
        [$label, $action, $priority] = self::CLASSES[$class];

        return ['clase' => $class, 'etiqueta' => $label, 'accion' => $action, 'prioridad' => $priority, 'categorias' => $categories];
    }
}
