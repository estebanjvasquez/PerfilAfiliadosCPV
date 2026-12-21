<?php

namespace Tests\Feature\Cira;

use App\Filament\Pages\CiraSearchConfiguratorPage;
use App\Models\CategoryAnalysisSettings;
use App\Models\Cira\CiraConfigAjuste;
use App\Models\Cira\CiraConfigPropuesta;
use App\Models\TaxonomySetting;
use App\Models\User;
use App\Services\CategoryAnalysis\CategoryAnalysisException;
use App\Services\CategoryAnalysis\Contracts\AnalysisProvider;
use App\Services\CategoryAnalysis\ProviderResult;
use App\Services\CiraConfig\ConfiguradorService;
use Filament\Facades\Filament;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\Test;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/**
 * TASK-0041: configurador del buscador de CIRA Test. La IA y el Worker son dobles: ninguna prueba llama a un servicio
 * pago ni al buscador real. PostgreSQL desechable, una transacción revertida por prueba.
 */
class CiraSearchConfiguratorTest extends TestCase
{
    use DatabaseTransactions;

    protected $connectionsToTransact = ['pgsql'];

    private User $admin;

    private ConfigFakeProvider $provider;

    /** @var list<array> cuerpos enviados a la vista previa */
    private array $previas = [];

    /** El Worker responde 429 (límite de frecuencia) a la vista previa. */
    private bool $limitado = false;

