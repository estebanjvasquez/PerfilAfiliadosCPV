<?php

namespace Tests\Feature\Cira;

use App\Filament\Resources\CiraSearchLogResource\Pages\ListCiraSearchLogs;
use App\Filament\Resources\CiraSearchLogResource\Pages\ViewCiraSearchLog;
use App\Models\CategoryAnalysisSettings;
use App\Models\Cira\CiraSearchInsight;
use App\Models\Cira\CiraSearchLog;
use App\Models\Empresa;
use App\Models\User;
use App\Services\CategoryAnalysis\Contracts\AnalysisProvider;
use App\Services\CategoryAnalysis\ProviderResult;
use App\Services\CiraInsight\SearchInsightService;
use Filament\Facades\Filament;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\Test;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Panel de búsquedas de CIRA, fase 2 (2026-12-07): «Analizar con IA» una búsqueda. El proveedor es un doble: ninguna
 * prueba llama a un servicio pago. Datos sintéticos en la PostgreSQL desechable, una transacción revertida por prueba.
 */
class CiraSearchInsightTest extends TestCase
{
    use DatabaseTransactions;

    protected $connectionsToTransact = ['pgsql'];

    private User $admin;

    private int $companyA;

    private int $companyB;

    private CiraSearchLog $log;

    private InsightFakeProvider $provider;

    private InsightFakeCandidates $candidates;

    protected function setUp(): void
    {
        parent::setUp();
        Filament::setCurrentPanel(Filament::getPanel('admin'));
        $this->provider = new InsightFakeProvider;
        $this->app->instance(AnalysisProvider::class, $this->provider);
        $this->candidates = new InsightFakeCandidates;
        $this->app->instance(\App\Services\CiraInsight\CandidateCategories::class, $this->candidates);

        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::findOrCreate(config('filament-shield.super_admin.name'), 'web'));
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->companyA = $this->company('ALFA');
        $this->companyB = $this->company('BETA');

        $evidence = [
            ['id' => $this->companyA, 'pos' => 1, 'rel' => 'declarado', 'via' => 'servicio', 'grupo' => 'capacidad', 'puntaje' => 0.9],
            ['id' => $this->companyB, 'pos' => 2, 'rel' => 'inferido', 'via' => 'nombre', 'grupo' => 'otras', 'puntaje' => 0.4],
        ];
        $id = DB::table('cira_search_log')->insertGetId([
            'source' => 'n8n_chat', 'session_ref' => 'zzz-insight-session', 'visitor_ref' => 'zzz-insight-visitor',
            'user_input' => 'ZZZINSIGHT mantenimiento de bombas', 'agent_tool' => 'search_empresas',
            'agent_params' => json_encode(['query' => 'bombas']), 'interpretation' => 'ZZZINSIGHT interpretación', 'result_count' => 2,
            'result_empresa_ids' => '{'.$this->companyA.','.$this->companyB.'}', 'result_evidence' => json_encode($evidence),
            'engine_version' => 'zzz-insight-engine', 'response_ms' => 4000,
        ]);
        $this->log = CiraSearchLog::query()->findOrFail($id);

        DB::table('cira_search_feedback')->insert([
            'search_log_id' => $id, 'empresa_id' => $this->companyB, 'rank_position' => 2, 'vote' => -1,
            'voter_kind' => 'anonymous', 'voter_ref' => 'zzz-insight-voter', 'reason' => 'otro', 'comment' => 'ZZZINSIGHT no fabrica bombas',
        ]);

