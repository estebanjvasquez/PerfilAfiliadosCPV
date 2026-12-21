<?php

namespace App\Services\CiraConfig;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * TASK-0041: llamadas del panel al Worker del buscador (solo lectura). Usa la misma URL base y el mismo token que el
 * panel ya tiene para los embeddings (`services.mcp.embed_url` y `services.mcp.embed_token`): no hace falta otra
 * credencial. Los errores salen saneados: nunca se copia la respuesta ni el token.
 */
class WorkerClient
{
    public function base(): ?string
    {
        $url = (string) config('services.mcp.embed_url');
        if ($url === '') {
            return null;
        }

        return preg_replace('#/embed/?$#', '', rtrim($url, '/'));
    }

    public function disponible(): bool
    {
        return $this->base() !== null && filled(config('services.mcp.embed_token'));
    }

    /** Fuentes, mapa vigente (registros y regiones) y estados. Caché corta: cambia solo al aprobar ajustes. */
    public function inventario(bool $fresco = false): array
    {
        if ($fresco) {
            Cache::forget('cira-config:inventario');
        }

        return Cache::remember('cira-config:inventario', 60, fn () => $this->get('/cira-config/inventario', 20));
    }

    /**
     * @param  list<array{query?: string, lugar?: string}>  $consultas
     */
    public function vistaPrevia(array $consultas, array $borrador): array
    {
        return $this->post('/cira-config/vista-previa', ['consultas' => array_values($consultas), 'borrador' => $borrador], 120);
    }

    public function olvidarInventario(): void
    {
        Cache::forget('cira-config:inventario');
    }

    private function get(string $ruta, int $timeout): array
    {
        return $this->send(fn () => Http::withToken((string) config('services.mcp.embed_token'))->acceptJson()->timeout($timeout)->get($this->base().$ruta));
    }

    private function post(string $ruta, array $cuerpo, int $timeout): array
    {
        return $this->send(fn () => Http::withToken((string) config('services.mcp.embed_token'))->acceptJson()->timeout($timeout)->post($this->base().$ruta, $cuerpo));
    }

    private function send(\Closure $request): array
    {
        if (! $this->disponible()) {
            throw new \RuntimeException('El buscador no está configurado en este servidor.');
        }
        try {
            $response = $request();
        } catch (ConnectionException) {
            throw new \RuntimeException('El buscador no respondió a tiempo.');
        }
        if (! $response->successful()) {
            throw new \RuntimeException('El buscador devolvió un error ('.$response->status().').');
        }
        $json = $response->json();

        return is_array($json) ? $json : throw new \RuntimeException('El buscador devolvió una respuesta inesperada.');
    }
}