    protected function setUp(): void
    {
        parent::setUp();
        Filament::setCurrentPanel(Filament::getPanel('admin'));
        $this->provider = new ConfigFakeProvider;
        $this->app->instance(AnalysisProvider::class, $this->provider);
        config(['services.mcp.embed_url' => 'https://worker.zzz.test/embed', 'services.mcp.embed_token' => 'zzz-token']);
        Cache::forget('cira-config:inventario');

        Http::fake(function (Request $request) {
            if (str_ends_with($request->url(), '/cira-config/inventario')) {
                return Http::response($this->inventario());
            }
            if (str_ends_with($request->url(), '/cira-config/vista-previa') && $this->limitado) {
                return Http::response(['error' => 'demasiadas_solicitudes'], 429, ['Retry-After' => '60']);
            }
            if (str_ends_with($request->url(), '/cira-config/vista-previa')) {
                $this->previas[] = $request->data();

                return Http::response(['version_vigente' => 'a', 'version_borrador' => 'b', 'descartados' => 0, 'resultados' => [[
                    'consulta' => $request->data()['consultas'][0],
                    'antes' => ['total' => 1, 'empresas' => [['id' => 1, 'nombre' => 'ZZZCONF SHELL', 'grupo' => 'capacidad', 'seccion' => null, 'motivo' => null]], 'lugar' => null],
                    'despues' => ['total' => 2, 'empresas' => [['id' => 1, 'nombre' => 'ZZZCONF SHELL', 'grupo' => 'capacidad', 'seccion' => null, 'motivo' => null], ['id' => 2, 'nombre' => 'ZZZCONF ZULIANA', 'grupo' => 'experiencia', 'seccion' => null, 'motivo' => 'sede en Zulia']], 'lugar' => ['modo' => 'experiencia', 'lugares' => [['nombre' => 'Lago de Maracaibo', 'estados' => ['Zulia']]], 'estados_sede' => ['Zulia'], 'respaldo' => false, 'ambiguos' => []]],
                    'entran' => [['id' => 2, 'nombre' => 'ZZZCONF ZULIANA', 'motivo' => 'sede en Zulia']], 'salen' => [], 'entran_total' => 1, 'salen_total' => 0,
                ]]]);
            }

            return Http::response(['error' => 'no'], 404);
        });

        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::findOrCreate(config('filament-shield.super_admin.name'), 'web'));
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        CategoryAnalysisSettings::current()->fill(['daily_budget_usd' => 5, 'price_input_per_mtok' => 3, 'price_output_per_mtok' => 15])->save();
    }

    private function inventario(): array
    {
        return [
            'perfil' => 'test', 'version' => 'v1', 'sede_region' => true, 'estados' => ['Anzoátegui', 'Falcón', 'Monagas', 'Zulia'],
            'fuentes' => [],
            'mapa' => [
                'version' => '2026-12-18+r1',
                'registros' => [
                    ['id' => 'VE-023', 'nombre' => 'El Furrial', 'region' => 'Oriente', 'estados' => ['Monagas'], 'tipo' => 'Campo'],
                    ['id' => 'VE-017', 'nombre' => 'Urdaneta Lago', 'region' => 'Lago', 'estados' => ['Zulia'], 'tipo' => 'Campo'],
                ],
                'regiones' => [
                    ['id' => 'region:Lago', 'nombre' => 'Lago de Maracaibo', 'estados' => []],
                    ['id' => 'region:Oriente', 'nombre' => 'Oriente', 'estados' => ['Monagas', 'Anzoátegui']],
                ],
            ],
        ];
    }

    private function respuesta(array $cambios, array $consultas = [['query' => 'operadores', 'lugar' => 'el lago']], array $preguntas = []): string
    {
        return json_encode(['respuesta' => 'ZZZCONF Entendí: el Lago debe sumar la sede en Zulia.', 'cambios' => $cambios, 'consultas_prueba' => $consultas, 'preguntas' => $preguntas]);
    }

    private function cambioIa(string $ajuste, array $datos, string $tipo = 'agregar'): array
    {
        return ['tipo' => $tipo, 'fuente' => null, 'valor' => null, 'ajuste_id' => null, 'ajuste' => $ajuste, 'datos_json' => json_encode($datos), 'motivo' => 'ZZZCONF motivo'];
    }

    #[Test]
    public function a_rate_limited_preview_keeps_the_proposal_and_explains_the_wait(): void
    {
        $this->limitado = true;

        $p = app(ConfiguradorService::class)->manual([['tipo' => 'peso', 'fuente' => 'structured', 'peso' => 3]], 'ZZZCONF peso 3', [['query' => 'bombas']], $this->admin);

        $p->refresh();
        $this->assertSame(CiraConfigPropuesta::BORRADOR, $p->estado);
        $this->assertStringContainsString('límite de vistas previas por minuto', $p->vista_previa['error'] ?? '');
        $this->assertSame(0, TaxonomySetting::query()->where('key', 'like', 'cira_test.%')->count());
    }

    #[Test]
    public function the_worker_client_prefers_the_configurator_url_and_token(): void
    {
        config(['services.cira_config.url' => 'https://otro.zzz.test', 'services.cira_config.token' => 'zzz-config']);

        app(\App\Services\CiraConfig\WorkerClient::class)->inventario(true);

        Http::assertSent(fn (Request $r) => $r->url() === 'https://otro.zzz.test/cira-config/inventario'
            && $r->hasHeader('Authorization', 'Bearer zzz-config'));
    }

    #[Test]
    public function an_instruction_becomes_a_validated_proposal_with_preview_and_nothing_is_applied_yet(): void
    {
        $this->provider->usage = [3000, 400];
        $this->provider->response = $this->respuesta([
            $this->cambioIa('estados_sede', ['region' => 'Lago de Maracaibo', 'estados' => ['zulia']]),
            $this->cambioIa('alias', ['destino' => 'VE-999', 'frase' => 'inventado']),
            $this->cambioIa('excluir', ['frase' => 'rafael urdaneta']),
        ]);

        $p = app(ConfiguradorService::class)->enviar('ZZZCONF el lago debe incluir zulia', $this->admin);

        $this->assertSame(CiraConfigPropuesta::BORRADOR, $p->estado);
        $this->assertCount(2, $p->cambios);
        $this->assertEquals(['region' => 'Lago', 'estados' => ['Zulia']], $p->cambios[0]['datos']);
        $this->assertStringContainsString('Lago de Maracaibo', $p->cambios[0]['descripcion']);
        $this->assertCount(1, $p->problemas);
        $this->assertStringContainsString('VE-999', $p->problemas[0]);
        $this->assertEquals([['query' => 'operadores', 'lugar' => 'el lago']], $p->consultas);
        $this->assertTrue(app(ConfiguradorService::class)->vistaLista($p));
        $this->assertEqualsWithDelta((3000 * 3 + 400 * 15) / 1_000_000, $p->cost_usd, 0.000001);

        // El borrador enviado a la vista previa lleva el ajuste; la base no tiene nada todavía.
        $this->assertCount(1, $this->previas);
        $this->assertSame('estados_sede', $this->previas[0]['borrador']['ajustes'][0]['tipo']);
        $this->assertSame(0, CiraConfigAjuste::query()->where('perfil', 'test')->count());
        // La IA recibió el inventario y la instrucción como dato.
        $this->assertStringContainsString('VE-023 | El Furrial', $this->provider->prompts[0]['user']);
        $this->assertStringContainsString('«ZZZCONF el lago debe incluir zulia»', $this->provider->prompts[0]['user']);
    }

    #[Test]
    public function approving_applies_the_adjustments_and_reverting_undoes_them(): void
    {
        $this->provider->response = $this->respuesta([$this->cambioIa('estados_sede', ['region' => 'Lago', 'estados' => ['Zulia']])]);
        $servicio = app(ConfiguradorService::class);
        $p = $servicio->enviar('ZZZCONF el lago con zulia', $this->admin);

        $servicio->aprobar($p, $this->admin);
        $p->refresh();
        $this->assertSame(CiraConfigPropuesta::APLICADA, $p->estado);
        $ajuste = CiraConfigAjuste::query()->where('propuesta_id', $p->id)->firstOrFail();
        $this->assertTrue($ajuste->activo);
        $this->assertEquals(['region' => 'Lago', 'estados' => ['Zulia']], $ajuste->datos);
        $this->assertEquals([['op' => 'ajuste_creado', 'id' => $ajuste->id]], $p->deshacer);

        // Repetir lo mismo ya no es una propuesta válida.
        $p2 = $servicio->enviar('ZZZCONF otra vez', $this->admin);
        $this->assertSame(CiraConfigPropuesta::FALLIDA, $p2->estado);
        $this->assertStringContainsString('ya está activo', $p2->problemas[0]);

        $servicio->revertir($p, $this->admin);
        $this->assertSame(CiraConfigPropuesta::REVERTIDA, $p->refresh()->estado);
        $this->assertFalse($ajuste->refresh()->activo);
    }

    #[Test]
    public function manual_source_switches_and_weights_go_through_approval_and_revert_to_defaults(): void
    {
        TaxonomySetting::query()->where('key', 'like', 'cira_test.%')->delete();
        Livewire::actingAs($this->admin)->test(CiraSearchConfiguratorPage::class)
            ->assertSuccessful()
            ->assertSee('Documento unificado (texto completo)')
            ->set('fuentes.fulltext', false)
            ->set('pesos.structured', '3.5')
            ->set('sedeRegion', false)
            ->set('consultasManual', "bombas\noperadores @ la faja")
            ->call('proponerManual')
            ->assertSee('Apagar la fuente «Documento unificado (texto completo)»')
            ->assertSee('ZZZCONF ZULIANA');

        $p = CiraConfigPropuesta::query()->where('origen', 'manual')->latest('id')->firstOrFail();
        $this->assertEquals([['query' => 'bombas'], ['query' => 'operadores', 'lugar' => 'la faja']], $p->consultas);
        $this->assertNull(TaxonomySetting::query()->find('cira_test.fuente.fulltext'), 'nada se aplica antes de aprobar');

        Livewire::actingAs($this->admin)->test(CiraSearchConfiguratorPage::class)->call('aprobar', $p->id)->assertSet('fuentes.fulltext', false);
        $this->assertEquals(0.0, (float) TaxonomySetting::query()->find('cira_test.fuente.fulltext')->value);
        $this->assertEquals(3.5, (float) TaxonomySetting::query()->find('cira_test.peso.structured')->value);
        $this->assertEquals(0.0, (float) TaxonomySetting::query()->find('cira_test.lugar.sede_region')->value);

        Livewire::actingAs($this->admin)->test(CiraSearchConfiguratorPage::class)->call('revertir', $p->id)->assertSet('fuentes.fulltext', true);
        $this->assertSame(0, TaxonomySetting::query()->where('key', 'like', 'cira_test.%')->count());
    }

    #[Test]
    public function a_revert_is_refused_when_a_later_proposal_changed_the_same_setting(): void
    {
        TaxonomySetting::query()->where('key', 'like', 'cira_test.%')->delete();
        $servicio = app(ConfiguradorService::class);
        $p1 = $servicio->manual([['tipo' => 'peso', 'fuente' => 'structured', 'peso' => 3]], 'ZZZCONF peso 3', [['query' => 'bombas']], $this->admin);
        $servicio->aprobar($p1, $this->admin);
        $p2 = $servicio->manual([['tipo' => 'peso', 'fuente' => 'structured', 'peso' => 4]], 'ZZZCONF peso 4', [['query' => 'bombas']], $this->admin);
        $servicio->aprobar($p2, $this->admin);

        try {
            $servicio->revertir($p1->refresh(), $this->admin);
            $this->fail('debía negarse');
        } catch (CategoryAnalysisException $e) {
            $this->assertStringContainsString('cambió después', $e->getMessage());
        }
        $servicio->revertir($p2->refresh(), $this->admin);
        $servicio->revertir($p1->refresh(), $this->admin);
        $this->assertNull(TaxonomySetting::query()->find('cira_test.peso.structured'));
    }

    #[Test]
    public function approval_revalidates_against_the_current_state(): void
    {
        $this->provider->response = $this->respuesta([$this->cambioIa('excluir', ['frase' => 'zzzconf planta'])]);
        $servicio = app(ConfiguradorService::class);
        $a = $servicio->enviar('ZZZCONF a', $this->admin);
        $b = $servicio->enviar('ZZZCONF b', $this->admin);
        $servicio->aprobar($a, $this->admin);

        $this->expectException(CategoryAnalysisException::class);
        $this->expectExceptionMessage('La configuración cambió');
        $servicio->aprobar($b, $this->admin);
    }

    #[Test]
    public function questions_without_changes_and_over_budget_do_not_create_pending_proposals(): void
    {
        $this->provider->response = $this->respuesta([], [], ['¿Se refiere al Lago de Maracaibo o a la Costa Oriental del Lago?']);
        $p = app(ConfiguradorService::class)->enviar('ZZZCONF el lago', $this->admin);
        $this->assertSame(CiraConfigPropuesta::FALLIDA, $p->estado);
        $this->assertSame(['¿Se refiere al Lago de Maracaibo o a la Costa Oriental del Lago?'], $p->preguntas);
        $this->assertCount(0, $this->previas);

        CategoryAnalysisSettings::current()->fill(['daily_budget_usd' => 0.000001])->save();
        CiraConfigPropuesta::query()->whereKey($p->id)->update(['cost_usd' => 1]);
        $calls = $this->provider->calls;
        $q = app(ConfiguradorService::class)->enviar('ZZZCONF otra', $this->admin);
        $this->assertSame('budget_exceeded', $q->error_code);
        $this->assertSame($calls, $this->provider->calls);
    }

    #[Test]
    public function only_privileged_users_and_profile_admins_reach_the_configurator(): void
    {
        $outsider = User::factory()->create();
        Livewire::actingAs($outsider)->test(CiraSearchConfiguratorPage::class)->assertForbidden();
        try {
            app(ConfiguradorService::class)->enviar('ZZZCONF', $outsider);
            $this->fail('debía negarse');
        } catch (AuthorizationException) {
        }

        $role = Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->firstOrFail();
        $this->assertTrue($role->hasPermissionTo(ConfiguradorService::PERMISSION));
        $profileAdmin = User::factory()->create();
        $profileAdmin->assignRole($role);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
        Livewire::actingAs($profileAdmin)->test(CiraSearchConfiguratorPage::class)->assertSuccessful()->assertSee('Instrucciones a la IA');
    }

    #[Test]
    public function rules_skip_the_search_preview_and_respect_the_limit(): void
    {
        $this->provider->response = $this->respuesta([$this->cambioIa('regla', ['texto' => 'ZZZCONF Si el usuario dice «operadores», busca operadoras del sector.'])], []);
        $servicio = app(ConfiguradorService::class);
        $p = $servicio->enviar('ZZZCONF regla', $this->admin);
        $this->assertSame(['omitida' => true], $p->vista_previa);
        $this->assertCount(0, $this->previas);
        $servicio->aprobar($p, $this->admin);
        $this->assertSame(1, CiraConfigAjuste::query()->where('area', 'regla')->where('activo', true)->where('propuesta_id', $p->id)->count());

        $this->assertSame([['query' => 'bombas'], ['query' => 'operadores', 'lugar' => 'la faja']], ConfiguradorService::parsearConsultas("bombas\n\n x \noperadores @ la faja"));
    }
}

/** Doble del proveedor de IA: respuesta programada, sin red. */
final class ConfigFakeProvider implements AnalysisProvider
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
