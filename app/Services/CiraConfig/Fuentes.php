<?php

namespace App\Services\CiraConfig;

/**
 * TASK-0041: las fuentes del buscador que el configurador puede apagar o pesar en el perfil de prueba de CIRA. Las claves
 * son las del Worker (`EvidenceList` en hybrid-search.ts); los pesos por omisión, los de `LIST_WEIGHTS`.
 */
final class Fuentes
{
    public const PREFIJO = 'cira_test.';

    public const CLAVE_SEDE_REGION = 'cira_test.lugar.sede_region';

    /** clave => [nombre, descripción, peso por omisión] */
    public const LISTA = [
        'structured' => ['Coincidencia exacta con lo declarado', 'Nombre de la empresa, sector, servicio, certificaciones y áreas de sostenibilidad de su perfil.', 2.5],
        'sector_focus' => ['Especialización por sector', 'Sube a las empresas cuyo sector principal o secundario, o la mayoría de sus servicios, es lo buscado.', 2.0],
        'lexical_taxonomy' => ['Categorías CPV por nombre', 'Categorías CPV asignadas a la empresa cuyo nombre o sinónimos contienen lo buscado.', 2.5],
        'canonical_cpv' => ['Vocabulario de la taxonomía', 'Términos, alias regionales y conceptos que llevan la palabra a su categoría CPV.', 2.0],
        'canonical_related' => ['Categorías vecinas', 'Categorías de la misma familia cuando no hay coincidencia directa.', 0.4],
        'lexical_experiencia' => ['Experiencias (texto literal)', 'Trabajos realizados cuya descripción contiene lo buscado.', 2.5],
        'fulltext' => ['Documento unificado (texto completo)', 'Todo el perfil en un solo texto, con búsqueda de texto completo en español.', 1.5],
        'service' => ['Servicios por significado', 'Servicios con significado parecido a lo buscado («similar a»).', 1.0],
        'experiencia' => ['Experiencias por significado', 'Trabajos realizados con significado parecido a lo buscado («similar a»).', 1.0],
        'taxonomy' => ['Categorías CPV por significado', 'Categorías CPV con significado parecido a lo buscado («similar a»).', 0.5],
        'name_typo' => ['Nombre con errores de tipeo', 'Nombres de empresa parecidos, solo si nada más coincidió.', 2.0],
    ];

    public static function existe(string $clave): bool
    {
        return array_key_exists($clave, self::LISTA);
    }

    public static function nombre(string $clave): string
    {
        return self::LISTA[$clave][0] ?? $clave;
    }

    public static function pesoOmision(string $clave): float
    {
        return (float) (self::LISTA[$clave][2] ?? 1.0);
    }

    public static function claveEncendida(string $clave): string
    {
        return self::PREFIJO.'fuente.'.$clave;
    }

    public static function clavePeso(string $clave): string
    {
        return self::PREFIJO.'peso.'.$clave;
    }
}
