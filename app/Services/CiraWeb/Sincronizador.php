<?php

namespace App\Services\CiraWeb;

use App\Models\Cira\CiraDocumento;
use App\Models\Cira\CiraDocumentoVersion;
use App\Models\Cira\CiraSincronizacion;
use App\Models\Cira\CiraSitio;
use DOMDocument;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0048: recorre un sitio web aprobado y mantiene al día lo que CIRA puede citar.
 *
 * Un CICLO visita todas las páginas conocidas una vez. Si no cabe en los límites de una ejecución, la siguiente lo continúa
 * (también después de una caída). Lo hallado se guarda aparte (`cira_documentos.resultado`, versiones «lista») y se publica
 * de una vez, en una transacción, cuando el ciclo termina: CIRA nunca ve un sitio a medias.
 *
 * Qué retira contenido: 410; 404 o salida del alcance en dos ciclos seguidos; una indicación de no indexar; una persona.
 * Qué NO lo retira: un fallo de red, un 5xx, un mapa del sitio incompleto, robots.txt ilegible o una página vacía de golpe.
 */
class Sincronizador
{
    private const LATIDO_VENCE_MIN = 20;

    private const MAX_URLS = 5000;

    private const MAX_MAPAS = 20;

    private const FALLOS_SEGUIDOS = 3;

    private const MIN_TEXTO = 80;

    /** Más bajas que esto a la vez, y más de la mitad de lo publicado, parecen un sitio roto y no una limpieza. */
    private const BAJAS_NORMALES = 5;

    public function __construct(private readonly Descargador $red, private readonly Extractor $extractor)
    {
    }

    /** @param 'programada'|'manual'|'previa' $tipo */
    public function ejecutar(CiraSitio $sitio, string $tipo = 'programada', ?int $maxSegundos = null): ?CiraSincronizacion
    {
        if ($sitio->trashed() || ! $sitio->activo || ($tipo !== 'previa' && ! $sitio->recorrible())) {
            throw new \DomainException('Este sitio está en pausa, quitado o sin aprobar.');
        }
        $corrida = $this->tomarTurno($sitio, $tipo);
        if ($corrida === null) {
            return null;
        }
        $limite = microtime(true) + min($maxSegundos ?? $sitio->max_segundos, $sitio->max_segundos);
        try {
            $tipo === 'previa' ? $this->previa($sitio, $corrida, $limite) : $this->recorrer($sitio, $corrida, $limite);
        } catch (SitioPideEspera $e) {
            $this->cerrar($sitio, $corrida, 'parcial', $e->getMessage(), $e->segundos);
        } catch (\DomainException $e) {
            $this->cerrar($sitio, $corrida, 'parcial', $e->getMessage(), 3600);
        } catch (FalloDeRed|DestinoNoPermitido|ContenidoNoAdmitido $e) {
            $n = $sitio->fallos_seguidos + 1;
            $this->cerrar($sitio, $corrida, 'fallida', $e->getMessage(), min(86400, 3600 * 2 ** min(5, $n - 1)), $n);
        } catch (\Throwable $e) {
            $this->cerrar($sitio, $corrida, 'fallida', 'error interno: '.class_basename($e), 3600, $sitio->fallos_seguidos + 1);
            throw $e;
        }

        return $corrida->refresh();
    }

    /** Bloqueo por fila y no por sesión: funciona detrás de un agrupador de conexiones y se libera solo si el proceso muere. */
    private function tomarTurno(CiraSitio $sitio, string $tipo): ?CiraSincronizacion
    {
        CiraSincronizacion::query()->where('sitio_id', $sitio->id)->where('estado', 'en_curso')->where('latido_at', '<', now()->subMinutes(self::LATIDO_VENCE_MIN))
            ->update(['estado' => 'interrumpida', 'fin_at' => now(), 'error' => 'el proceso se detuvo antes de terminar']);
        $creada = DB::connection('pgsql')->table('cira_sincronizaciones')->insertOrIgnore(['sitio_id' => $sitio->id, 'tipo' => $tipo, 'usuario_id' => Auth::id(), 'inicio_at' => now(), 'latido_at' => now()]);

        return $creada ? CiraSincronizacion::query()->where('sitio_id', $sitio->id)->where('estado', 'en_curso')->firstOrFail() : null;
    }