        CategoryAnalysisSettings::current()->fill(['daily_budget_usd' => 5, 'price_input_per_mtok' => 3, 'price_output_per_mtok' => 15])->save();
    }

    private function company(string $marker): int
    {
        $owner = User::factory()->create();
        $sector = DB::table('sectors')->insertGetId(['name' => 'ZZZINSIGHTSEC'.$marker, 'created_at' => now(), 'updated_at' => now()]);
        $this->actingAs($owner);
        $empresa = Empresa::create(['rif' => 'J'.random_int(100000000, 999999999), 'name' => 'ZZZINSIGHT EMPRESA '.$marker, 'phone' => '+58-212-5550000',
            'sector_principal_id' => $sector, 'status_id' => 1, 'billing_id' => 1, 'employees_id' => 1, 'property_id' => 1, 'origin_id' => 0]);
        auth()->logout();

        return (int) $empresa->id;
    }

    private function answer(array $proposals, string $cause = 'vinculo_equivocado'): string
    {
        return json_encode(['cause' => $cause, 'summary' => 'ZZZINSIGHT BETA aparece por su nombre, no por su actividad.', 'confidence' => 'media', 'proposals' => $proposals]);
    }

    #[Test]
    public function the_analysis_keeps_valid_proposals_drops_foreign_ids_and_sends_no_session_data(): void
    {
        $this->candidates->items = [['categoria_id' => 4242, 'nombre' => 'ZZZ Bombas centrífugas', 'ruta' => 'ZZZ Equipos > Bombas']];
        $this->provider->usage = [2000, 500];
        $this->provider->response = $this->answer([
            ['tipo' => 'desvincular', 'empresa_id' => $this->companyB, 'termino' => null, 'categoria_id' => null, 'evidencia' => 'voto negativo'],
            ['tipo' => 'desvincular', 'empresa_id' => 999999999, 'termino' => null, 'categoria_id' => null, 'evidencia' => 'inventada'],
            ['tipo' => 'alias', 'empresa_id' => null, 'termino' => 'bombas', 'categoria_id' => 4242, 'evidencia' => 'término de la pregunta'],
            ['tipo' => 'alias', 'empresa_id' => null, 'termino' => 'zzzotro', 'categoria_id' => 777777, 'evidencia' => 'categoría inventada'],
        ]);

        $insight = app(SearchInsightService::class)->run($this->log, $this->admin);

        $this->assertSame(CiraSearchInsight::STATUS_COMPLETED, $insight->status);
        $this->assertSame('vinculo_equivocado', $insight->cause);
        $this->assertCount(3, $insight->proposals);
        $this->assertCount(2, $insight->validation_issues);
        $this->assertSame(['ZZZ Bombas centrífugas', null], array_column(array_slice($insight->proposals, 1), 'categoria'));
        $this->assertEqualsWithDelta((2000 * 3 + 500 * 15) / 1_000_000, $insight->cost_usd, 0.000001);

        $this->assertStringContainsString('OCTG', $this->provider->prompts[0]['system']);
        $sent = $this->provider->prompts[0]['user'];
        $this->assertStringContainsString('ZZZ Equipos > Bombas', $sent);
        $this->assertStringContainsString('ZZZINSIGHT mantenimiento de bombas', $sent);
        $this->assertStringContainsString('ZZZINSIGHT EMPRESA BETA', $sent);
        $this->assertStringContainsString('ZZZINSIGHT no fabrica bombas', $sent);
        foreach (['zzz-insight-session', 'zzz-insight-visitor', 'zzz-insight-voter'] as $private) {
            $this->assertStringNotContainsString($private, $sent);
        }

        Livewire::actingAs($this->admin)->test(ViewCiraSearchLog::class, ['record' => $this->log->getKey()])
            ->assertSee('Empresa vinculada a algo que no hace')
            ->assertSee('Revisar o quitar un vínculo')
            ->assertSee('ZZZ Bombas centrífugas');

        Livewire::actingAs($this->admin)->test(ListCiraSearchLogs::class)->loadTable()
            ->filterTable('con_analisis_ia')
            ->assertCanSeeTableRecords([$this->log]);
    }

    #[Test]
    public function an_invalid_answer_is_stored_as_a_failure_and_the_budget_stops_paid_calls(): void
    {
        $this->provider->response = '{"cause":"inventada","summary":"x","proposals":[]}';
        $failed = app(SearchInsightService::class)->run($this->log, $this->admin);
        $this->assertSame(CiraSearchInsight::STATUS_FAILED, $failed->status);
        $this->assertSame('invalid_output', $failed->error_code);

        CategoryAnalysisSettings::current()->fill(['daily_budget_usd' => 0.000001])->save();
        CiraSearchInsight::create(['search_log_id' => $this->log->id, 'status' => 'completed', 'cost_usd' => 0.01]);
        $calls = $this->provider->calls;
        $blocked = app(SearchInsightService::class)->run($this->log, $this->admin);
        $this->assertSame('budget_exceeded', $blocked->error_code);
        $this->assertSame($calls, $this->provider->calls);
    }

    #[Test]
    public function the_profile_admin_can_analyze_from_the_panel_and_outsiders_cannot(): void
    {
        $role = Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->firstOrFail();
        $this->assertEqualsCanonicalizing(['view_cira_search_panel', 'analyze_cira_search_ai', 'review_cira_ai_proposals', 'configure_cira_search'], $role->permissions->pluck('name')->all());
        $profileAdmin = User::factory()->create();
        $profileAdmin->assignRole($role);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->provider->response = $this->answer([], 'sin_problema');
        Livewire::actingAs($profileAdmin)->test(ViewCiraSearchLog::class, ['record' => $this->log->getKey()])
            ->assertActionVisible('analizar_ia')
            ->callAction('analizar_ia')
            ->assertSee('Sin problema aparente');
        $this->assertSame(1, CiraSearchInsight::query()->where('search_log_id', $this->log->id)->where('requested_by', $profileAdmin->id)->count());

        $outsider = User::factory()->create();
        $this->expectException(AuthorizationException::class);
        app(SearchInsightService::class)->run($this->log, $outsider);
    }
    #[Test]
    public function the_profile_admin_approves_and_rejects_proposals_without_changing_anything_else(): void
    {
        $insight = CiraSearchInsight::create(['search_log_id' => $this->log->id, 'status' => 'completed', 'cause' => 'termino_faltante',
            'summary' => 'ZZZQUEUE resumen', 'confidence' => 'alta', 'proposals' => [
                ['tipo' => 'alias', 'empresa_id' => null, 'termino' => 'ZZZQUEUE octg', 'categoria_id' => 1, 'categoria' => 'ZZZQUEUE Tubulares', 'evidencia' => 'e1'],
                ['tipo' => 'desvincular', 'empresa_id' => $this->companyB, 'termino' => null, 'categoria_id' => null, 'categoria' => null, 'evidencia' => 'e2'],
            ]]);
        $role = Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->firstOrFail();
        $profileAdmin = User::factory()->create();
        $profileAdmin->assignRole($role);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        $before = [DB::connection('pgsql')->table('empresa_taxonomy_category')->count(), DB::table('empresa_sector_service')->count()];

        Livewire::actingAs($profileAdmin)->test(\App\Filament\Pages\CiraProposalQueuePage::class)
            ->assertSuccessful()
            ->assertSee('ZZZQUEUE octg')
            ->assertSee('ZZZQUEUE Tubulares')
            ->assertSee('ZZZINSIGHT EMPRESA BETA')
            ->set('notas.'.$insight->id.':0', 'ZZZQUEUE nota de aprobación')
            ->call('approve', $insight->id, 0)
            ->call('reject', $insight->id, 1)
            ->assertDontSee('ZZZQUEUE octg')
            ->set('estado', 'aprobada')
            ->assertSee('ZZZQUEUE octg')
            ->assertSee('ZZZQUEUE nota de aprobación')
            ->call('exportApproved')->assertFileDownloaded('cira-propuestas-aprobadas-'.now()->format('Ymd').'.csv')
            ->set('estado', 'rechazada')
            ->assertSee('ZZZINSIGHT EMPRESA BETA')
            ->call('undo', $insight->id, 1)
            ->set('estado', 'pendientes')
            ->assertSee('ZZZINSIGHT EMPRESA BETA')
            ->set('estado', 'inventado')
            ->assertSet('estado', 'pendientes');

        $this->assertSame(1, \App\Models\Cira\CiraInsightDecision::query()->where('insight_id', $insight->id)->count());
        $this->assertSame('aprobada', \App\Models\Cira\CiraInsightDecision::query()->where('insight_id', $insight->id)->value('decision'));
        $this->assertSame($before, [DB::connection('pgsql')->table('empresa_taxonomy_category')->count(), DB::table('empresa_sector_service')->count()]);

        Livewire::actingAs(User::factory()->create())->test(\App\Filament\Pages\CiraProposalQueuePage::class)->assertForbidden();
    }
}

/** Doble del proveedor de IA: respuesta programada, sin red. */
final class InsightFakeProvider implements AnalysisProvider
{
    public int $calls = 0;

    public array $prompts = [];

    public array $usage = [null, null];

    public string $response = '{}';

    public function name(): string
    {
        return 'fake';
    }

    public function model(): ?string
    {
        return 'modelo-de-prueba';
    }

    public function enabled(): bool
    {
        return true;
    }

    public function analyze(array $prompt, int $timeoutSeconds, int $maxOutputTokens): ProviderResult
    {
        $this->calls++;
        $this->prompts[] = $prompt;

        return new ProviderResult($this->response, $this->usage[0], $this->usage[1], 'modelo-de-prueba');
    }
}

/** Doble del buscador de categorías candidatas (la base de pruebas no tiene unaccent). */
final class InsightFakeCandidates extends \App\Services\CiraInsight\CandidateCategories
{
    public array $items = [];

    public function __construct()
    {
    }

    public function forQuestion(string $question, bool $words = true): array
    {
        return $this->items;
    }
}
