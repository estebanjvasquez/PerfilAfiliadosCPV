<?php

namespace App\Services\CiraWeb;

use App\Services\Taxonomy\RobotsTxtChecker;

/**
 * TASK-0048: las reglas de robots.txt de un dominio. A diferencia del comprobador de taxonomía, distingue «no hay
 * archivo» (404: se puede recorrer) de «no se pudo leer» (se detiene: no se sabe qué está permitido).
 */
class Robots
{
    /** @param array{disallow: string[], allow: string[], crawlDelay: ?float} $reglas @param list<string> $mapas */
    private function __construct(private readonly array $reglas, public readonly array $mapas, public readonly ?string $senal)
    {
    }

    public static function leer(string $host, Descargador $red, int $pausaMs): self
    {
        $r = $red->traer("https://{$host}/robots.txt", fn (string $u) => parse_url($u, PHP_URL_HOST) === $host, $pausaMs, tipos: ['text/plain']);
        if ($r['estado'] === 200 && $r['tipo'] !== 'text/plain') {
            throw new FalloDeRed('robots.txt no es un archivo de texto');
        }
        if ($r['estado'] === 401 || $r['estado'] === 403) {
            throw new FalloDeRed('robots.txt no es accesible');
        }

        return self::deTexto($r['estado'] === 200 ? $r['cuerpo'] : '');
    }

    public static function deTexto(string $texto): self
    {
        preg_match_all('/^\s*sitemap\s*:\s*(\S+)/im', $texto, $mapas);
        preg_match('/^\s*content-signal\s*:\s*(.+)$/im', $texto, $senal);

        return new self((new RobotsTxtChecker)->parse($texto, explode('/', Descargador::AGENTE)[0]), array_slice($mapas[1], 0, 10), isset($senal[1]) ? mb_substr(trim($senal[1]), 0, 200) : null);
    }

    public function permite(string $url): bool
    {
        $ruta = (string) (parse_url($url, PHP_URL_PATH) ?: '/');
        $largo = fn (array $patrones) => collect($patrones)->filter(fn ($p) => preg_match('#^'.str_replace(['\*', '\$'], ['.*', '$'], preg_quote($p, '#')).'#', $ruta) || preg_match('#^'.str_replace(['\*', '\$'], ['.*', '$'], preg_quote(rawurldecode($p), '#')).'#', rawurldecode($ruta)))->map(fn ($p) => strlen($p))->max() ?? -1;

        return $largo($this->reglas['allow']) >= $largo($this->reglas['disallow']);
    }

    public function pausaMs(): int
    {
        return (int) min(60000, 1000 * ($this->reglas['crawlDelay'] ?? 0));
    }

    /** ¿El sitio permite expresamente usar su texto como entrada de un asistente? null = no lo dice. */
    public function permiteAsistente(): ?bool
    {
        return $this->senal !== null && preg_match('/ai-input\s*=\s*(yes|no)/i', $this->senal, $m) ? strtolower($m[1]) === 'yes' : null;
    }
}