    private function cerrar(CiraSitio $sitio, CiraSincronizacion $c, string $estado, ?string $error, int $segundos, int $fallos = 0): void
    {
        $c->update(['estado' => $estado, 'error' => $error, 'fin_at' => now(), 'latido_at' => now()]);
        if ($c->tipo !== 'previa') {
            $sitio->refresh()->update(['proxima_at' => now()->addSeconds($segundos), 'fallos_seguidos' => $fallos, 'aviso' => $error ?? $c->conteo['aviso'] ?? null]);
        }
    }

    /** @return array<string, Robots> */
    private function robots(CiraSitio $sitio): array
    {
        $r = [];
        foreach ($sitio->dominios as $d) {
            $r[$d] = Robots::leer($d, $this->red, $sitio->pausa_ms);
        }

        return $r;
    }

    private function recorrer(CiraSitio $sitio, CiraSincronizacion $corrida, float $limite): void
    {
        $robots = $this->robots($sitio);
        $sitio->update(['senal_robots' => collect($robots)->map(fn (Robots $r, string $d) => $r->senal ? "{$d}: {$r->senal}" : null)->filter()->implode(' · ') ?: null]);
        $conteo = ['visitadas' => 0, 'sin_cambios' => 0, 'cambiadas' => 0, 'fallos' => 0, 'descubiertas' => 0];
        if ($sitio->ciclo_desde === null) {
            $sitio->update(['ciclo_desde' => now()]);
            $conteo['descubiertas'] += $this->descubrir($sitio, [$sitio->url_base, ...$this->mapas($sitio, $robots, $conteo, $limite)]);
        } else {
            // Se retoma un ciclo: lo que falló en el turno anterior merece otra oportunidad antes de publicar.
            $sitio->documentos()->whereRaw("resultado->>'estado' = 'fallo'")->update(['visitado_at' => null]);
        }
        $seguidos = 0;
        while (($d = $this->siguiente($sitio)) !== null) {
            if ($conteo['visitadas'] >= $sitio->max_paginas || microtime(true) >= $limite || ! $sitio->refresh()->recorrible()) {
                $corrida->update(['conteo' => $conteo]);
                $this->cerrar($sitio, $corrida, 'parcial', null, $sitio->recorrible() ? 900 : 3600);

                return;
            }
            $r = $this->visitar($sitio, $d, $robots, $corrida, $conteo);
            $conteo['visitadas']++;
            $corrida->update(['conteo' => $conteo, 'latido_at' => now()]);
            $seguidos = $r['estado'] === 'fallo' ? $seguidos + 1 : 0;
            // Varias páginas rotas no son un sitio caído: lo decide la dirección de inicio.
            if ($seguidos >= self::FALLOS_SEGUIDOS && $this->examinar($sitio, (string) Direccion::canonica($sitio->url_base), $robots)['estado'] !== 'fallo') {
                $seguidos = 0;
            } elseif ($seguidos >= self::FALLOS_SEGUIDOS) {
                throw new FalloDeRed('varias páginas seguidas no respondieron: '.$r['motivo']);
            }
        }
        $conteo += $this->publicar($sitio, $corrida);
        $corrida->update(['conteo' => $conteo]);
        $this->cerrar($sitio, $corrida, 'completa', null, $sitio->frecuencia_horas * 3600);
    }

    private function siguiente(CiraSitio $sitio): ?CiraDocumento
    {
        return $sitio->documentos()->where('estado', '!=', 'bloqueado')
            ->where(fn ($q) => $q->whereNull('visitado_at')->orWhere('visitado_at', '<', $sitio->ciclo_desde))
            ->orderByRaw("(estado = 'publicado') desc")->orderByRaw('visitado_at nulls first')->orderBy('id')->first();
    }

