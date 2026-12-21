<?php

namespace App\Services\CiraConfig;

use App\Models\Cira\CiraConfigAjuste;
use App\Models\Cira\CiraConfigPropuesta;
use App\Models\TaxonomySetting;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0041: estado vigente del perfil de prueba de CIRA, el borrador que resulta de aplicarle unos cambios (para la
 * vista previa) y la aplicación y reversión de una propuesta aprobada.
 *
 * Cambios canónicos (ya validados por ValidadorCambios):
 *   ['tipo' => 'fuente', 'fuente' => 'fulltext', 'encendida' => false]
 *   ['tipo' => 'peso', 'fuente' => 'structured', 'peso' => 3.0]         peso null: vuelve al de omisión
 *   ['tipo' => 'sede_region', 'activa' => true]
 *   ['tipo' => 'agregar', 'area' => 'lugar', 'ajuste' => 'estados_sede', 'datos' => [...]]
 *   ['tipo' => 'quitar', 'ajuste_id' => 12]
 */
class EstadoConfig
{
    /** @return array{fuentes: array<string, bool>, pesos: array<string, float>, sede_region: bool, ajustes: list<array{id: int|null, area: string, tipo: string, datos: array}>} */
    public function actual(): array
    {
        $settings = TaxonomySetting::query()->where('key', 'like', Fuentes::PREFIJO.'%')->pluck('value', 'key')->all();
        $fuentes = [];
        $pesos = [];
        foreach (array_keys(Fuentes::LISTA) as $f) {
            $fuentes[$f] = ! array_key_exists(Fuentes::claveEncendida($f), $settings) || (float) $settings[Fuentes::claveEncendida($f)] !== 0.0;
            if (array_key_exists(Fuentes::clavePeso($f), $settings)) {
                $pesos[$f] = (float) $settings[Fuentes::clavePeso($f)];
            }
        }
        $ajustes = CiraConfigPropuesta::tableExists()
            ? CiraConfigAjuste::query()->where('perfil', 'test')->where('activo', true)->orderBy('id')->get()
                ->map(fn (CiraConfigAjuste $a) => ['id' => (int) $a->id, 'area' => $a->area, 'tipo' => $a->tipo, 'datos' => $a->datos])->all()
            : [];

        return [
            'fuentes' => $fuentes,
            'pesos' => $pesos,
            'sede_region' => ! array_key_exists(Fuentes::CLAVE_SEDE_REGION, $settings) || (float) $settings[Fuentes::CLAVE_SEDE_REGION] !== 0.0,
            'ajustes' => $ajustes,
        ];
    }

    /** El estado con los cambios aplicados, sin escribir nada. */
    public function conCambios(array $estado, array $cambios): array
    {
        foreach ($cambios as $c) {
            switch ($c['tipo']) {
                case 'fuente':
                    $estado['fuentes'][$c['fuente']] = (bool) $c['encendida'];
                    break;
                case 'peso':
                    if ($c['peso'] === null) {
                        unset($estado['pesos'][$c['fuente']]);
                    } else {
                        $estado['pesos'][$c['fuente']] = (float) $c['peso'];
                    }
                    break;
                case 'sede_region':
                    $estado['sede_region'] = (bool) $c['activa'];
                    break;
                case 'agregar':
                    $estado['ajustes'][] = ['id' => null, 'area' => $c['area'], 'tipo' => $c['ajuste'], 'datos' => $c['datos']];
                    break;
                case 'quitar':
                    $estado['ajustes'] = array_values(array_filter($estado['ajustes'], fn ($a) => $a['id'] !== (int) $c['ajuste_id']));
                    break;
            }
        }

        return $estado;
    }

    /** Lo que recibe el Worker como borrador de la vista previa (misma forma que lo guardado). */
    public function borrador(array $estado): array
    {
        return [
            'fuentes' => (object) $estado['fuentes'],
            'pesos' => (object) $estado['pesos'],
            'sede_region' => (bool) $estado['sede_region'],
            'ajustes' => array_map(fn ($a) => ['area' => $a['area'], 'tipo' => $a['tipo'], 'datos' => $a['datos']], $estado['ajustes']),
        ];
    }

