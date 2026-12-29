<?php

namespace App\Models\Cira;

use App\Services\CiraWeb\Direccion;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

/**
 * TASK-0048: un sitio web que CIRA puede consultar. Dos permisos distintos, los dos apagados al crearlo:
 * - `aprobar()`: alguien aprobó el origen y su alcance; desde entonces se recorre solo. Cambiar el alcance lo desaprueba.
 * - `autorizar()`: la Cámara permite usar el texto en respuestas de CIRA. Sin esto se indexa y se revisa, pero no se cita.
 */
class CiraSitio extends Model
{
    use SoftDeletes;

    public const ALCANCE = ['url_base', 'dominios', 'rutas_permitidas', 'exclusiones'];

    public const POLITICAS = ['automatica' => 'Publicar sola; lo delicado espera revisión', 'revision' => 'Todo cambio espera revisión'];

    protected $connection = 'pgsql';

    protected $table = 'cira_sitios';

    protected $guarded = ['id'];

    protected $attributes = [
        'dominios' => '[]', 'rutas_permitidas' => '["/"]', 'exclusiones' => '[]', 'activo' => true, 'autorizado_respuestas' => false,
        'frecuencia_horas' => 24, 'vigencia_dias' => 30, 'politica_actualizacion' => 'automatica',
        'max_paginas' => 60, 'max_segundos' => 240, 'pausa_ms' => 1000, 'fallos_seguidos' => 0,
    ];

    protected $casts = [
        'dominios' => 'array', 'rutas_permitidas' => 'array', 'exclusiones' => 'array',
        'activo' => 'boolean', 'autorizado_respuestas' => 'boolean',
        'aprobado_at' => 'datetime', 'autorizado_at' => 'datetime', 'ciclo_desde' => 'datetime', 'proxima_at' => 'datetime', 'publicado_at' => 'datetime',
    ];

    protected static function booted(): void
    {
        static::saving(function (self $s): void {
            $s->dominios = array_values(array_unique(array_map(fn ($d) => mb_strtolower(trim((string) $d)), $s->dominios ?: [(string) parse_url((string) $s->url_base, PHP_URL_HOST)])));
            $s->rutas_permitidas = array_values(array_filter(array_map('trim', $s->rutas_permitidas ?? []))) ?: ['/'];
            $s->exclusiones = array_values(array_filter(array_map('trim', $s->exclusiones ?? [])));
            if (Direccion::canonica((string) $s->url_base) === null || ! Direccion::enDominio((string) $s->url_base, $s->dominios)) {
                throw new \DomainException('La dirección base debe empezar por https:// y estar en los dominios permitidos.');
            }
            if ($s->exists && $s->cambioAlcance()) {
                $s->aprobado_at = null;
                $s->aprobado_por = null;
            }
        });
        static::updated(function (self $s): void {
            // Lo que deja de estar permitido sale de las respuestas en el momento, sin esperar el próximo recorrido.
            if ($s->cambioAlcance()) {
                $s->documentos()->whereIn('estado', ['descubierto', 'publicado', 'en_revision'])->get()
                    ->reject(fn (CiraDocumento $d) => Direccion::permitida($d->url_canonica, $s))
                    ->each(fn (CiraDocumento $d) => $d->update(['estado' => 'omitido', 'motivo' => 'fuera del alcance aprobado', 'resultado' => null]));
            }
            if ($cambios = array_diff_key($s->getChanges(), array_flip(['updated_at', 'deleted_at', 'ciclo_desde', 'proxima_at', 'publicado_at', 'fallos_seguidos', 'aviso', 'senal_robots']))) {
                $s->anotar(match (true) {
                    array_key_exists('autorizado_respuestas', $cambios) => $s->autorizado_respuestas ? 'uso en respuestas autorizado' : 'uso en respuestas revocado',
                    ($cambios['aprobado_at'] ?? null) !== null => 'origen aprobado',
                    array_key_exists('activo', $cambios) => $s->activo ? 'reanudado' : 'en pausa',
                    default => 'editado',
                }, array_intersect_key($s->getOriginal(), $cambios), $cambios);
            }
        });
        static::created(fn (self $s) => $s->anotar('creado', null, $s->only(['nombre', ...self::ALCANCE])));
        static::deleted(fn (self $s) => $s->isForceDeleting() ? null : $s->anotar('quitado'));
        static::restored(fn (self $s) => $s->anotar('restaurado'));
    }

    public static function tableExists(): bool
    {
        return Schema::connection('pgsql')->hasTable('cira_sitios');
    }

    public function documentos(): HasMany
    {
        return $this->hasMany(CiraDocumento::class, 'sitio_id');
    }

    public function sincronizaciones(): HasMany
    {
        return $this->hasMany(CiraSincronizacion::class, 'sitio_id')->latest('id');
    }

    public function historial(): HasMany
    {
        return $this->hasMany(CiraSitioHistorial::class, 'sitio_id')->latest('id');
    }

    public function recorrible(): bool
    {
        return $this->activo && $this->aprobado_at !== null && ! $this->trashed();
    }

    public function enUso(): bool
    {
        return $this->activo && $this->autorizado_respuestas && ! $this->trashed();
    }

    public function aprobar(): void
    {
        if (blank($this->responsable)) {
            throw new \DomainException('Para aprobarlo falta el responsable.');
        }
        $this->update(['aprobado_at' => now(), 'aprobado_por' => Auth::id(), 'proxima_at' => now()]);
    }

    public function autorizar(string $nota): void
    {
        if ($this->aprobado_at === null) {
            throw new \DomainException('Primero apruebe el origen y su alcance.');
        }
        if (blank($nota)) {
            throw new \DomainException('Indique quién autorizó el uso y dónde consta.');
        }
        $this->update(['autorizado_respuestas' => true, 'autorizacion_nota' => trim($nota), 'autorizado_por' => Auth::id(), 'autorizado_at' => now()]);
    }

    public function revocar(): void
    {
        $this->update(['autorizado_respuestas' => false, 'autorizado_por' => Auth::id(), 'autorizado_at' => now()]);
    }

    public function anotar(string $accion, ?array $antes = null, ?array $despues = null, ?int $documentoId = null): void
    {
        CiraSitioHistorial::create(['sitio_id' => $this->getKey(), 'documento_id' => $documentoId, 'accion' => $accion, 'antes' => $antes, 'despues' => $despues, 'usuario_id' => Auth::id(), 'created_at' => now()]);
    }

    /** Compara valores decodificados: PostgreSQL devuelve el JSONB con otro formato de texto. */
    private function cambioAlcance(): bool
    {
        foreach (self::ALCANCE as $c) {
            if ($this->getOriginal($c) != $this->getAttribute($c)) {
                return true;
            }
        }

        return false;
    }
}
