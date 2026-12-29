<?php

namespace App\Models\Cira;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * TASK-0048: una página de un sitio web, por su URL canónica. Las decisiones de personas (aprobar, rechazar, bloquear,
 * volver atrás) surten efecto en el momento; lo que encuentra el recorrido lo publica `Sincronizador::publicar()`.
 */
class CiraDocumento extends Model
{
    public const ESTADOS = [
        'descubierto' => 'Por visitar', 'publicado' => 'Publicado', 'en_revision' => 'Espera revisión', 'omitido' => 'Omitido',
        'duplicado' => 'Repetido', 'redirigido' => 'Cambió de dirección', 'retirado' => 'Ya no existe', 'bloqueado' => 'Bloqueado',
    ];

    protected $connection = 'pgsql';

    protected $table = 'cira_documentos';

    protected $guarded = ['id'];

    protected $attributes = ['estado' => 'descubierto', 'fallos_seguidos' => 0, 'bajas_seguidas' => 0, 'sensible' => false];

    protected $casts = ['resultado' => 'array', 'sensible' => 'boolean', 'visitado_at' => 'datetime', 'comprobado_at' => 'datetime', 'valido_hasta' => 'date'];

    public function sitio(): BelongsTo
    {
        return $this->belongsTo(CiraSitio::class, 'sitio_id')->withTrashed();
    }

    public function versiones(): HasMany
    {
        return $this->hasMany(CiraDocumentoVersion::class, 'documento_id')->latest('n');
    }

    public function vigente(): BelongsTo
    {
        return $this->belongsTo(CiraDocumentoVersion::class, 'version_vigente_id');
    }

    public function pendiente(): BelongsTo
    {
        return $this->belongsTo(CiraDocumentoVersion::class, 'version_pendiente_id');
    }

    /** Publicado, pero sin comprobar dentro del plazo del sitio: CIRA ya no lo usa. */
    public function desactualizado(): bool
    {
        return $this->estado === 'publicado' && ($this->comprobado_at === null || $this->comprobado_at->lt(now()->subDays($this->sitio->vigencia_dias))
            || ($this->valido_hasta !== null && $this->valido_hasta->toDateString() < now('America/Caracas')->toDateString()));
    }

    public function aprobarPendiente(): void
    {
        $this->decidir('versión aprobada', function (self $d): void {
            $v = $d->version_pendiente_id ? CiraDocumentoVersion::query()->lockForUpdate()->find($d->version_pendiente_id) : null;
            if ($v === null || $v->estado !== 'pendiente' || $d->estado === 'bloqueado') {
                throw new \DomainException('Esta página no tiene una versión esperando revisión.');
            }
            $v->update(['aprobada_por' => Auth::id(), 'aprobada_at' => now()]);
            $d->ponerVigente($v, 'reemplazada');
        });
    }

    public function rechazarPendiente(): void
    {
        $this->decidir('versión rechazada', function (self $d): void {
            $v = $d->version_pendiente_id ? CiraDocumentoVersion::query()->lockForUpdate()->find($d->version_pendiente_id) : null;
            if ($v === null || $v->estado !== 'pendiente') {
                throw new \DomainException('Esta página no tiene una versión esperando revisión.');
            }
            $v->update(['estado' => 'rechazada']);
            $d->update(['version_pendiente_id' => null] + ($d->estado === 'en_revision' ? ['estado' => 'omitido', 'motivo' => 'contenido rechazado en la revisión'] : []));
        });
    }

    /** Sale de las respuestas ahora y ningún recorrido la vuelve a publicar. Sus versiones quedan revocadas. */
    public function bloquear(string $motivo): void
    {
        $this->decidir('página bloqueada', function (self $d) use ($motivo): void {
            $d->versiones()->whereIn('estado', ['lista', 'pendiente', 'vigente', 'reemplazada', 'revertida'])->update(['estado' => 'revocada']);
            $d->update(['estado' => 'bloqueado', 'motivo' => $motivo, 'version_vigente_id' => null, 'version_pendiente_id' => null, 'resultado' => null]);
        });
    }

    /** Vuelve a la lista por visitar. No recupera el texto revocado: si la página dice lo mismo, pasa por revisión. */
    public function desbloquear(): void
    {
        $this->decidir('página desbloqueada', function (self $d): void {
            if ($d->estado !== 'bloqueado') {
                throw new \DomainException('Esta página no está bloqueada.');
            }
            $d->update(['estado' => 'descubierto', 'motivo' => null, 'visitado_at' => null, 'etag' => null, 'last_modified' => null]);
        });
    }

    public function revertirA(CiraDocumentoVersion $v): void
    {
        $this->decidir('vuelta a una versión anterior', function (self $d) use ($v): void {
            $v = CiraDocumentoVersion::query()->lockForUpdate()->find($v->getKey());
            if ($d->estado !== 'publicado' || $v === null || (int) $v->documento_id !== (int) $d->id || $v->estado !== 'reemplazada') {
                throw new \DomainException('Solo se puede volver a una versión que estuvo publicada y no fue revocada ni rechazada.');
            }
            $d->ponerVigente($v, 'revertida');
        }, ['version' => $v->n]);
    }

    /** Cambia la versión que se cita. `comprobado_at` se renueva: una persona acaba de dar por bueno ese texto. */
    public function ponerVigente(CiraDocumentoVersion $v, string $anteriorQueda): void
    {
        if ($this->version_vigente_id && (int) $this->version_vigente_id !== (int) $v->id) {
            CiraDocumentoVersion::query()->whereKey($this->version_vigente_id)->update(['estado' => $anteriorQueda]);
        }
        $v->update(['estado' => 'vigente']);
        $this->update([
            'estado' => 'publicado', 'motivo' => null, 'titulo' => $v->titulo, 'version_vigente_id' => $v->id, 'comprobado_at' => now(), 'resultado' => null,
            'version_pendiente_id' => (int) $this->version_pendiente_id === (int) $v->id ? null : $this->version_pendiente_id,
        ]);
    }

    private function decidir(string $accion, \Closure $f, array $datos = []): void
    {
        DB::connection('pgsql')->transaction(function () use ($accion, $f, $datos): void {
            $d = self::query()->lockForUpdate()->findOrFail($this->getKey());
            $antes = $d->only(['estado', 'version_vigente_id', 'version_pendiente_id']);
            $f($d);
            $d->sitio->anotar($accion, $antes, $d->only(['estado', 'motivo', 'version_vigente_id', 'version_pendiente_id']) + $datos, $d->getKey());
        });
        $this->refresh();
    }
}