    /** Aplica una propuesta en una transacción y guarda cómo deshacerla. */
    public function aplicar(CiraConfigPropuesta $propuesta, User $actor): void
    {
        DB::connection('pgsql')->transaction(function () use ($propuesta, $actor) {
            $p = CiraConfigPropuesta::query()->lockForUpdate()->findOrFail($propuesta->getKey());
            if ($p->estado !== CiraConfigPropuesta::BORRADOR) {
                throw new \RuntimeException('La propuesta ya no está pendiente.');
            }
            $deshacer = [];
            foreach ($p->cambios ?? [] as $c) {
                switch ($c['tipo']) {
                    case 'fuente':
                        $deshacer[] = $this->setting(Fuentes::claveEncendida($c['fuente']), $c['encendida'] ? null : 0.0, $actor);
                        break;
                    case 'peso':
                        $deshacer[] = $this->setting(Fuentes::clavePeso($c['fuente']), $c['peso'] === null ? null : (float) $c['peso'], $actor);
                        break;
                    case 'sede_region':
                        $deshacer[] = $this->setting(Fuentes::CLAVE_SEDE_REGION, $c['activa'] ? null : 0.0, $actor);
                        break;
                    case 'agregar':
                        $a = CiraConfigAjuste::query()->create([
                            'perfil' => 'test', 'area' => $c['area'], 'tipo' => $c['ajuste'], 'datos' => $c['datos'],
                            'activo' => true, 'propuesta_id' => $p->getKey(), 'creado_por' => $actor->getKey(),
                        ]);
                        $deshacer[] = ['op' => 'ajuste_creado', 'id' => (int) $a->id];
                        break;
                    case 'quitar':
                        $a = CiraConfigAjuste::query()->where('activo', true)->lockForUpdate()->find((int) $c['ajuste_id']);
                        if (! $a) {
                            throw new \RuntimeException('Uno de los ajustes a quitar ya no está activo.');
                        }
                        $a->update(['activo' => false]);
                        $deshacer[] = ['op' => 'ajuste_quitado', 'id' => (int) $a->id];
                        break;
                }
            }
            $p->update(['estado' => CiraConfigPropuesta::APLICADA, 'deshacer' => $deshacer, 'decidido_por' => $actor->getKey(), 'decidido_at' => now()]);
        });
        $propuesta->refresh();
    }

    /** Deshace una propuesta aplicada si nada posterior tocó lo mismo. */
    public function revertir(CiraConfigPropuesta $propuesta, User $actor): void
    {
        DB::connection('pgsql')->transaction(function () use ($propuesta, $actor) {
            $p = CiraConfigPropuesta::query()->lockForUpdate()->findOrFail($propuesta->getKey());
            if ($p->estado !== CiraConfigPropuesta::APLICADA) {
                throw new \RuntimeException('Solo se puede revertir una propuesta aplicada.');
            }
            $ops = array_reverse($p->deshacer ?? []);
            foreach ($ops as $op) {
                if ($op['op'] === 'setting') {
                    $actual = TaxonomySetting::query()->lockForUpdate()->find($op['key'])?->value;
                    $actual = $actual === null ? null : (float) $actual;
                    $nuevo = $op['nuevo'] === null ? null : (float) $op['nuevo'];
                    if ($actual !== $nuevo) {
                        throw new \RuntimeException('«'.$op['key'].'» cambió después de esta propuesta. Revierta primero la propuesta posterior.');
                    }
                } elseif ($op['op'] === 'ajuste_creado') {
                    if (! CiraConfigAjuste::query()->whereKey($op['id'])->where('activo', true)->exists()) {
                        throw new \RuntimeException('Un ajuste de esta propuesta ya se quitó después. Revierta primero la propuesta posterior.');
                    }
                } elseif ($op['op'] === 'ajuste_quitado') {
                    if (CiraConfigAjuste::query()->whereKey($op['id'])->where('activo', true)->exists()) {
                        throw new \RuntimeException('Un ajuste que esta propuesta quitó ya se reactivó.');
                    }
                }
            }
            foreach ($ops as $op) {
                match ($op['op']) {
                    'setting' => $this->escribir($op['key'], $op['previo'] === null ? null : (float) $op['previo'], $actor),
                    'ajuste_creado' => CiraConfigAjuste::query()->whereKey($op['id'])->update(['activo' => false, 'updated_at' => now()]),
                    'ajuste_quitado' => CiraConfigAjuste::query()->whereKey($op['id'])->update(['activo' => true, 'updated_at' => now()]),
                };
            }
            $p->update(['estado' => CiraConfigPropuesta::REVERTIDA, 'revertido_por' => $actor->getKey(), 'revertido_at' => now()]);
        });
        $propuesta->refresh();
    }

    /** Escribe una clave (null la borra: vuelve al valor por omisión) y devuelve la operación inversa. */
    private function setting(string $key, ?float $valor, User $actor): array
    {
        $previo = TaxonomySetting::query()->lockForUpdate()->find($key)?->value;
        $this->escribir($key, $valor, $actor);

        return ['op' => 'setting', 'key' => $key, 'previo' => $previo === null ? null : (float) $previo, 'nuevo' => $valor];
    }

    private function escribir(string $key, ?float $valor, User $actor): void
    {
        if ($valor === null) {
            TaxonomySetting::query()->whereKey($key)->delete();

            return;
        }
        TaxonomySetting::query()->updateOrCreate(['key' => $key], ['value' => $valor, 'updated_by' => $actor->getKey()]);
    }
}
