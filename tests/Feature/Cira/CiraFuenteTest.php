<?php

namespace Tests\Feature\Cira;

use App\Filament\Resources\CiraFuenteResource;
use App\Filament\Resources\CiraFuenteResource\Pages\CreateCiraFuente;
use App\Filament\Resources\CiraFuenteResource\Pages\EditCiraFuente;
use App\Filament\Resources\CiraFuenteResource\Pages\ListCiraFuentes;
use App\Models\Cira\CiraFuente;
use App\Models\User;
use Filament\Facades\Filament;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\Test;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use Tests\TestCase;

/** TASK-0046: menú de fuentes de conocimiento de CIRA. PostgreSQL desechable; una transacción revertida por prueba. */
class CiraFuenteTest extends TestCase
{
    use DatabaseTransactions;

    protected $connectionsToTransact = ['pgsql'];

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        Filament::setCurrentPanel(Filament::getPanel('admin'));
        $this->admin = User::factory()->create();
        $this->admin->assignRole(Role::findOrCreate('administrador_perfil', 'web'));
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    private function fuente(array $datos = []): CiraFuente
    {
        return CiraFuente::create($datos + [
            'titulo' => 'ZZZFUENTE Reglamento', 'ambito' => 'inversion', 'responsable' => 'ZZZ Gerencia',
            'consultada' => now()->toDateString(), 'vence' => now()->addMonths(3)->toDateString(),
            'puntos' => [['tema' => 'Regalía', 'texto' => 'ZZZ 20 % en campos nuevos.']],
            'enlaces' => [['url' => 'https://zzz.test/ley', 'corto' => 'ZZZ', 'nombre' => 'ZZZ Ley']],
        ]);
    }

    #[Test]
    public function the_initial_sources_are_loaded_as_drafts_and_none_is_in_use(): void
    {
        $iniciales = CiraFuente::query()->whereIn('titulo', ['Reforma de la Ley Orgánica de Hidrocarburos (2026)', 'Reglamento de la Ley Orgánica de Hidrocarburos', 'Sanciones y licencias de EE. UU. (OFAC)'])->get();

        $this->assertCount(3, $iniciales);
        $this->assertTrue($iniciales->every(fn (CiraFuente $f) => $f->estado === CiraFuente::BORRADOR && ! $f->enUso() && count($f->puntos) > 0 && count($f->enlaces) > 0));
    }

    #[Test]
    public function the_profile_administrator_adds_approves_switches_off_removes_and_restores_a_source(): void
    {
        $this->actingAs($this->admin);
        Livewire::test(CreateCiraFuente::class)
            ->fillForm([
                'titulo' => 'ZZZFUENTE nueva', 'ambito' => 'afiliacion', 'responsable' => 'ZZZ Afiliaciones',
                'consultada' => now()->toDateString(), 'vence' => now()->addMonth()->toDateString(),
                'puntos' => [['tema' => 'Requisitos', 'texto' => 'ZZZ requisito uno.']],
                'enlaces' => [['url' => 'https://zzz.test/afiliacion', 'corto' => 'ZZZ', 'nombre' => '']],
            ])
            ->call('create')->assertHasNoFormErrors();
        $f = CiraFuente::query()->where('titulo', 'ZZZFUENTE nueva')->firstOrFail();
        $this->assertSame(CiraFuente::BORRADOR, $f->estado);
        $this->assertFalse($f->enUso());

        Livewire::test(ListCiraFuentes::class)->loadTable()->assertCanSeeTableRecords([$f])->callTableAction('aprobar', $f);
        $this->assertTrue($f->refresh()->enUso());
        $this->assertEquals($this->admin->id, $f->aprobada_por);

        Livewire::test(ListCiraFuentes::class)->loadTable()->callTableAction('interruptor', $f);
        $this->assertFalse($f->refresh()->enUso());
        Livewire::test(ListCiraFuentes::class)->loadTable()->callTableAction('interruptor', $f);
        $this->assertTrue($f->refresh()->enUso());

        Livewire::test(ListCiraFuentes::class)->loadTable()->callTableAction('delete', $f);
        $this->assertTrue($f->refresh()->trashed());
        $this->assertFalse($f->enUso());
        Livewire::test(ListCiraFuentes::class)->loadTable()->filterTable('trashed', false)->callTableAction('restore', $f);
        $this->assertTrue($f->refresh()->enUso());

        $this->assertSame(['creada', 'aprobada', 'apagada', 'encendida', 'quitada', 'restaurada'], $f->historial()->reorder('id')->pluck('accion')->all());
        $this->assertTrue($f->historial()->get()->every(fn ($h) => (int) $h->usuario_id === $this->admin->id));
    }

