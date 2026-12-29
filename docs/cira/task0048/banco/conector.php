<?php

/**
 * TASK-0048 · corre el conector REAL de Laravel (rama feat/t48-conector-web) contra un sitio inventado que se arma con los documentos
 * sintéticos recibidos por la entrada estándar. No sale a internet. Exige una base desechable llamada «cadena».
 * Uso, dentro de la aplicación Laravel: php conector.php <instalar|recorrer|aprobar|revocar|autorizar>  < documentos.json
 */
require getcwd().'/vendor/autoload.php';
$app = require getcwd().'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Cira\CiraSitio;
use App\Services\CiraWeb\Destinos;
use App\Services\CiraWeb\Sincronizador;
use Illuminate\Support\Facades\Http;

if (config('database.connections.pgsql.database') !== 'cadena') {
    exit("Solo con la base desechable «cadena».\n");
}
$accion = $argv[1] ?? '';
$t0 = microtime(true);
if ($accion === 'instalar') {
    $m = require database_path('migrations/2026_12_29_120000_create_cira_sitios_tables.php');
    $m->down();
    $m->up();
    $s = CiraSitio::create(['nombre' => 'Sitio inventado', 'url_base' => 'https://ejemplo.test/', 'responsable' => 'Prueba', 'pausa_ms' => 500]);
    $s->aprobar();
    $s->autorizar('Contenido sintético');
    exit(json_encode(['ok' => true]));
}
$s = CiraSitio::query()->firstOrFail();
if ($accion === 'revocar' || $accion === 'autorizar') {
    $accion === 'revocar' ? $s->revocar() : $s->autorizar('Contenido sintético');
    exit(json_encode(['ok' => true]));
}
if ($accion === 'aprobar') {
    $n = $s->documentos()->whereNotNull('version_pendiente_id')->get()->each->aprobarPendiente()->count();
    exit(json_encode(['aprobadas' => $n]));
}
$docs = json_decode(stream_get_contents(STDIN), true, 512, JSON_THROW_ON_ERROR);
$pag = [];
foreach ($docs as $d) {
    $cuerpo = implode('', array_map(fn ($x) => '<h2>'.e($x[0]).'</h2><p>'.e($x[1]).'</p>', $d['secciones']));
    $pag[$d['url']] = '<!doctype html><html lang="es"><head><title>x</title><meta property="article:published_time" content="'.($d['publicado'] ?? '').'"></head><body><nav>Menú <a href="/">Inicio</a></nav><main><h1>'.e($d['titulo'])."</h1>{$cuerpo}</main><footer>Pie repetido</footer></body></html>";
}
$app->instance(Destinos::class, new class extends Destinos
{
    protected function resolver(string $host): array
    {
        return ['93.184.216.34'];
    }
});
Http::preventStrayRequests();
$bytes = 0;
Http::fake(function ($r) use ($pag, &$bytes) {
    $u = $r->url();
    if ($u === 'https://ejemplo.test/robots.txt') {
        return Http::response('', 404);
    }
    if ($u === 'https://ejemplo.test/sitemap.xml') {
        return Http::response('<urlset>'.implode('', array_map(fn ($x) => "<url><loc>{$x}</loc></url>", array_keys($pag))).'</urlset>', 200, ['Content-Type' => 'application/xml']);
    }
    if (! isset($pag[$u])) {
        return Http::response('', 404);
    }
    $etag = '"'.md5($pag[$u]).'"';
    if ($r->header('If-None-Match') === [$etag]) {
        return Http::response('', 304);
    }
    $bytes += strlen($pag[$u]);

    return Http::response($pag[$u], 200, ['Content-Type' => 'text/html; charset=utf-8', 'ETag' => $etag]);
});
Illuminate\Support\Sleep::fake();
sleep(1); // la fecha de visita tiene resolución de un segundo
$c = $app->make(Sincronizador::class)->ejecutar($s, 'manual');
echo json_encode(['estado' => $c->estado, 'error' => $c->error, 'conteo' => $c->conteo, 'ms' => (int) (1000 * (microtime(true) - $t0)) - 1000, 'bytes' => $bytes,
    'paginas' => $s->documentos()->get()->mapWithKeys(fn ($d) => [$d->url_canonica => $d->estado.($d->motivo ? ': '.$d->motivo : '').($d->pendiente ? ' ['.implode(', ', $d->pendiente->motivos).']' : '')])], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
