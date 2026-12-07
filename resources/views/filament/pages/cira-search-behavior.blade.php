<x-filament-panels::page>
    {{-- Panel de búsquedas de CIRA (2026-12-07): comportamiento de los usuarios, solo lectura. Salida escapada ({{ }}). --}}
    <div class="flex items-center gap-3">
        <label for="cira-dias" class="text-sm font-medium">Período</label>
        <select id="cira-dias" wire:model.live="dias" class="rounded-lg border-gray-300 text-sm dark:bg-white/5 dark:border-white/10">
            @foreach ($periods as $value => $label)
                <option value="{{ $value }}">{{ $label }}</option>
            @endforeach
        </select>
        <a href="{{ $listUrl }}" class="text-sm text-primary-600 hover:underline">Ver todas las búsquedas</a>
    </div>

    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-cira-behavior-summary>
        <x-filament::section>
            <p class="text-sm text-gray-500">Búsquedas</p>
            <p class="text-2xl font-semibold">{{ number_format($total, 0, ',', '.') }}</p>
        </x-filament::section>
        <x-filament::section>
            <p class="text-sm text-gray-500">Sin resultados</p>
            <p class="text-2xl font-semibold">{{ $pct($summary->sin_resultados ?? 0) }}</p>
            <p class="text-xs text-gray-500">{{ (int) ($summary->sin_resultados ?? 0) }} búsquedas · {{ (int) ($summary->pocos ?? 0) }} con 1 o 2 resultados</p>
        </x-filament::section>
        <x-filament::section>
            <p class="text-sm text-gray-500">Votos</p>
            <p class="text-2xl font-semibold">👍 {{ (int) ($votes->positivos ?? 0) }} · 👎 {{ (int) ($votes->negativos ?? 0) }}</p>
            <p class="text-xs text-gray-500">{{ (int) ($votes->busquedas_con_negativo ?? 0) }} búsquedas con algún voto negativo</p>
        </x-filament::section>
        <x-filament::section>
            <p class="text-sm text-gray-500">Tiempo de respuesta</p>
            <p class="text-2xl font-semibold">{{ $secs($summary->p50_ms ?? null) }}</p>
            <p class="text-xs text-gray-500">mediana · 9 de cada 10 en menos de {{ $secs($summary->p90_ms ?? null) }} · {{ (int) ($summary->lentas ?? 0) }} lentas · {{ (int) ($summary->con_error ?? 0) }} con error</p>
        </x-filament::section>
    </div>

    <x-filament::section>
        <x-slot name="heading">Búsquedas por día</x-slot>
        <x-slot name="description">En rojo, las que no devolvieron resultados.</x-slot>
        @if ($perDay->isEmpty())
            <p class="text-sm text-gray-500">No hubo búsquedas en este período.</p>
        @else
            <div class="grid gap-1 text-xs" data-cira-behavior-days>
                @foreach ($perDay as $d)
                    <div class="flex items-center gap-2">
                        <span class="w-20 shrink-0 text-gray-500">{{ \Illuminate\Support\Carbon::parse($d->dia)->format('d/m/Y') }}</span>
                        <div class="flex h-3 grow overflow-hidden rounded bg-gray-100 dark:bg-white/5">
                            <div class="h-3" style="background: rgb(var(--primary-500)); width: {{ round(100 * ($d->n - $d->sin_resultados) / $maxPerDay, 1) }}%"></div>
                            <div class="h-3" style="background: rgb(var(--danger-500)); width: {{ round(100 * $d->sin_resultados / $maxPerDay, 1) }}%"></div>
                        </div>
                        <span class="w-16 shrink-0 text-right">{{ $d->n }}@if ($d->sin_resultados > 0) · {{ $d->sin_resultados }}@endif</span>
                    </div>
                @endforeach
            </div>
        @endif
    </x-filament::section>

    <div class="grid gap-4 lg:grid-cols-2">
        <x-filament::section>
            <x-slot name="heading">Preguntas sin resultados</x-slot>
            <x-slot name="description">Clasificadas por prioridad. Las «posibles empresas no afiliadas» son un interés comercial para la Cámara.</x-slot>
            <x-slot name="headerEnd"><x-filament::button size="sm" color="gray" icon="heroicon-o-arrow-down-tray" wire:click="exportNoResults">CSV</x-filament::button></x-slot>
            @if ($noResults->isEmpty())
                <p class="text-sm text-gray-500">Todas las búsquedas del período devolvieron resultados.</p>
            @else
                <table class="w-full text-sm" data-cira-behavior-noresults>
                    <thead><tr class="text-left text-gray-500"><th class="py-1 pr-3">Pregunta</th><th class="py-1 pr-3">Clase</th><th class="py-1 pr-3 text-right">Veces</th><th class="py-1 text-right">Última</th></tr></thead>
                    <tbody class="divide-y divide-gray-100 dark:divide-white/10">
                        @foreach ($noResults as $q)
                            <tr><td class="py-1 pr-3">{{ $q->pregunta }}</td><td class="py-1 pr-3" title="{{ $q->accion }}">{{ $q->etiqueta }}@if ($q->categorias)<span class="text-gray-500"> · {{ implode(', ', $q->categorias) }}</span>@endif</td><td class="py-1 pr-3 text-right">{{ $q->n }}</td><td class="py-1 text-right text-gray-500">{{ \Illuminate\Support\Carbon::parse($q->ultima)->timezone('America/Caracas')->format('d/m/Y') }}</td></tr>
                        @endforeach
                    </tbody>
                </table>
            @endif
        </x-filament::section>

        <x-filament::section>
            <x-slot name="heading">Preguntas más frecuentes</x-slot>
            <x-slot name="description">Búsquedas de empresas; no incluye las aperturas de fichas.</x-slot>
            @if ($topQuestions->isEmpty())
                <p class="text-sm text-gray-500">No hubo búsquedas en este período.</p>
            @else
                <table class="w-full text-sm" data-cira-behavior-top>
                    <thead><tr class="text-left text-gray-500"><th class="py-1 pr-3">Pregunta</th><th class="py-1 pr-3 text-right">Veces</th><th class="py-1 text-right">Resultados (prom.)</th></tr></thead>
                    <tbody class="divide-y divide-gray-100 dark:divide-white/10">
                        @foreach ($topQuestions as $q)
                            <tr><td class="py-1 pr-3">{{ $q->pregunta }}</td><td class="py-1 pr-3 text-right">{{ $q->n }}</td><td class="py-1 text-right">{{ $q->promedio ?? '—' }}</td></tr>
                        @endforeach
                    </tbody>
                </table>
            @endif
        </x-filament::section>
    </div>

    <x-filament::section>
        <x-slot name="heading">Empresas con más votos negativos</x-slot>
        <x-slot name="description">Candidatas a revisar: un vínculo de categoría equivocado o un perfil incompleto.</x-slot>
        @if ($downvoted->isEmpty())
            <p class="text-sm text-gray-500">Ninguna empresa recibió votos negativos en este período.</p>
        @else
            <ul class="text-sm grid gap-1" data-cira-behavior-downvoted>
                @foreach ($downvoted as $row)
                    <li>{{ $names[$row->empresa_id] ?? 'id '.$row->empresa_id }} · 👎 {{ $row->n }}</li>
                @endforeach
            </ul>
        @endif
    </x-filament::section>
</x-filament-panels::page>
