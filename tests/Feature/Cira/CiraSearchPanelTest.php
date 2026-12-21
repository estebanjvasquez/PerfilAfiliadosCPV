<?php

namespace Tests\Feature\Cira;

use App\Filament\Pages\CiraSearchBehaviorPage;
use App\Filament\Resources\CiraSearchLogResource\Pages\ListCiraSearchLogs;
use App\Filament\Resources\CiraSearchLogResource\Pages\ViewCiraSearchLog;
use App\Models\Cira\CiraSearchLog;
use App\Models\Empresa;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\Test;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * Panel de búsquedas de CIRA, fase 1 (2026-12-07). Usuarios, empresas, búsquedas y votos sintéticos en la PostgreSQL
 * desechable (una transacción por prueba, revertida). Una «búsqueda» es una fila de cira_search_log escrita aquí tal
 * como la escribe el flujo de CIRA; ni n8n ni el buscador intervienen.
 */
class CiraSearchPanelTest extends TestCase
{
    use DatabaseTransactions;

    protected $connectionsToTransact = ['pgsql'];

    private User $admin;

    private User $outsider;

    private int $companyA;

    private int $companyB;

    private CiraSearchLog $withResults;

    private CiraSearchLog $noResults;

    protected function setUp(): void
    {
        parent::setUp();
        Filament::setCurrentPanel(Filament::getPanel('admin'));
        // La base de pruebas no tiene unaccent: el buscador del catálogo se reemplaza por uno fijo.
        $this->app->instance(\App\Services\CiraInsight\CandidateCategories::class, new class extends \App\Services\CiraInsight\CandidateCategories
        {
            public function __construct()
            {
            }

            public function forQuestion(string $question, bool $words = true): array
            {
                return str_contains($question, 'pumping') ? [['categoria_id' => 1, 'nombre' => 'ZZZ Bombeo mecánico', 'ruta' => 'ZZZ']] : [];
            }
        });

        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::findOrCreate(config('filament-shield.super_admin.name'), 'web'));
        $this->outsider = User::factory()->create();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->companyA = $this->company('ALFA');
        $this->companyB = $this->company('BETA');

        $this->withResults = $this->searchLog('ZZZPANEL mantenimiento de bombas', [$this->companyA, $this->companyB]);
        $this->noResults = $this->searchLog('ZZZPANEL pumping unit', [], ['response_ms' => 18000]);

