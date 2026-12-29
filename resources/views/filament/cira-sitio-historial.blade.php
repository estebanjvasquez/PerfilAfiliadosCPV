<div class="grid gap-3 text-sm">
    @forelse ($cambios as $c)
        <div class="rounded-lg border border-gray-200 dark:border-white/10 p-3">
            <strong>{{ ucfirst($c->accion) }}</strong>
            <span class="text-gray-500">· {{ $c->created_at?->timezone('America/Caracas')->format('d/m/Y H:i') }} · {{ $c->usuario?->name ?? 'Sistema' }}</span>
            @if ($c->documento)<div class="text-gray-500">{{ $c->documento->titulo ?? $c->documento->url_canonica }}</div>@endif
            @if (filled($c->despues['autorizacion_nota'] ?? null))<div>{{ $c->despues['autorizacion_nota'] }}</div>@endif
            @if (filled($c->despues['motivo'] ?? null))<div>{{ $c->despues['motivo'] }}</div>@endif
        </div>
    @empty
        <p class="text-gray-500">Sin cambios registrados.</p>
    @endforelse
</div>