    /** @param list<string> $urls */
    private function descubrir(CiraSitio $sitio, array $urls): int
    {
        $filas = [];
        foreach ($urls as $u) {
            $c = Direccion::canonica($u);
            if ($c !== null && Direccion::permitida($c, $sitio)) {
                $filas[$c] = ['sitio_id' => $sitio->id, 'url_canonica' => $c];
            }
        }
        $cupo = self::MAX_URLS - $sitio->documentos()->count();

        return $filas === [] || $cupo <= 0 ? 0 : DB::connection('pgsql')->table('cira_documentos')->insertOrIgnore(array_slice(array_values($filas), 0, $cupo));
    }

    /** Direcciones de los mapas del sitio. Un mapa que falla no detiene nada: también se descubre por enlaces. @return list<string> */
    private function mapas(CiraSitio $sitio, array $robots, array &$conteo, float $limite): array
    {
        $cola = [];
        foreach ($robots as $d => $r) {
            $cola = [...$cola, ...($r->mapas ?: ["https://{$d}/sitemap.xml"])];
        }
        $urls = $vistos = [];
        $alcance = fn (string $u) => Direccion::enDominio($u, $sitio->dominios);
        while ($cola !== [] && microtime(true) < $limite && count($vistos) < self::MAX_MAPAS && count($urls) < self::MAX_URLS) {
            $m = Direccion::canonica((string) array_shift($cola));
            if ($m === null || isset($vistos[$m]) || ! $alcance($m)) {
                continue;
            }
            $vistos[$m] = true;
            try {
                $r = $this->red->traer($m, $alcance, $this->pausa($sitio, $robots, $m), tipos: ['application/xml', 'text/xml']);
            } catch (FalloDeRed|DestinoNoPermitido|ContenidoNoAdmitido) {
                $conteo['mapas_con_fallo'] = ($conteo['mapas_con_fallo'] ?? 0) + 1;

                continue;
            }
            // Un mapa del sitio no necesita DOCTYPE; aceptarlo abriría la puerta a entidades externas.
            $dom = new DOMDocument;
            if ($r['cuerpo'] === '' || stripos($r['cuerpo'], '<!DOCTYPE') !== false || ! @$dom->loadXML($r['cuerpo'], LIBXML_NONET)) {
                continue;
            }
            foreach ($dom->getElementsByTagName('loc') as $loc) {
                $loc->parentNode?->nodeName === 'sitemap' ? $cola[] = trim($loc->textContent) : $urls[] = trim($loc->textContent);
            }
        }

        return array_slice($urls, 0, self::MAX_URLS);
    }

    private function pausa(CiraSitio $sitio, array $robots, string $url): int
    {
        return max($sitio->pausa_ms, ($robots[(string) parse_url($url, PHP_URL_HOST)] ?? null)?->pausaMs() ?? 0);
    }

    /** Visita una página y guarda qué hacer con ella al publicar. @return array<string, mixed> */
    private function visitar(CiraSitio $sitio, CiraDocumento $d, array $robots, CiraSincronizacion $corrida, array &$conteo): array
    {
        $r = $this->examinar($sitio, $d->url_canonica, $robots, $d->estado === 'publicado' ? $d : null);
        $conteo['descubiertas'] += $this->descubrir($sitio, $r['enlaces']);
        unset($r['enlaces']);
        if ($r['estado'] === 'texto') {
            $r = $this->guardarVersion($d, $r, $corrida);
        }
        $conteo[$r['estado'] === 'fallo' ? 'fallos' : ($r['estado'] === 'sin_cambios' ? 'sin_cambios' : 'cambiadas')]++;
        $d->update(['resultado' => $r, 'visitado_at' => now()]);

        return $r;
    }