        DB::table('cira_search_feedback')->insert([
            ['search_log_id' => $this->withResults->id, 'empresa_id' => $this->companyA, 'rank_position' => 1, 'vote' => 1,
                'voter_kind' => 'staff', 'voter_ref' => 'zzz-panel-1', 'reason' => null, 'comment' => null],
            ['search_log_id' => $this->withResults->id, 'empresa_id' => $this->companyB, 'rank_position' => 2, 'vote' => -1,
                'voter_kind' => 'staff', 'voter_ref' => 'zzz-panel-2', 'reason' => 'otro', 'comment' => 'ZZZPANEL no fabrica bombas'],
        ]);
    }

    private function company(string $marker): int
    {
        $owner = User::factory()->create();
        $sector = DB::table('sectors')->insertGetId(['name' => 'ZZZPANELSEC'.$marker, 'created_at' => now(), 'updated_at' => now()]);
        $this->actingAs($owner);
        $empresa = Empresa::create(['rif' => 'J'.random_int(100000000, 999999999), 'name' => 'ZZZPANEL EMPRESA '.$marker, 'phone' => '+58-212-5550000',
            'sector_principal_id' => $sector, 'status_id' => 1, 'billing_id' => 1, 'employees_id' => 1, 'property_id' => 1, 'origin_id' => 0]);
        auth()->logout();

        return (int) $empresa->id;
    }

    private function searchLog(string $input, array $ids, array $extra = []): CiraSearchLog
    {
        $evidence = array_map(fn ($id, $i) => ['id' => $id, 'pos' => $i + 1, 'rel' => 'declarado', 'via' => 'servicio', 'grupo' => 'capacidad', 'puntaje' => 0.9 - $i / 10], $ids, array_keys($ids));
        $id = DB::table('cira_search_log')->insertGetId(array_merge([
            'source' => 'n8n_chat', 'session_ref' => 'zzz-panel-session', 'user_input' => $input, 'agent_tool' => 'search_empresas',
            'agent_params' => json_encode(['query' => $input]), 'interpretation' => 'ZZZPANEL interpretación', 'result_count' => count($ids),
            'result_empresa_ids' => '{'.implode(',', $ids).'}', 'result_evidence' => json_encode($evidence),
            'engine_version' => 'zzz-panel-engine', 'response_ms' => 4200,
        ], $extra));

        return CiraSearchLog::query()->findOrFail($id);
    }

    #[Test]
    public function the_privileged_role_sees_and_filters_the_searches(): void
    {
        Livewire::actingAs($this->admin)->test(ListCiraSearchLogs::class)->loadTable()
            ->assertCanSeeTableRecords([$this->withResults, $this->noResults])
            ->filterTable('sin_resultados')
            ->assertCanSeeTableRecords([$this->noResults])
            ->assertCanNotSeeTableRecords([$this->withResults]);

        Livewire::actingAs($this->admin)->test(ListCiraSearchLogs::class)->loadTable()
            ->filterTable('voto_negativo')
            ->assertCanSeeTableRecords([$this->withResults])
            ->assertCanNotSeeTableRecords([$this->noResults]);

        Livewire::actingAs($this->admin)->test(ListCiraSearchLogs::class)->loadTable()
            ->filterTable('lentas')
            ->assertCanSeeTableRecords([$this->noResults])
            ->assertCanNotSeeTableRecords([$this->withResults]);
    }

    #[Test]
    public function the_detail_shows_the_companies_their_evidence_and_the_votes(): void
    {
        Livewire::actingAs($this->admin)->test(ViewCiraSearchLog::class, ['record' => $this->withResults->getKey()])
            ->assertSuccessful()
            ->assertSee('ZZZPANEL EMPRESA ALFA')
            ->assertSee('ZZZPANEL EMPRESA BETA')
            ->assertSee('declarado · servicio')
            ->assertSee('ZZZPANEL no fabrica bombas')
            ->assertSee('ZZZPANEL interpretación')
            ->assertDontSee('zzz-panel-session')
            ->assertDontSee('zzz-panel-2');

        Livewire::actingAs($this->admin)->test(ViewCiraSearchLog::class, ['record' => $this->noResults->getKey()])
            ->assertSee('La búsqueda no devolvió empresas.');
    }

    #[Test]
    public function the_behavior_page_summarizes_questions_without_results_and_downvoted_companies(): void
    {
        Livewire::actingAs($this->admin)->test(CiraSearchBehaviorPage::class)
            ->assertSuccessful()
            ->assertSee('zzzpanel pumping unit')
            ->assertSee('zzzpanel mantenimiento de bombas')
            ->assertSee('ZZZPANEL EMPRESA BETA · 👎 1')
            ->assertSee('Fallo del buscador')
            ->assertSee('ZZZ Bombeo mecánico')
            ->call('exportNoResults')->assertFileDownloaded('cira-sin-resultados-30d-'.now()->format('Ymd').'.csv')
            ->set('dias', 9999)
            ->assertSet('dias', 30);
    }

    #[Test]
    public function the_profile_admin_role_opens_the_search_panel_but_not_the_evaluation_module(): void
    {
        $role = Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->first();
        $this->assertNotNull($role, 'la migración crea el rol administrador_perfil');
        $this->assertEqualsCanonicalizing(['view_cira_search_panel', 'analyze_cira_search_ai', 'review_cira_ai_proposals', 'configure_cira_search'], $role->permissions->pluck('name')->all());

        $profileAdmin = User::factory()->create();
        $profileAdmin->assignRole($role);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Livewire::actingAs($profileAdmin)->test(ListCiraSearchLogs::class)->loadTable()
            ->assertCanSeeTableRecords([$this->withResults, $this->noResults]);
        Livewire::actingAs($profileAdmin)->test(ViewCiraSearchLog::class, ['record' => $this->withResults->getKey()])->assertSuccessful();
        Livewire::actingAs($profileAdmin)->test(CiraSearchBehaviorPage::class)->assertSuccessful();

        $this->assertFalse($profileAdmin->can('viewAny', \App\Models\Cira\CiraEvaluation::class));
        $this->assertFalse($profileAdmin->can('update', $this->withResults));
        Livewire::actingAs($profileAdmin)->test(\App\Filament\Resources\CiraEvaluationResource\Pages\ListCiraEvaluations::class)->assertForbidden();
    }

    #[Test]
    public function other_users_cannot_open_the_panel_and_nobody_can_write_through_it(): void
    {
        Livewire::actingAs($this->outsider)->test(ListCiraSearchLogs::class)->assertForbidden();
        Livewire::actingAs($this->outsider)->test(ViewCiraSearchLog::class, ['record' => $this->withResults->getKey()])->assertForbidden();
        Livewire::actingAs($this->outsider)->test(CiraSearchBehaviorPage::class)->assertForbidden();

        $this->assertTrue($this->admin->can('viewAny', CiraSearchLog::class));
        $this->assertFalse($this->admin->can('update', $this->withResults));
        $this->assertFalse($this->admin->can('delete', $this->withResults));
        $this->assertFalse($this->admin->can('create', CiraSearchLog::class));
    }

    #[Test]
    public function questions_without_results_are_classified_without_ai(): void
    {
        $classifier = app(\App\Services\CiraInsight\NoResultClassifier::class);
        $this->assertSame('prospecto', $classifier->classify('Inversiones Zzz, C.A.')['clase']);
        $this->assertSame('prospecto', $classifier->classify('busca la empresa con rif J-070115076')['clase']);
        $this->assertSame('ruido', $classifier->classify('xyz')['clase']);
        $this->assertSame('ruido', $classifier->classify('grrr')['clase']);
        $this->assertSame('fallo_buscador', $classifier->classify('pumping unit')['clase']);
        $this->assertSame('falta_vocabulario', $classifier->classify('mechurrio')['clase']);
        $this->assertSame('fuera_de_alcance', $classifier->classify('venta de zapatos')['clase']);
        $typo = $classifier->classify('zzzpanel empresa alfx');
        $this->assertSame('empresa_afiliada', $typo['clase']);
        $this->assertSame(['ZZZPANEL EMPRESA ALFA'], $typo['categorias']);
    }

    /** dec11b0: ropa, comida y telas genéricas existen en el sector; solo los rubros claramente ajenos quedan fuera. */
    #[Test]
    public function out_of_scope_list_keeps_sector_supplies_in_scope(): void
    {
        $classifier = app(\App\Services\CiraInsight\NoResultClassifier::class);
        foreach (['ropa de trabajo', 'comida para campamentos', 'telas ignífugas', 'uniformes', 'catering'] as $q) {
            $this->assertNotSame('fuera_de_alcance', $classifier->classify($q)['clase'], $q);
        }
        foreach (['comida rápida', 'comida rapida', 'vestidos de novia', 'comida para perros', 'floristería', 'costura de telas', 'clases de guitarra'] as $q) {
            $this->assertSame('fuera_de_alcance', $classifier->classify($q)['clase'], $q);
        }
        $this->assertSame('fallo_buscador', $classifier->classify('pumping unit')['clase']);
        $this->assertSame('falta_vocabulario', $classifier->classify('mechurrio')['clase']);
    }
}
