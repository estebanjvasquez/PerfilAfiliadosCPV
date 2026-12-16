<?php
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
if (! str_starts_with((string) getenv('DB_PGSQL_HOST'), 't34clone-')) { echo "ABORT\n"; exit(1); }
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
foreach (['/admin/login', '/cira-test/', '/admin/descargas/empresas/1/pdf', '/admin/join-views'] as $u) {
    $req = Illuminate\Http\Request::create('https://pruebas.camarapetrolera.app' . $u, 'GET');
    $res = $kernel->handle($req);
    echo "GET $u -> " . $res->getStatusCode() . "\n";
    $kernel->terminate($req, $res);
}
$c = $app->make(Illuminate\Contracts\Console\Kernel::class);
$c->call('migrate:status'); echo 'migraciones pendientes=' . substr_count($c->output(), 'Pending') . "\n";
$c->call('down', ['--retry' => 60]); $req = Illuminate\Http\Request::create('https://pruebas.camarapetrolera.app/admin/login'); echo 'en mantenimiento -> ' . $kernel->handle($req)->getStatusCode() . "\n";
$c->call('up'); echo 'tras up, mantenimiento=' . (is_file(storage_path('framework/down')) ? 'sí' : 'no') . "\n";
