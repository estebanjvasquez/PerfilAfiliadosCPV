<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

/**
 * TASK-0046: una fuente de conocimiento de CIRA. CIRA usa solo las aprobadas, activas y no vencidas (`enUso()`), y solo
 * dice lo que está escrito en `resumen` y `puntos`: no abre los enlaces. Cambiar el contenido de una fuente aprobada la
 * devuelve a borrador, para que nadie publique un texto sin revisar. Todo cambio queda en `cira_fuentes_historial`.
 */
class CiraFuente extends Model
{
    use SoftDeletes;

    public const BORRADOR = 'borrador';

    public const APROBADA = 'aprobada';

    public const ESTADOS = [self::BORRADOR => 'Borrador', self::APROBADA => 'Aprobada'];

    public const AMBITOS = [
        'inversion' => 'Inversionistas (leyes, contratos, impuestos, sanciones)',
        'proveedores' => 'Proveedores (cómo vender en Venezuela)',
        'afiliacion' => 'Afiliación a la Cámara',
        'general' => 'Información general',
    ];

    private const CONTENIDO = ['titulo', 'ambito', 'resumen', 'puntos', 'enlaces', 'consultada', 'vence', 'responsable'];

    protected $connection = 'pgsql';

    protected $table = 'cira_fuentes';

    protected $guarded = ['id'];

    protected $attributes = ['estado' => self::BORRADOR, 'activa' => true, 'puntos' => '[]', 'enlaces' => '[]'];

    protected $casts = [
        'puntos' => 'array',
        'enlaces' => 'array',
        'activa' => 'boolean',
        'consultada' => 'date',
        'vence' => 'date',
        'aprobada_at' => 'datetime',
    ];

    /** @var array<string, mixed>|null contenido anterior, para el historial */
    private ?array $antes = null;

    protected static function booted(): void
    {
        static::saving(function (self $f): void {
            $f->antes = $f->exists ? self::retrato((new self)->setRawAttributes($f->getRawOriginal())) : null;
            if ($f->antes !== null && $f->estado === self::APROBADA && $f->getRawOriginal('estado') === self::APROBADA && $f->cambioContenido()) {
                $f->estado = self::BORRADOR;
            }
            if ($f->estado === self::BORRADOR) {
                $f->aprobada_por = null;
                $f->aprobada_at = null;
            }
            $f->actualizada_por = Auth::id() ?? $f->actualizada_por;
            if (! $f->exists) {
                $f->creada_por = Auth::id();
            }
        });
        static::saved(function (self $f): void {
            $despues = self::retrato($f);
            if ($f->antes === null) {
                $f->anotar('creada', null, $despues);
            } elseif ($f->antes != $despues) {
                $accion = match (true) {
                    $f->antes['estado'] !== $despues['estado'] => $despues['estado'] === self::APROBADA ? 'aprobada' : 'editada, vuelve a borrador',
                    $f->antes['activa'] !== $despues['activa'] => $despues['activa'] ? 'encendida' : 'apagada',
                    default => 'editada',
                };
                $f->anotar($accion, $f->antes, $despues);
            }
            $f->antes = null;
        });
        static::deleted(fn (self $f) => $f->isForceDeleting() ? null : $f->anotar('quitada', self::retrato($f), null));
        static::restored(fn (self $f) => $f->anotar('restaurada', null, self::retrato($f)));
    }

    public static function tableExists(): bool
    {
        return Schema::connection('pgsql')->hasTable('cira_fuentes');
    }

    public function historial(): HasMany
    {
        return $this->hasMany(CiraFuenteHistorial::class, 'fuente_id')->latest('id');
    }

    public function vencida(): bool
    {
        return $this->vence !== null && $this->vence->toDateString() < now('America/Caracas')->toDateString();
    }

    public function enUso(): bool
    {
        return $this->estado === self::APROBADA && $this->activa && ! $this->vencida() && ! $this->trashed();
    }

    /** Lo que falta para poder aprobarla. @return list<string> */
    public function faltantes(): array
    {
        return array_values(array_filter([
            collect($this->puntos)->filter(fn ($p) => filled($p['texto'] ?? null))->isEmpty() ? 'al menos un punto con texto' : null,
            collect($this->enlaces)->filter(fn ($e) => filled($e['url'] ?? null))->isEmpty() ? 'al menos un enlace' : null,
            $this->consultada === null ? 'la fecha de consulta' : null,
            $this->vence === null ? 'la fecha de vencimiento' : null,
            $this->vencida() ? 'una fecha de vencimiento futura' : null,
            blank($this->responsable) ? 'el responsable' : null,
        ]));
    }

    public function aprobar(): void
    {
        if ($faltan = $this->faltantes()) {
            throw new \DomainException('Para aprobarla falta: '.implode(', ', $faltan).'.');
        }
        $this->fill(['estado' => self::APROBADA, 'aprobada_por' => Auth::id(), 'aprobada_at' => now()])->save();
    }

    /** Compara valores, no el orden de las claves (PostgreSQL reordena las de JSONB). */
    private function cambioContenido(): bool
    {
        $ahora = self::retrato($this);
        foreach (self::CONTENIDO as $c) {
            if ($this->antes[$c] != $ahora[$c]) {
                return true;
            }
        }

        return false;
    }

    /** @return array<string, mixed> */
    private static function retrato(self $f): array
    {
        $ordenar = fn (array $filas) => array_values(array_map(function ($x) {
            $x = array_filter((array) $x, fn ($v) => filled($v));
            ksort($x);

            return $x;
        }, $filas));

        return [
            'titulo' => $f->titulo, 'ambito' => $f->ambito, 'resumen' => $f->resumen ?: null,
            'puntos' => $ordenar($f->puntos ?? []), 'enlaces' => $ordenar($f->enlaces ?? []),
            'consultada' => $f->consultada?->toDateString(), 'vence' => $f->vence?->toDateString(),
            'responsable' => $f->responsable ?: null, 'estado' => $f->estado, 'activa' => (bool) $f->activa,
        ];
    }

    private function anotar(string $accion, ?array $antes, ?array $despues): void
    {
        CiraFuenteHistorial::create(['fuente_id' => $this->getKey(), 'accion' => $accion, 'antes' => $antes, 'despues' => $despues, 'usuario_id' => Auth::id(), 'created_at' => now()]);
    }
}
