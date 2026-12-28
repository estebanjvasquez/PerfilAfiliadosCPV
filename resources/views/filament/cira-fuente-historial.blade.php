@php
    $nombres = ['titulo' => 'Título', 'ambito' => 'Para quién', 'resumen' => 'Resumen', 'puntos' => 'Puntos', 'enlaces' => 'Enlaces', 'consultada' => 'Fecha de consulta', 'vence' => 'Vencimiento', 'responsable' => 'Responsable', 'estado' => 'Estado', 'activa' => 'Encendida'];
    $texto = fn ($v) => match (true) { is_bool($v) => $v ? 'sí' : 'no', is_array($v) => collect($v)->map(fn ($x) => isset($x['texto']) ? ($x['tema'] ?? '').': '.$x['texto'] : ($x['url'] ?? ''))->join("\n"), default => (string) $v };
@endphp
<div class="grid gap-3 text-sm">
    @forelse ($cambios as $c)
        <div class="rounded-lg border border-gray-200 dark:border-white/10 p-3">
            <strong>{{ ucfirst($c->accion) }}</strong>
            <span class="text-gray-500">· {{ $c->created_at?->timezone('America/Caracas')->format('d/m/Y H:i') }} · {{ $c->usuario?->name ?? 'Sistema' }}</span>
            @if ($c->antes && $c->despues)
                <ul class="mt-2 grid gap-2">
                    @foreach ($nombres as $k => $n)
                        @if (($c->antes[$k] ?? null) != ($c->despues[$k] ?? null))
                            <li>
                                <span class="text-gray-500">{{ $n }}:</span>
                                <span class="text-gray-500" style="white-space: pre-line; text-decoration: line-through">{{ $texto($c->antes[$k] ?? '') ?: '(vacío)' }}</span> →
                                <span style="white-space: pre-line">{{ $texto($c->despues[$k] ?? '') }}</span>
                            </li>
                        @endif
                    @endforeach
                </ul>
            @endif
        </div>
    @empty
        <p class="text-gray-500">Sin cambios registrados: la fuente se cargó al instalar el menú.</p>
    @endforelse
</div>
