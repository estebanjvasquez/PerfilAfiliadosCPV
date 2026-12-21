<?php

namespace App\Filament\Pages;

use App\Models\Cira\CiraConfigPropuesta;
use App\Models\User;
use App\Services\CategoryAnalysis\CategoryAnalysisException;
use App\Services\CiraConfig\ConfiguradorService;
use App\Services\CiraConfig\Describir;
use App\Services\CiraConfig\Fuentes;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Illuminate\Support\Facades\Auth;

/**
 * TASK-0041 (2026-12-21): configurador del buscador de CIRA Test. Interruptores y pesos de las fuentes, y un chat en el
 * que la IA convierte instrucciones («el Lago debe incluir Zulia») en cambios concretos. Todo cambio queda como
 * propuesta con vista previa (qué empresas entran y salen) y se aplica solo al aprobarlo; se puede revertir. Afecta solo
 * al perfil de prueba que usa CIRA Test: CIRA de producción no lo lee.
 */
class CiraSearchConfiguratorPage extends Page
{
    protected static ?string $navigationIcon = 'heroicon-o-adjustments-horizontal';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Configurador del buscador';

    protected static ?string $title = 'Configurador del buscador (CIRA Test)';

    protected static ?string $slug = 'cira-busquedas/configurador';

    protected static ?int $navigationSort = 4;

    protected static string $view = 'filament.pages.cira-search-configurator';

    public string $mensaje = '';

    /** @var array<string, bool> */
    public array $fuentes = [];

    /** @var array<string, string> */
    public array $pesos = [];

    public bool $sedeRegion = true;

    public string $consultasManual = "bombas\nmantenimiento de tanques\noperadores @ la faja";

    public static function canAccess(): bool
    {
        $user = Auth::user();

        return $user instanceof User && ConfiguradorService::puedeUsar($user) && CiraConfigPropuesta::tableExists();
    }

    public function boot(): void
    {
        abort_unless(static::canAccess(), 403);
    }

    public function mount(): void
    {
        $this->cargarFormulario();
    }

    private function servicio(): ConfiguradorService
    {
        return app(ConfiguradorService::class);
    }

    private function cargarFormulario(): void
    {
        $estado = $this->servicio()->estado()->actual();
        $this->fuentes = $estado['fuentes'];
        $this->pesos = [];
        foreach (array_keys(Fuentes::LISTA) as $f) {
            $this->pesos[$f] = array_key_exists($f, $estado['pesos']) ? (string) $estado['pesos'][$f] : '';
        }
        $this->sedeRegion = $estado['sede_region'];
    }

    public function enviar(): void
    {
        $this->accion(function (User $user) {
            $p = $this->servicio()->enviar($this->mensaje, $user);
            $this->mensaje = '';
            if ($p->estado === CiraConfigPropuesta::BORRADOR) {
                Notification::make()->success()->title('Propuesta lista. Revise la vista previa antes de aprobar.')->send();
            }
        });
    }

    /** Diferencias entre el formulario y lo vigente → propuesta manual con vista previa. */
    public function proponerManual(): void
    {
        $this->accion(function (User $user) {
            $estado = $this->servicio()->estado()->actual();
            $cambios = [];
            foreach (array_keys(Fuentes::LISTA) as $f) {
                $on = (bool) ($this->fuentes[$f] ?? true);
                if ($on !== ($estado['fuentes'][$f] ?? true)) {
                    $cambios[] = ['tipo' => 'fuente', 'fuente' => $f, 'encendida' => $on];
                }
                $peso = trim((string) ($this->pesos[$f] ?? ''));
                $vigente = $estado['pesos'][$f] ?? null;
                if ($peso === '' && $vigente !== null) {
                    $cambios[] = ['tipo' => 'peso', 'fuente' => $f, 'peso' => null];
                } elseif ($peso !== '' && (! is_numeric($peso) || $vigente === null || abs((float) $peso - $vigente) > 0.0001)) {
                    $cambios[] = ['tipo' => 'peso', 'fuente' => $f, 'peso' => $peso];
                }
            }
            if ($this->sedeRegion !== $estado['sede_region']) {
                $cambios[] = ['tipo' => 'sede_region', 'activa' => $this->sedeRegion];
            }
            if (! $cambios) {
                Notification::make()->warning()->title('No hay cambios respecto de lo vigente.')->send();

                return;
            }
            $this->servicio()->manual($cambios, 'Cambio manual de fuentes y pesos', ConfiguradorService::parsearConsultas($this->consultasManual), $user);
            Notification::make()->success()->title('Propuesta lista. Revise la vista previa antes de aprobar.')->send();
        });
    }

