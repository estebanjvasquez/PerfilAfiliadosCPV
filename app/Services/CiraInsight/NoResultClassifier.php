<?php

namespace App\Services\CiraInsight;

use App\Models\Empresa;
use Illuminate\Support\Facades\Cache;

/**
 * Clasifica una pregunta que no devolvió resultados, sin IA y sin costo (idea tomada del tablero CIRADashboard). En orden:
 * - empresa_afiliada: el texto es (casi) el nombre de una empresa del directorio, quizá mal escrito;
 * - prospecto: nombra una empresa (forma jurídica) o un RIF que no está en el directorio;
 * - ruido: 3 letras o menos, o sin vocales;
 * - fuera_de_alcance: necesidad ajena a la industria (lista corta y conservadora);
 * - fallo_buscador: el catálogo tiene categorías para la frase o para una de sus palabras y aun así no hubo resultados;
 * - falta_vocabulario: el catálogo no reconoce nada (sinónimo o categoría que falta).
 * Los casos dudosos se resuelven con «Analizar con IA».
 */
class NoResultClassifier
{
    public const CLASSES = [
        'fallo_buscador' => ['Fallo del buscador', 'El catálogo reconoce el término: revisar por qué no devolvió empresas.', 1],
        'empresa_afiliada' => ['Empresa del directorio', 'La empresa existe: revisar la búsqueda por nombre (variante o error de escritura).', 2],
        'prospecto' => ['Posible empresa no afiliada', 'Verificar si existe y si conviene invitarla.', 3],
        'falta_vocabulario' => ['Falta vocabulario', 'Agregar sinónimo o proponer la categoría.', 4],
        'fuera_de_alcance' => ['Fuera del alcance', 'Sin acción en el catálogo.', 5],
        'ruido' => ['Ruido', 'Sin acción.', 6],
    ];

    private const COMPANY = '/\b(c\.?\s?a|s\.?\s?a|s\.?\s?r\.?\s?l|rif|compa[ñn][ií]a|corporaci[oó]n|consorcio|inversiones)\b\.?|\b[jvgep]-?\d{6,9}(-?\d)?\b/iu';

    private const LEGAL = '/\b(c\.?\s?a|s\.?\s?a|s\.?\s?a\.?\s?c\.?\s?a|s\.?\s?r\.?\s?l|sucursal venezuela|de venezuela)\b\.?/iu';

    private const OUT_OF_SCOPE = '/\b(zapat\w*|vestidos? de novia|comida r[aá]pida|comida para (ganado|perros|gatos|mascotas)|restaurant\w*|pizza|receta\w*|clima|criptomoneda\w*|bitcoin|f[uú]tbol|b[eé]isbol|pel[ií]cula\w*|m[uú]sica|ganado|mascota\w*|perros?|gatos?|chistes?|loter[ií]a|hor[oó]scopo|novia|novio|farmacia|peluquer[ií]a|floristeri\w*|pasteler[ií]a|tortas?|gimnasio|guitarra|perfumes?|odontol\w*|veterinari\w*|costura)\b/iu';

    public function __construct(private readonly CandidateCategories $catalog)
    {
    }

    /** @return array{clase: string, etiqueta: string, accion: string, prioridad: int, categorias: list<string>} */
    public function classify(string $question): array
    {
        $q = mb_strtolower(trim($question));
        $letters = preg_replace('/[^\p{L}]/u', '', $q);
        $categories = [];
        $company = $this->affiliatedCompany($q);

        if ($company !== null) {
            $class = 'empresa_afiliada';
            $categories = [$company];
        } elseif (preg_match(self::COMPANY, $q)) {
            $class = 'prospecto';
        } elseif (mb_strlen($letters) <= 3 || ! preg_match('/[aeiouáéíóúü]/u', $letters)) {
            $class = 'ruido';
        } elseif (preg_match(self::OUT_OF_SCOPE, $q)) {
            $class = 'fuera_de_alcance';
        } else {
            try {
                $categories = array_slice(array_column($this->catalog->forQuestion($q, true), 'nombre'), 0, 3);
            } catch (\Throwable) {
                $categories = [];
            }
            $class = $categories === [] ? 'falta_vocabulario' : 'fallo_buscador';
        }
        [$label, $action, $priority] = self::CLASSES[$class];

        return ['clase' => $class, 'etiqueta' => $label, 'accion' => $action, 'prioridad' => $priority, 'categorias' => $categories];
    }

    /** Nombre de la empresa del directorio que la pregunta nombra, exacto o con hasta 2 letras de diferencia. */
    public function affiliatedCompany(string $question): ?string
    {
        $q = self::normalize(preg_replace('/^(busca(r)?|dame|informaci[oó]n( sobre)?|la empresa|empresa)\s+/u', '', $question));
        if (mb_strlen($q) < 4) {
            return null;
        }
        foreach ($this->companyNames() as $name => $keys) {
            foreach ($keys as $key) {
                if ($key === $q || (mb_strlen($q) >= 6 && mb_strlen($key) >= 6 && abs(strlen($key) - strlen($q)) <= 2 && levenshtein($key, $q) <= 2)) {
                    return $name;
                }
            }
        }

        return null;
    }

    /** @return array<string, list<string>> nombre => claves normalizadas (nombre completo sin forma jurídica y primera palabra larga) */
    private function companyNames(): array
    {
        return Cache::remember('cira-noresult-company-names', 600, function () {
            $names = [];
            foreach (Empresa::query()->whereNotNull('name')->pluck('name') as $name) {
                $full = self::normalize((string) $name);
                $first = explode(' ', $full)[0] ?? '';
                $names[(string) $name] = array_values(array_unique(array_filter([$full, mb_strlen($first) >= 6 ? $first : null])));
            }

            return $names;
        });
    }

    private static function normalize(string $text): string
    {
        $text = mb_strtolower($text);
        $text = preg_replace(self::LEGAL, ' ', $text);
        $text = strtr($text, ['á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u', 'ü' => 'u', 'ñ' => 'n']);

        return trim(preg_replace('/\s+/', ' ', preg_replace('/[^a-z0-9 ]/', ' ', $text)));
    }
}
