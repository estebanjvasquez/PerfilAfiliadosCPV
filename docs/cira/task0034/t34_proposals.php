<?php
// TASK-0034 ciclo 2, P1: alta/asignación ficticia, acceso por rol y ciclo de propuestas en el CLON (transacción revertida).
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Filament\Pages\CiraProposalQueuePage;
use App\Models\Cira\CiraInsightDecision;
use App\Models\Cira\CiraSearchInsight;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;

if (! str_starts_with((string) DB::connection()->getConfig('host'), 't34clone-')) { echo "ABORT: not the clone\n"; exit(1); }
$fp = function (): string {
    $parts = [];
    foreach (['taxonomy_terms', 'taxonomy_term_aliases', 'taxonomy_term_cpv_relations', 'taxonomy_categories', 'empresa_taxonomy_category', 'empresa_sector_service', 'empresas', 'services', 'sectors'] as $t) {
        try {
            $parts[] = $t . ':' . DB::selectOne("select count(*) c, coalesce(md5(string_agg(t::text, '|' order by t::text collate \"C\")),'-') h from \"$t\" t")->h;
        } catch (Throwable) {
            $parts[] = "$t:n/a";
        }
    }
    return implode(' ', $parts);
};
session()->start();

DB::beginTransaction();
try {
    $before = $fp();
    $role = Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->firstOrFail();
    echo 'rol administrador_perfil permisos=' . $role->permissions->pluck('name')->sort()->implode(',') . "\n";
    $admin = User::forceCreate(['name' => 'ZZZ T34 Admin perfil', 'email' => 'zzz-t34-adminperfil@example.invalid', 'password' => bcrypt(Str::random(24)), 'email_verified_at' => now()]);
    $admin->assignRole($role);
    $outsider = User::forceCreate(['name' => 'ZZZ T34 Sin rol', 'email' => 'zzz-t34-sinrol@example.invalid', 'password' => bcrypt(Str::random(24)), 'email_verified_at' => now()]);
    app(Spatie\Permission\PermissionRegistrar::class)->forgetCachedPermissions();

    $logId = DB::table('cira_search_log')->orderByDesc('id')->value('id');
    $empresaId = DB::table('empresas')->orderBy('id')->value('id');
    $insight = CiraSearchInsight::create(['search_log_id' => $logId, 'status' => 'completed', 'cause' => 'termino_faltante', 'summary' => 'ZZZ T34 resumen ficticio', 'confidence' => 'alta',
        'proposals' => [
            ['tipo' => 'alias', 'empresa_id' => null, 'termino' => 'ZZZ T34 término', 'categoria_id' => null, 'categoria' => 'ZZZ T34 categoría', 'evidencia' => 'ficticia'],
            ['tipo' => 'desvincular', 'empresa_id' => $empresaId, 'termino' => null, 'categoria_id' => null, 'categoria' => null, 'evidencia' => 'ficticia'],
            ['tipo' => 'revisar_perfil', 'empresa_id' => $empresaId, 'termino' => null, 'categoria_id' => null, 'categoria' => null, 'evidencia' => 'ficticia'],
        ]]);

    auth()->setUser($outsider);
    echo 'acceso sin rol=' . (CiraProposalQueuePage::canAccess() ? 'allow' : 'deny') . "\n";
    try { (new CiraProposalQueuePage)->approve($insight->id, 0); echo "aprobar sin rol=PERMITIDO (FALLA)\n"; }
    catch (Symfony\Component\HttpKernel\Exception\HttpException $e) { echo 'aprobar sin rol=' . $e->getStatusCode() . "\n"; }

    auth()->setUser($admin);
    echo 'acceso administrador_perfil=' . (CiraProposalQueuePage::canAccess() ? 'allow' : 'deny') . "\n";
    $page = new CiraProposalQueuePage;
    $page->notas[$insight->id . ':0'] = 'ZZZ T34 nota';
    $page->approve($insight->id, 0);
    $page->reject($insight->id, 1);
    $page->approve($insight->id, 2);
    $state = fn () => CiraInsightDecision::where('insight_id', $insight->id)->orderBy('proposal_index')->get()->map(fn ($d) => $d->proposal_index . '=' . $d->decision)->implode(',');
    echo 'decisiones=' . $state() . "\n";
    $page->undo($insight->id, 2);
    echo 'tras volver a pendiente=' . $state() . ' pendientes_en_cola=' . $page->rows('pendientes', '')->where('insight_id', $insight->id)->count() . "\n";
    $resp = $page->exportApproved();
    ob_start(); $resp->sendContent(); $csv = ob_get_clean();
    $lines = array_values(array_filter(explode("\n", trim($csv))));
    echo 'csv filas(con cabecera)=' . count($lines) . ' incluye_ficticia=' . (str_contains($csv, 'ZZZ T34 término') ? 'sí' : 'no') . ' tipo=' . $resp->headers->get('Content-Type') . "\n";
    $after = $fp();
    echo 'catálogo y perfiles intactos=' . ($before === $after ? 'sí' : "NO\n$before\n$after") . "\n";
} finally {
    DB::rollBack();
}
echo 'ficticios tras rollback=' . DB::table('users')->where('email', 'like', 'zzz-t34-%')->count() . ' insights=' . DB::table('cira_search_insights')->where('summary', 'like', 'ZZZ T34%')->count() . "\n";
