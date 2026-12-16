<?php
// TASK-0034 ciclo 2: reportes y exportaciones con la imagen desplegada contra el CLON (nunca contra el vivo).
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Facades\Excel;

$host = DB::connection()->getConfig('host');
echo "connection=" . DB::connection()->getName() . " host=" . $host . "\n";
if (! str_starts_with((string) $host, 't34clone-')) { echo "ABORT: not the clone\n"; exit(1); }

$exports = [
    'ClientsView' => App\Exports\ClientsExport::class, 'FinanceView' => App\Exports\FinanceExport::class,
    'ExperienceView' => App\Exports\ExperienceExport::class, 'FacilityView' => App\Exports\FacilityExport::class,
    'InventoryView' => App\Exports\InventoryExport::class, 'CompletionView' => App\Exports\CompletionExport::class,
];
foreach ($exports as $page => $class) {
    try {
        $bytes = strlen(Excel::raw(new $class, \Maatwebsite\Excel\Excel::XLSX));
        echo "export $page xlsx OK bytes=$bytes\n";
    } catch (Throwable $e) {
        echo "export $page ERROR " . substr(get_class($e) . ': ' . $e->getMessage(), 0, 160) . "\n";
    }
}
$id = DB::table('empresas')->whereExists(fn ($q) => $q->from('capacityView')->whereColumn('capacityView.id', 'empresas.id'))->value('id');
echo "export JoinViews rows=" . (new App\Exports\JoinViewExport((int) $id))->collection()->count() . "\n";

// Acceso por rol con usuarios ficticios creados SOLO en el clon y dentro de una transacción revertida.
DB::beginTransaction();
try {
    app(Spatie\Permission\PermissionRegistrar::class)->forgetCachedPermissions();
    $mk = fn (string $n) => App\Models\User::forceCreate(['name' => "ZZZ T34 $n", 'email' => "zzz-t34-$n@example.invalid", 'password' => bcrypt(Str::random(24)), 'email_verified_at' => now()]);
    $allowed = $mk('reportes');
    $denied = $mk('sinpermiso');
    $role = Spatie\Permission\Models\Role::findOrCreate('zzz_t34_reportes', 'web');
    foreach (array_keys($exports) as $page) {
        $role->givePermissionTo(Spatie\Permission\Models\Permission::findOrCreate("page_$page", 'web'));
    }
    $allowed->assignRole($role);
    foreach (array_keys($exports) as $page) {
        $cls = "App\\Filament\\Pages\\$page";
        auth()->setUser($allowed); $a = $cls::canAccess() ? 'allow' : 'deny';
        auth()->setUser($denied); $d = $cls::canAccess() ? 'allow' : 'deny';
        echo "access $page con_permiso=$a sin_permiso=$d\n";
    }
} finally {
    DB::rollBack();
}
echo "ficticios tras rollback=" . DB::table('users')->where('email', 'like', 'zzz-t34-%')->count() . "\n";