    /**
     * Descarga y clasifica una dirección, sin escribir nada. Lo usan el recorrido y la vista previa.
     *
     * @return array<string, mixed> estado: texto | sin_cambios | fallo | baja | baja_definitiva | omitido | duplicado | redirigido
     */
    private function examinar(CiraSitio $sitio, string $url, array $robots, ?CiraDocumento $conocido = null): array
    {
        $r = ['estado' => 'omitido', 'motivo' => null, 'http' => null, 'enlaces' => []];
        if (! Direccion::permitida($url, $sitio)) {
            return ['motivo' => 'fuera del alcance'] + $r;
        }
        if (! Direccion::esPagina($url)) {
            return ['motivo' => 'archivo adjunto: no se lee, conviene cargarlo como fuente'] + $r;
        }
        $permitida = fn (string $u) => Direccion::permitida($u, $sitio) && ($robots[(string) parse_url($u, PHP_URL_HOST)] ?? null)?->permite($u);
        if (! $permitida($url)) {
            return ['motivo' => 'el sitio pide no visitarla (robots.txt)'] + $r;
        }
        try {
            $p = $this->red->traer($url, $permitida, $this->pausa($sitio, $robots, $url), $conocido?->etag, $conocido?->last_modified);
        } catch (FalloDeRed $e) {
            return ['estado' => 'fallo', 'motivo' => $e->getMessage()] + $r;
        } catch (DestinoNoPermitido $e) {
            return ['estado' => 'baja', 'motivo' => $e->getMessage()] + $r;
        } catch (ContenidoNoAdmitido $e) {
            return ['motivo' => $e->getMessage()] + $r;
        }
        $r['http'] = $p['estado'];
        if ($p['estado'] === 304) {
            return ['estado' => 'sin_cambios'] + $r;
        }
        if ($p['estado'] === 410) {
            return ['estado' => 'baja_definitiva', 'motivo' => 'el sitio la retiró'] + $r;
        }
        if ($p['estado'] === 404) {
            return ['estado' => 'baja', 'motivo' => 'no existe'] + $r;
        }
        if ($p['estado'] !== 200) {
            // Un 401 o 403 puede ser un bloqueo al robot: no prueba que el contenido se haya retirado.
            return ['estado' => 'fallo', 'motivo' => "el sitio respondió {$p['estado']}"] + $r;
        }
        if ($p['url'] !== $url) {
            return ['estado' => 'redirigido', 'motivo' => 'cambió de dirección', 'destino' => $p['url'], 'enlaces' => [$p['url']]] + $r;
        }
        if ($p['cuerpo'] === '') {
            return ['motivo' => 'no es una página web ('.($p['tipo'] ?: 'sin tipo').')'] + $r;
        }
        $x = $this->extractor->leer($p['cuerpo'], $url);
        if ($x['no_indexar'] || str_contains($p['robots'], 'noindex') || str_contains($p['robots'], 'none')) {
            return ['estado' => 'baja_definitiva', 'motivo' => 'el sitio pide no indexarla'] + $r;
        }
        $r['enlaces'] = $x['enlaces'];
        if ($x['canonica'] !== null && $x['canonica'] !== $url && $permitida($x['canonica'])) {
            return ['estado' => 'duplicado', 'motivo' => 'la página indica otra dirección principal', 'destino' => $x['canonica'], 'enlaces' => [...$x['enlaces'], $x['canonica']]] + $r;
        }
        $texto = implode("\n", array_map(fn ($s) => trim(($s['titulo'] ?? '')."\n".$s['texto']), $x['secciones']));
        if ($x['titulo'] === '' || mb_strlen($texto) < self::MIN_TEXTO) {
            return ['estado' => $conocido ? 'fallo' : 'omitido', 'motivo' => 'sin texto que se pueda leer'] + $r;
        }

        return [
            'estado' => 'texto', 'titulo' => $x['titulo'], 'idioma' => $x['idioma'], 'publicado' => $x['publicado'], 'modificado' => $x['modificado'],
            'secciones' => $x['secciones'], 'texto' => $texto, 'motivos' => Extractor::motivosDeRevision($x['titulo']."\n".$texto),
            'hash' => hash('sha256', $x['titulo']."\n".$texto."\n".$x['publicado']), 'etag' => $p['etag'], 'last_modified' => $p['last_modified'],
        ] + $r;
    }

