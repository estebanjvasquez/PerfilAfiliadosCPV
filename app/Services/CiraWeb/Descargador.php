<?php

namespace App\Services\CiraWeb;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Sleep;

/**
 * TASK-0048: descarga una dirección con límites. Solo https y solo a una IP pública, que se comprueba y se fija antes de
 * conectar (un dominio no puede cambiar de IP entre la comprobación y la conexión). Cada redirección se valida igual que
 * la dirección inicial. Sin cookies, sin credenciales, sin proxy, sin compresión (evita bombas de descompresión).
 */
class Descargador
{
    public const AGENTE = 'CamaraPetroleraCIRA/1.0';

    public const MAX_BYTES = 2_000_000;

    private const REINTENTOS_MS = [1000, 3000];

    private const ESPERA_CORTA = 10;

    private float $ultima = 0;

    public function __construct(private readonly Destinos $destinos)
    {
    }

    /**
     * @param  callable(string): bool  $permitida  decide si una dirección (la inicial y cada redirección) entra en el alcance
     * @param  list<string>  $tipos  tipos de contenido aceptados
     * @return array{url: string, estado: int, cuerpo: string, tipo: string, etag: ?string, last_modified: ?string, robots: string}
     */
    public function traer(string $url, callable $permitida, int $pausaMs = 0, ?string $etag = null, ?string $modificado = null, array $tipos = ['text/html', 'application/xhtml+xml']): array
    {
        for ($intento = 0; ; $intento++) {
            try {
                return $this->seguir($url, $permitida, $pausaMs, $etag, $modificado, $tipos);
            } catch (FalloDeRed $e) {
                if ($intento >= count(self::REINTENTOS_MS)) {
                    throw $e;
                }
                Sleep::for(self::REINTENTOS_MS[$intento])->milliseconds();
            } catch (SitioPideEspera $e) {
                if ($intento > 0 || $e->segundos > self::ESPERA_CORTA) {
                    throw $e;
                }
                Sleep::for($e->segundos)->seconds();
            }
        }
    }

    private function seguir(string $url, callable $permitida, int $pausaMs, ?string $etag, ?string $modificado, array $tipos): array
    {
        $inicial = $url;
        for ($saltos = 0; $saltos <= 4; $saltos++) {
            if (! $permitida($url)) {
                throw new DestinoNoPermitido($url === $inicial ? 'fuera del alcance' : 'redirige fuera del alcance');
            }
            $r = $this->pedir($url, $pausaMs, $url === $inicial ? $etag : null, $url === $inicial ? $modificado : null, $tipos);
            if (! in_array($r->status(), [301, 302, 303, 307, 308], true)) {
                break;
            }
            $sigue = Direccion::resolver($r->header('Location'), $url);
            if ($sigue === null) {
                throw new DestinoNoPermitido('redirige a una dirección que no se puede visitar');
            }
            if ($sigue === $url) {
                break;
            }
            $url = $sigue;
        }
        $estado = $r->status();
        if ($estado >= 300 && $estado < 400 && $estado !== 304) {
            throw new DestinoNoPermitido('redirige sin fin');
        }
        if ($estado === 429 || $estado === 503) {
            throw new SitioPideEspera($this->espera($r->header('Retry-After'), $estado));
        }
        if ($estado >= 500 || $estado === 408 || $estado === 425) {
            throw new FalloDeRed("el sitio respondió {$estado}");
        }
        $tipo = strtolower(trim(explode(';', $r->header('Content-Type'))[0]));

        return [
            'url' => $url, 'estado' => $estado, 'tipo' => $tipo,
            'cuerpo' => $estado === 200 && in_array($tipo, $tipos, true) ? self::utf8($r->body(), $r->header('Content-Type')) : '',
            'etag' => mb_substr($r->header('ETag'), 0, 300) ?: null, 'last_modified' => mb_substr($r->header('Last-Modified'), 0, 100) ?: null,
            'robots' => strtolower($r->header('X-Robots-Tag')),
        ];
    }

    private function pedir(string $url, int $pausaMs, ?string $etag, ?string $modificado, array $tipos): Response
    {
        $host = (string) parse_url($url, PHP_URL_HOST);
        $ip = $this->destinos->ipPublica($host);
        $falta = $pausaMs - (int) ((microtime(true) - $this->ultima) * 1000);
        if ($this->ultima > 0 && $falta > 0) {
            Sleep::for($falta)->milliseconds();
        }
        $this->ultima = microtime(true);
        try {
            $r = Http::withHeaders(array_filter([
                'User-Agent' => self::AGENTE.' (indexador de la Camara Petrolera de Venezuela)', 'Accept' => implode(', ', $tipos), 'Accept-Encoding' => 'identity',
                'Accept-Language' => 'es', 'If-None-Match' => $etag, 'If-Modified-Since' => $modificado,
            ]))->withOptions([
                'allow_redirects' => false, 'decode_content' => false, 'verify' => true, 'proxy' => '', 'connect_timeout' => 5, 'timeout' => 15,
                'curl' => [
                    CURLOPT_RESOLVE => ["{$host}:443:{$ip}"], CURLOPT_IPRESOLVE => CURL_IPRESOLVE_V4, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
                    CURLOPT_NOPROGRESS => false, CURLOPT_PROGRESSFUNCTION => fn ($c, $total, $bajado) => max($total, $bajado) > self::MAX_BYTES ? 1 : 0,
                ],
            ])->get($url);
        } catch (\Throwable $e) {
            // El límite de tamaño corta la descarga con el error 42 de cURL, que llega como fallo de conexión. No es pasajero.
            if (str_contains($e->getMessage(), 'cURL error 42')) {
                throw new ContenidoNoAdmitido('pesa demasiado');
            }
            throw new FalloDeRed($e instanceof ConnectionException ? 'sin respuesta del sitio' : 'no se pudo leer la respuesta', 0, $e);
        }
        if (strlen($r->body()) > self::MAX_BYTES) {
            throw new ContenidoNoAdmitido('pesa demasiado');
        }
        if (! in_array(strtolower($r->header('Content-Encoding')), ['', 'identity'], true)) {
            throw new ContenidoNoAdmitido('llegó comprimida');
        }

        return $r;
    }

    private function espera(string $cabecera, int $estado): int
    {
        if (ctype_digit($cabecera)) {
            return min(86400, max(1, (int) $cabecera));
        }
        if ($cabecera !== '' && ($t = strtotime($cabecera)) !== false) {
            return min(86400, max(1, $t - Carbon::now()->getTimestamp()));
        }

        return $estado === 429 ? 3600 : 900;
    }

    private static function utf8(string $cuerpo, string $tipo): string
    {
        $juego = preg_match('/charset=["\']?([\w-]+)/i', $tipo, $m) || preg_match('/<meta[^>]+charset=["\']?([\w-]+)/i', substr($cuerpo, 0, 2048), $m) ? strtoupper($m[1]) : 'UTF-8';
        if ($juego !== 'UTF-8' && in_array($juego, ['ISO-8859-1', 'ISO-8859-15', 'WINDOWS-1252'], true)) {
            return mb_convert_encoding($cuerpo, 'UTF-8', $juego);
        }

        return mb_check_encoding($cuerpo, 'UTF-8') ? $cuerpo : mb_convert_encoding($cuerpo, 'UTF-8', 'Windows-1252');
    }
}
