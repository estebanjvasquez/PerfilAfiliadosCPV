<?php

namespace App\Services\CiraWeb;

use App\Models\Cira\CiraSitio;

/**
 * TASK-0048: qué direcciones se pueden visitar. Una sola forma por página (canónica), solo https, solo los dominios, rutas
 * y exclusiones del sitio. Las direcciones con parámetros no se siguen: es la forma más común de recorrido infinito.
 */
final class Direccion
{
    private const SEGUIMIENTO = '/^(utm_|fbclid$|gclid$|mc_|_ga$|ref$|igshid$)/i';

    private const NO_ES_PAGINA = '/\.(jpe?g|png|gif|webp|svg|ico|avif|mp[34]|avi|mov|webm|wav|zip|rar|7z|gz|exe|dmg|apk|css|js|json|xml|rss|woff2?|ttf|ics|pdf|docx?|xlsx?|pptx?|csv)$/i';

    /** Forma única de la dirección, o null si no es una página https que se pueda visitar. */
    public static function canonica(string $url): ?string
    {
        $url = trim($url);
        if ($url === '' || strlen($url) > 1000 || preg_match('/[\x00-\x20\x7F\\\\]/', $url)) {
            return null;
        }
        $p = parse_url($url);
        if (! is_array($p) || strtolower($p['scheme'] ?? '') !== 'https' || empty($p['host']) || isset($p['user']) || isset($p['pass']) || (isset($p['port']) && (int) $p['port'] !== 443)) {
            return null;
        }
        $host = rtrim(strtolower($p['host']), '.');
        // Nombre de dominio normal: ni una IP escrita de cualquier forma, ni «localhost», ni nombres internos.
        if (! preg_match('/^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/', $host) || preg_match('/\.(local|localhost|internal|lan|home|corp|arpa)$/', $host)) {
            return null;
        }
        foreach (explode('&', $p['query'] ?? '') as $q) {
            if ($q !== '' && ! preg_match(self::SEGUIMIENTO, explode('=', $q)[0])) {
                return null;
            }
        }
        $ruta = self::ruta($p['path'] ?? '/');
        if ($ruta === null) {
            return null;
        }

        return "https://{$host}{$ruta}";
    }

    /** Dirección absoluta de un enlace encontrado en una página. */
    public static function resolver(string $enlace, string $desde): ?string
    {
        $enlace = trim(html_entity_decode($enlace, ENT_QUOTES | ENT_HTML5));
        if ($enlace === '' || $enlace[0] === '#') {
            return null;
        }
        $b = parse_url($desde);
        if (preg_match('#^[a-z][a-z0-9+.-]*:#i', $enlace)) {
            return self::canonica($enlace);
        }
        $origen = 'https://'.($b['host'] ?? '');
        $base = $b['path'] ?? '/';

        return self::canonica(match (true) {
            str_starts_with($enlace, '//') => 'https:'.$enlace,
            $enlace[0] === '/' => $origen.$enlace,
            $enlace[0] === '?' => $origen.$base.$enlace,
            default => $origen.substr($base, 0, (int) strrpos($base, '/') + 1).$enlace,
        });
    }

    /** @param list<string> $dominios nombres exactos; un subdominio hay que anotarlo aparte */
    public static function enDominio(string $url, array $dominios): bool
    {
        return in_array(strtolower((string) parse_url($url, PHP_URL_HOST)), $dominios, true);
    }

    public static function permitida(string $canonica, CiraSitio $sitio): bool
    {
        if (! self::enDominio($canonica, $sitio->dominios)) {
            return false;
        }
        $ruta = rawurldecode((string) (parse_url($canonica, PHP_URL_PATH) ?: '/'));
        $coincide = fn (string $patron) => (bool) preg_match('#^'.str_replace('\*', '.*', preg_quote('/'.ltrim(rawurldecode($patron), '/'), '#')).'#u', $ruta);

        return collect($sitio->rutas_permitidas)->contains($coincide) && ! collect($sitio->exclusiones)->contains($coincide);
    }

    public static function esPagina(string $canonica): bool
    {
        return ! preg_match(self::NO_ES_PAGINA, (string) parse_url($canonica, PHP_URL_PATH));
    }

    private static function ruta(string $ruta): ?string
    {
        // Una barra o un punto escondidos en la codificación sirven para saltarse las rutas permitidas.
        if (preg_match('/%(00|2f|5c|0[ad])/i', $ruta)) {
            return null;
        }
        $partes = [];
        foreach (explode('/', rawurldecode($ruta)) as $s) {
            if ($s === '..') {
                array_pop($partes);
            } elseif ($s !== '' && $s !== '.') {
                $partes[] = $s;
            }
        }
        // Calendarios y enlaces relativos mal hechos crean rutas que crecen sin fin.
        if (count($partes) > 8 || ($partes !== [] && max(array_count_values($partes)) > 2)) {
            return null;
        }
        $final = '/'.implode('/', array_map(fn ($s) => str_replace(['%2C', '%3A', '%40', '%2B', '%3D', '%21', '%28', '%29', '%27', '%2A', '%24', '%26', '%3B'], [',', ':', '@', '+', '=', '!', '(', ')', "'", '*', '$', '&', ';'], rawurlencode($s)), $partes));
        if ($final !== '/' && (str_ends_with($ruta, '/') || str_ends_with($ruta, '/.') || str_ends_with($ruta, '/..'))) {
            $final .= '/';
        }

        return strlen($final) <= 600 ? $final : null;
    }
}
