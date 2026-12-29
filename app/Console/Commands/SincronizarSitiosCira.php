<?php

namespace App\Console\Commands;

use App\Models\Cira\CiraSitio;
use App\Services\CiraWeb\Sincronizador;
use Illuminate\Console\Command;

/**
 * TASK-0048: recorre los sitios web aprobados para CIRA. Sin argumentos toma los que ya les toca (lo que hace el
 * programador). `--previa` muestra qué encontraría sin guardar páginas ni publicar nada.
 */
class SincronizarSitiosCira extends Command
{
    protected $signature = 'cira:sincronizar-sitios {sitio? : número del sitio} {--previa : solo mostrar qué encontraría} {--ahora : no esperar su turno}';

    protected $description = 'Actualiza las páginas web que CIRA puede consultar';

    public function handle(Sincronizador $sincronizador): int
    {
        if (! CiraSitio::tableExists()) {
            $this->warn('La sección de sitios web no está instalada.');

            return self::SUCCESS;
        }
        $id = $this->argument('sitio');
        if (($this->option('previa') || $this->option('ahora')) && $id === null) {
            $this->error('Indique el número del sitio.');

            return self::INVALID;
        }
        $sitios = CiraSitio::query()->where('activo', true)
            ->when($id !== null, fn ($q) => $q->whereKey($id))
            ->when(! $this->option('previa'), fn ($q) => $q->whereNotNull('aprobado_at'))
            ->when(! $this->option('previa') && ! $this->option('ahora'), fn ($q) => $q->where(fn ($q) => $q->whereNull('proxima_at')->orWhere('proxima_at', '<=', now())))
            ->orderByRaw('proxima_at nulls first')->get();
        if ($sitios->isEmpty()) {
            $this->info('No hay sitios por recorrer.');

            return $id === null ? self::SUCCESS : self::FAILURE;
        }
        $bien = true;
        foreach ($sitios as $sitio) {
            $c = $sincronizador->ejecutar($sitio, $this->option('previa') ? 'previa' : ($this->option('ahora') ? 'manual' : 'programada'));
            if ($c === null) {
                $this->warn("{$sitio->nombre}: ya hay un recorrido en curso.");

                continue;
            }
            $this->line("{$sitio->nombre}: {$c->estado} · ".json_encode($c->conteo, JSON_UNESCAPED_UNICODE).($c->error ? " · {$c->error}" : ''));
            foreach ($c->detalle as $d) {
                $this->line("  {$d['estado']}  {$d['url']}  ".($d['titulo'] ?? $d['motivo'] ?? '').($d['motivos'] ? '  [revisión: '.implode(', ', $d['motivos']).']' : ''));
            }
            $bien = $bien && $c->estado !== 'fallida';
        }

        return $bien ? self::SUCCESS : self::FAILURE;
    }
}
