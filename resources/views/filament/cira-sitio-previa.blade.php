<div class="grid gap-3 text-sm">
    @if ($corrida->conteo['senal_robots'] ?? null)<p>Señal de uso del sitio: {{ $corrida->conteo['senal_robots'] }}</p>@endif
    @foreach ($corrida->detalle as $p)
        <div class="rounded-lg border border-gray-200 dark:border-white/10 p-3">
            <strong>{{ $p['titulo'] ?? 'No se usaría' }}</strong>
            <div class="text-gray-500" style="overflow-wrap: anywhere">{{ $p['url'] }}</div>
            @if ($p['motivo'])<div>{{ ucfirst($p['motivo']) }}</div>@endif
            @if ($p['motivos'])<div class="text-warning-600">Esperaría revisión: {{ implode(', ', $p['motivos']) }}</div>@endif
            @if ($p['muestra'])<div class="mt-2" style="white-space: pre-line">{{ $p['muestra'] }}</div>@endif
        </div>
    @endforeach
</div>