    public function quitarAjuste(int $id): void
    {
        $this->accion(function (User $user) use ($id) {
            $this->servicio()->manual([['tipo' => 'quitar', 'ajuste_id' => $id]], 'Quitar el ajuste n.º '.$id, [], $user);
            Notification::make()->success()->title('Propuesta para quitar el ajuste lista. Apruébela para aplicarla.')->send();
        });
    }

    public function aprobar(int $id): void
    {
        $this->accion(function (User $user) use ($id) {
            $this->servicio()->aprobar($this->propuesta($id), $user);
            $this->cargarFormulario();
            Notification::make()->success()->title('Aplicada. CIRA Test la usa en menos de un minuto.')->send();
        });
    }

    public function descartar(int $id): void
    {
        $this->accion(function (User $user) use ($id) {
            $this->servicio()->descartar($this->propuesta($id), $user);
            Notification::make()->success()->title('Propuesta descartada.')->send();
        });
    }

    public function revertir(int $id): void
    {
        $this->accion(function (User $user) use ($id) {
            $this->servicio()->revertir($this->propuesta($id), $user);
            $this->cargarFormulario();
            Notification::make()->success()->title('Revertida. CIRA Test vuelve a lo anterior en menos de un minuto.')->send();
        });
    }

    public function recalcular(int $id): void
    {
        $this->accion(function () use ($id) {
            $p = $this->propuesta($id);
            if ($p->estado !== CiraConfigPropuesta::BORRADOR) {
                throw new CategoryAnalysisException('Solo se recalcula una propuesta pendiente.');
            }
            $this->servicio()->vistaPrevia($p);
        });
    }

    private function propuesta(int $id): CiraConfigPropuesta
    {
        return CiraConfigPropuesta::query()->findOrFail($id);
    }

    private function accion(\Closure $fn): void
    {
        abort_unless(static::canAccess(), 403);
        try {
            $fn(Auth::user());
        } catch (CategoryAnalysisException|\RuntimeException $e) {
            Notification::make()->danger()->title($e->getMessage())->send();
        }
    }

    protected function getViewData(): array
    {
        $servicio = $this->servicio();
        $estado = $servicio->estado()->actual();
        $nombres = [];
        $errorWorker = null;
        try {
            $inv = $servicio->worker()->inventario();
            foreach ($inv['mapa']['registros'] ?? [] as $r) {
                $nombres[$r['id']] = $r['nombre'];
            }
            foreach ($inv['mapa']['regiones'] ?? [] as $r) {
                $nombres[$r['id']] = $r['nombre'];
            }
        } catch (\RuntimeException $e) {
            $errorWorker = $e->getMessage();
        }
        $propuestas = CiraConfigPropuesta::query()->latest('id')->limit(30)->get()->reverse()->values();

        return [
            'catalogo' => Fuentes::LISTA,
            'ajustes' => collect($estado['ajustes'])->map(fn ($a) => $a + ['descripcion' => Describir::ajuste($a, $nombres)])->groupBy('area'),
            'areas' => ['lugar' => 'Mapa de lugares', 'vocabulario' => 'Vocabulario de prueba', 'regla' => 'Reglas del agente'],
            'propuestas' => $propuestas,
            'estados' => CiraConfigPropuesta::ESTADOS,
            'iaDisponible' => $servicio->iaDisponible(),
            'errorWorker' => $errorWorker,
            'vistaLista' => fn (CiraConfigPropuesta $p) => $servicio->vistaLista($p),
            'fecha' => fn ($d) => $d?->timezone('America/Caracas')->format('d/m/Y H:i'),
        ];
    }
}
