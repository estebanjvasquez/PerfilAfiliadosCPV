<?php

namespace App\Services\CiraInsight;

use App\Services\CategoryAnalysis\CategoryAnalysisService;

/**
 * Categorías vigentes del catálogo más cercanas a una pregunta de CIRA: la frase completa y cada palabra de 4 letras o
 * más, con el mismo buscador del selector de categorías (TASK-0016). Son las únicas que la IA puede proponer.
 */
class CandidateCategories
{
    public const MAX = 12;

    /** Palabras demasiado genéricas para buscarlas solas en el catálogo. */
    private const STOPWORDS = ['empresa', 'empresas', 'venta', 'ventas', 'servicio', 'servicios', 'para', 'como', 'donde',
        'busco', 'buscar', 'necesito', 'quiero', 'dame', 'todas', 'todos', 'venezuela', 'caracas', 'maracaibo',
        'zulia', 'oriente', 'alquiler', 'fabricantes', 'proveedores', 'proveedor', 'compañia', 'información'];

    public function __construct(private readonly CategoryAnalysisService $catalog)
    {
    }

    /** @return list<array{categoria_id: int, nombre: string, ruta: string}> */
    public function forQuestion(string $question, bool $words = true): array
    {
        $question = mb_substr(trim($question), 0, 200);
        if ($question === '') {
            return [];
        }
        $words = ! $words ? [] : array_filter(preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($question)) ?: [], fn ($w) => mb_strlen($w) >= 4 && ! in_array($w, self::STOPWORDS, true));
        $ids = [];
        foreach (array_slice(array_values(array_unique(array_merge([$question], $words))), 0, 6) as $query) {
            $ids += $this->catalog->searchCatalog($query, 6);
        }

        return array_map(
            fn (array $c) => ['categoria_id' => (int) $c['category_id'], 'nombre' => (string) $c['name'], 'ruta' => (string) $c['breadcrumb']],
            $this->catalog->snapshot(array_slice(array_keys($ids), 0, self::MAX))
        );
    }
}