    /** Guarda el texto nuevo como versión «lista» o reconoce que ya se tenía. */
    private function guardarVersion(CiraDocumento $d, array $r, CiraSincronizacion $corrida): array
    {
        $resto = ['http' => $r['http'], 'etag' => $r['etag'], 'last_modified' => $r['last_modified'], 'motivos' => $r['motivos'], 'motivo' => null];

        return DB::connection('pgsql')->transaction(function () use ($d, $r, $corrida, $resto): array {
            $v = $d->versiones()->where('hash', $r['hash'])->first();
            if ($v !== null && ((int) $v->id === (int) $d->version_vigente_id || (int) $v->id === (int) $d->version_pendiente_id)) {
                return ['estado' => (int) $v->id === (int) $d->version_vigente_id ? 'sin_cambios' : 'sin_decidir'] + $resto;
            }
            // Una persona la rechazó o volvió atrás: que el sitio siga igual no la publica otra vez.
            if ($v !== null && in_array($v->estado, ['rechazada', 'revertida'], true)) {
                return ['estado' => 'descartada', 'motivo' => $v->estado === 'rechazada' ? 'contenido rechazado en la revisión' : 'se volvió a una versión anterior'] + $resto;
            }
            if ($v === null) {
                $v = $d->versiones()->create([
                    'n' => 1 + (int) $d->versiones()->max('n'), 'hash' => $r['hash'], 'titulo' => $r['titulo'], 'idioma' => $r['idioma'], 'texto' => $r['texto'], 'secciones' => $r['secciones'],
                    'publicado' => $r['publicado'], 'modificado' => $r['modificado'], 'motivos' => $r['motivos'], 'sincronizacion_id' => $corrida->id, 'created_at' => now(),
                ]);
                $a = Extractor::llano($r['titulo']);
                foreach (Fragmentador::partir($r['secciones']) as $i => $f) {
                    DB::connection('pgsql')->insert("insert into cira_fragmentos (version_id, documento_id, orden, seccion, texto, huella, busqueda) values (?, ?, ?, ?, ?, ?,
                        setweight(to_tsvector('spanish', ?), 'A') || setweight(to_tsvector('spanish', ?), 'B') || setweight(to_tsvector('spanish', ?), 'C'))",
                        [$v->id, $d->id, $i + 1, $f['seccion'], $f['texto'], $f['huella'], $a, Extractor::llano((string) $f['seccion']), Extractor::llano($f['texto'])]);
                }
            }

            return ['estado' => 'version', 'version_id' => $v->id, 'revocada' => $v->estado === 'revocada'] + $resto;
        });
    }

    /**
     * Cierra el ciclo: aplica todos los resultados en una transacción. Relee el sitio y cada página con bloqueo, así una
     * pausa, una revocación o una decisión tomada durante el recorrido siempre gana.
     *
     * @return array<string, mixed>
     */
    private function publicar(CiraSitio $sitio, CiraSincronizacion $corrida): array
    {
        return DB::connection('pgsql')->transaction(function () use ($sitio, $corrida): array {
            $s = CiraSitio::query()->withTrashed()->lockForUpdate()->findOrFail($sitio->id);
            if (! $s->recorrible()) {
                throw new \DomainException('El sitio se detuvo durante el recorrido.');
            }
            $n = ['altas' => 0, 'actualizadas' => 0, 'en_revision' => 0, 'bajas' => 0, 'repetidas' => 0, 'aviso' => null];
            $docs = $s->documentos()->lockForUpdate()->whereNotNull('resultado')->where('estado', '!=', 'bloqueado')->orderBy('id')->get()->keyBy('id');
            $porUrl = $s->documentos()->pluck('id', 'url_canonica');

            $confirmadas = $docs->filter(fn (CiraDocumento $d) => $d->estado === 'publicado' && in_array($d->resultado['estado'], ['baja', 'baja_definitiva'], true) && ($d->resultado['estado'] === 'baja_definitiva' || $d->bajas_seguidas >= 1));
            $retener = $confirmadas->count() > self::BAJAS_NORMALES && $confirmadas->count() * 2 > $s->documentos()->where('estado', 'publicado')->count();
            if ($retener) {
                $n['aviso'] = "{$confirmadas->count()} páginas publicadas desaparecieron a la vez. No se retiraron: revise el sitio.";
            }

            foreach ($docs as $d) {
                $r = $d->resultado;
                $base = ['resultado' => null, 'http_estado' => $r['http'], 'fallos_seguidos' => 0, 'bajas_seguidas' => 0];
                $guardado = ['etag' => $r['etag'] ?? $d->etag, 'last_modified' => $r['last_modified'] ?? $d->last_modified];
                switch ($r['estado']) {
                    case 'sin_cambios':
                        $this->soltarPendiente($d);
                        $d->update($base + $guardado + ['comprobado_at' => $d->visitado_at, 'motivo' => null, 'version_pendiente_id' => null]);
                        break;
                    case 'sin_decidir':
                    case 'descartada':
                        // Sin ETag: mientras lo publicado no sea lo que hay en el sitio, hay que volver a leer la página completa.
                        $d->update($base + ['etag' => null, 'last_modified' => null] + ($d->estado === 'publicado' || $r['estado'] === 'sin_decidir' ? [] : ['estado' => 'omitido', 'motivo' => $r['motivo']]));
                        break;
                    case 'fallo':
                        $d->update(['resultado' => null, 'http_estado' => $r['http'], 'fallos_seguidos' => $d->fallos_seguidos + 1, 'motivo' => $r['motivo']]);
                        break;
                    case 'baja':
                    case 'baja_definitiva':
                        if ($d->estado !== 'publicado') {
                            $d->update($base + ['estado' => $d->estado === 'en_revision' && $r['estado'] === 'baja' ? 'en_revision' : 'omitido', 'motivo' => $r['motivo']]);
                        } elseif ($retener || ! $confirmadas->has($d->id)) {
                            $d->update(['bajas_seguidas' => $d->bajas_seguidas + 1, 'motivo' => $r['motivo'].' (se confirma en el próximo recorrido)'] + $base);
                        } else {
                            $this->sacar($d, 'retirado', $r['motivo'], $base);
                            $n['bajas']++;
                        }
                        break;
                    case 'version':
                        $this->aplicarVersion($s, $d, $r, $base + $guardado, $n);
                        break;
                    case 'redirigido':
                    case 'duplicado':
                        break; // Después: dependen de cómo quedó la página de destino.
                    default:
                        $d->estado === 'publicado' && $n['bajas']++;
                        $this->sacar($d, 'omitido', $r['motivo'], $base);
                }
            }

            foreach ($docs as $d) {
                $r = $d->resultado;
                if ($r === null) {
                    continue;
                }
                $destino = $s->documentos()->find($porUrl[$r['destino']] ?? 0);
                $base = ['resultado' => null, 'http_estado' => $r['http'], 'fallos_seguidos' => 0, 'bajas_seguidas' => 0];
                // Lo publicado no sale hasta que su nueva dirección esté publicada (o en otra de las decisiones ya tomadas).
                if ($d->estado === 'publicado' && ! in_array($destino?->estado, ['publicado', 'bloqueado'], true)) {
                    $d->update($base + ['motivo' => $r['motivo'].'; la nueva dirección aún no está publicada']);

                    continue;
                }
                $n['repetidas']++;
                $this->sacar($d, $r['estado'], $r['motivo'], $base + ['apunta_a' => $destino?->id]);
            }
            $s->update(['ciclo_desde' => null, 'publicado_at' => now()]);

            return array_filter($n, fn ($v) => $v !== null);
        });
    }

    private function aplicarVersion(CiraSitio $s, CiraDocumento $d, array $r, array $base, array &$n): void
    {
        $v = CiraDocumentoVersion::query()->lockForUpdate()->findOrFail($r['version_id']);
        $igual = CiraDocumento::query()->where('sitio_id', $s->id)->where('id', '!=', $d->id)->where('estado', 'publicado')
            ->whereHas('vigente', fn ($q) => $q->where('hash', $v->hash))->orderBy('id')->first();
        if ($igual !== null) {
            $n['repetidas']++;
            $this->sacar($d, 'duplicado', 'mismo texto que otra página', $base + ['apunta_a' => $igual->id]);

            return;
        }
        if ($s->politica_actualizacion === 'revision' || $r['motivos'] !== [] || $r['revocada']) {
            // Lo publicado sigue hasta que alguien decida o venza su plazo: `comprobado_at` no se renueva.
            $this->soltarPendiente($d);
            $v->update(['estado' => 'pendiente']);
            $d->update(['version_pendiente_id' => $v->id, 'sensible' => $r['motivos'] !== [], 'etag' => null, 'last_modified' => null] + ($d->estado === 'publicado' ? ['motivo' => 'hay un cambio que espera revisión'] : ['estado' => 'en_revision', 'titulo' => $v->titulo, 'motivo' => null]) + $base);
            $n['en_revision']++;

            return;
        }
        $n[$d->estado === 'publicado' ? 'actualizadas' : 'altas']++;
        $this->soltarPendiente($d);
        $d->ponerVigente($v, 'reemplazada');
        $d->update(['comprobado_at' => $d->visitado_at, 'sensible' => false, 'version_pendiente_id' => null, 'apunta_a' => null] + $base);
    }

    /** El sitio volvió a cambiar: la versión que esperaba revisión quedó vieja. */
    private function soltarPendiente(CiraDocumento $d): void
    {
        if ($d->version_pendiente_id) {
            CiraDocumentoVersion::query()->whereKey($d->version_pendiente_id)->where('estado', 'pendiente')->update(['estado' => 'lista']);
        }
    }

    private function sacar(CiraDocumento $d, string $estado, ?string $motivo, array $base): void
    {
        if ($d->version_vigente_id) {
            CiraDocumentoVersion::query()->whereKey($d->version_vigente_id)->update(['estado' => 'reemplazada']);
        }
        $this->soltarPendiente($d);
        $d->update(['estado' => $estado, 'motivo' => $motivo, 'version_vigente_id' => null, 'version_pendiente_id' => null, 'etag' => null, 'last_modified' => null] + $base);
    }

    /** Qué encontraría, sin guardar páginas ni publicar nada. Sirve para decidir el alcance antes de aprobarlo. */
    private function previa(CiraSitio $sitio, CiraSincronizacion $corrida, float $limite): void
    {
        $robots = $this->robots($sitio);
        $conteo = ['visitadas' => 0];
        $cola = collect([$sitio->url_base, ...$this->mapas($sitio, $robots, $conteo, $limite)])->map(fn ($u) => Direccion::canonica($u))->filter(fn ($u) => $u !== null && Direccion::permitida($u, $sitio))->unique()->values()->all();
        $vistas = $detalle = [];
        while ($cola !== [] && count($vistas) < min(10, $sitio->max_paginas) && microtime(true) < $limite) {
            $u = array_shift($cola);
            if (isset($vistas[$u])) {
                continue;
            }
            $vistas[$u] = true;
            $r = $this->examinar($sitio, $u, $robots);
            foreach ($r['enlaces'] as $e) {
                if (! isset($vistas[$e]) && Direccion::permitida($e, $sitio) && ! in_array($e, $cola, true)) {
                    $cola[] = $e;
                }
            }
            $detalle[] = ['url' => $u, 'estado' => $r['estado'], 'motivo' => $r['motivo'] ?? null, 'titulo' => $r['titulo'] ?? null, 'motivos' => $r['motivos'] ?? [],
                'publicado' => $r['publicado'] ?? null, 'muestra' => isset($r['texto']) ? mb_substr($r['texto'], 0, 600) : null, 'fragmentos' => isset($r['secciones']) ? count(Fragmentador::partir($r['secciones'])) : 0];
            $conteo['visitadas']++;
            $corrida->update(['conteo' => $conteo + ['por_visitar' => count($cola)], 'detalle' => $detalle, 'latido_at' => now()]);
        }
        $senal = collect($robots)->map(fn (Robots $r, $d) => $r->senal ? "{$d}: {$r->senal}" : null)->filter()->implode(' · ');
        $corrida->update(['conteo' => $conteo + ['por_visitar' => count($cola), 'senal_robots' => $senal ?: null]]);
        $this->cerrar($sitio, $corrida, 'completa', null, 0);
    }
}