    #[Test]
    public function editing_an_approved_source_sends_it_back_to_draft_but_saving_without_changes_does_not(): void
    {
        $this->actingAs($this->admin);
        $f = $this->fuente();
        $f->aprobar();

        Livewire::test(EditCiraFuente::class, ['record' => $f->getKey()])->call('save')->assertHasNoFormErrors();
        $this->assertSame(CiraFuente::APROBADA, $f->refresh()->estado, 'guardar sin cambios no la despublica');

        Livewire::test(EditCiraFuente::class, ['record' => $f->getKey()])->fillForm(['resumen' => 'ZZZ resumen nuevo'])->call('save')->assertHasNoFormErrors();
        $f->refresh();
        $this->assertSame(CiraFuente::BORRADOR, $f->estado);
        $this->assertNull($f->aprobada_por);
        $cambio = $f->historial()->first();
        $this->assertSame('editada, vuelve a borrador', $cambio->accion);
        $this->assertNull($cambio->antes['resumen']);
        $this->assertSame('ZZZ resumen nuevo', $cambio->despues['resumen']);
        Livewire::test(ListCiraFuentes::class)->loadTable()->mountTableAction('historial', $f)->assertSee('ZZZ resumen nuevo');
    }

    #[Test]
    public function an_incomplete_or_expired_source_cannot_be_approved_and_an_expired_one_is_not_used(): void
    {
        $this->actingAs($this->admin);
        $sin = $this->fuente(['responsable' => null, 'vence' => null]);
        Livewire::test(ListCiraFuentes::class)->loadTable()->callTableAction('aprobar', $sin)->assertNotified('Para aprobarla falta: la fecha de vencimiento, el responsable.');
        $this->assertSame(CiraFuente::BORRADOR, $sin->refresh()->estado);

        $f = $this->fuente();
        $f->aprobar();
        $this->travel(4)->months();
        $this->assertFalse($f->refresh()->enUso());
        $this->assertSame(['una fecha de vencimiento futura'], $f->faltantes());
    }

    /** La misma consulta que usa el buscador (Worker, src/fuentes.ts): solo aprobadas, encendidas, no quitadas y no vencidas. */
    #[Test]
    public function the_search_worker_query_returns_only_sources_in_use(): void
    {
        $this->actingAs($this->admin);
        $buena = $this->fuente(['titulo' => 'ZZZ buena']);
        $buena->aprobar();
        $this->fuente(['titulo' => 'ZZZ borrador']);
        $apagada = $this->fuente(['titulo' => 'ZZZ apagada']);
        $apagada->aprobar();
        $apagada->update(['activa' => false]);
        $quitada = $this->fuente(['titulo' => 'ZZZ quitada']);
        $quitada->aprobar();
        $quitada->delete();
        $vencida = $this->fuente(['titulo' => 'ZZZ vencida']);
        $vencida->aprobar();
        \DB::connection('pgsql')->table('cira_fuentes')->where('id', $vencida->id)->update(['vence' => now()->subDays(2)->toDateString()]);

        $filas = \DB::connection('pgsql')->select("select id, titulo, ambito, resumen, puntos, enlaces, consultada::text as consultada, vence::text as vence, estado
            from public.cira_fuentes
            where deleted_at is null and activa and estado in ('aprobada')
                and (vence is null or vence >= (now() at time zone 'America/Caracas')::date)
            order by id limit 60");

        $this->assertSame(['ZZZ buena'], array_column($filas, 'titulo'));
        $this->assertSame('Regalía', json_decode($filas[0]->puntos, true)[0]['tema']);
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}$/', $filas[0]->consultada);
    }

    #[Test]
    public function only_web_links_are_accepted(): void
    {
        $this->actingAs($this->admin);
        Livewire::test(CreateCiraFuente::class)
            ->fillForm(['titulo' => 'ZZZ', 'ambito' => 'general', 'consultada' => now()->toDateString(), 'puntos' => [['tema' => 'a', 'texto' => 'b']], 'enlaces' => [['url' => 'javascript:alert(1)', 'corto' => 'x']]])
            ->call('create')->assertHasFormErrors();
        $this->assertSame(0, CiraFuente::query()->where('titulo', 'ZZZ')->count());
    }

    #[Test]
    public function a_user_without_the_permission_cannot_open_the_menu(): void
    {
        $otro = User::factory()->create();
        $this->actingAs($otro);
        $this->assertFalse(CiraFuenteResource::canViewAny());
        Livewire::test(ListCiraFuentes::class)->assertForbidden();
        Livewire::test(CreateCiraFuente::class)->assertForbidden();

        $this->actingAs($this->admin);
        $this->assertTrue(CiraFuenteResource::canViewAny());
        $this->assertFalse(CiraFuenteResource::can('forceDelete'));
    }
}
