<x-filament-panels::page>
    {{-- Panel de búsquedas de CIRA (2026-12-07): una búsqueda, solo lectura. Salida siempre escapada ({{ }}). --}}
    @php($na = 'no disponible')
    <x-filament::section>
        <x-slot name="heading">{{ $log->user_input ?: 'Pregunta vacía' }}</x-slot>
        <x-slot name="description">{{ $log->created_at?->timezone('America/Caracas')->format('d/m/Y H:i') }} · {{ $source }} · registro #{{ $log->id }}</x-slot>
        <dl class="text-sm grid gap-1" data-cira-log-summary>
            <div><dt class="inline font-semibold">Tipo:</dt> <dd class="inline">{{ $tool }}</dd></div>
            <div><dt class="inline font-semibold">Resultados:</dt> <dd class="inline">{{ $log->result_count ?? $na }}</dd></div>
            <div><dt class="inline font-semibold">Tiempo de respuesta:</dt> <dd class="inline">{{ $log->response_ms !== null ? number_format($log->response_ms / 1000, 1, ',', '.').' s' : $na }}</dd></div>
            <div><dt class="inline font-semibold">Cómo la entendió el agente:</dt> <dd class="inline">{{ $log->interpretation ?: '—' }}</dd></div>
            <div><dt class="inline font-semibold">Consulta enviada al buscador:</dt> <dd class="inline">{{ is_array($log->agent_params) ? ($log->agent_params['query'] ?? json_encode($log->agent_params, JSON_UNESCAPED_UNICODE)) : '—' }}</dd></div>
            <div><dt class="inline font-semibold">Versión del motor:</dt> <dd class="inline text-gray-500">{{ $log->engine_version ?: $na }}</dd></div>
            @if (filled($log->error))
                <div><dt class="inline font-semibold text-danger-600">Error:</dt> <dd class="inline">{{ \Illuminate\Support\Str::limit($log->error, 500) }}</dd></div>
            @endif
        </dl>
    </x-filament::section>

    <x-filament::section>
        <x-slot name="heading">Empresas devueltas</x-slot>
        <x-slot name="description">En el orden en que CIRA las mostró, con el motivo por el que entró cada una.</x-slot>
        @if ($evidence->isEmpty())
            <p class="text-sm text-gray-500" data-cira-log-empty>La búsqueda no devolvió empresas.</p>
        @else
            <div class="overflow-x-auto">
                <table class="w-full text-sm" data-cira-log-results>
                    <thead><tr class="text-left text-gray-500"><th class="py-1 pr-3">#</th><th class="py-1 pr-3">Empresa</th><th class="py-1 pr-3">Grupo</th><th class="py-1 pr-3">Coincidencia</th><th class="py-1 pr-3">Puntaje</th><th class="py-1">Votos 👍/👎</th></tr></thead>
                    <tbody class="divide-y divide-gray-100 dark:divide-white/10">
                        @foreach ($evidence as $r)
                            @php($v = $votes->where('empresa_id', (int) $r['id']))
                            <tr>
                                <td class="py-1 pr-3">{{ $r['pos'] ?? '—' }}</td>
                                <td class="py-1 pr-3">{{ $names[(int) $r['id']] ?? ('id '.$r['id']) }}</td>
                                <td class="py-1 pr-3">{{ is_scalar($r['grupo'] ?? null) ? $r['grupo'] : '—' }}</td>
                                <td class="py-1 pr-3">{{ collect([$r['rel'] ?? null, $r['via'] ?? null])->filter(fn ($x) => is_scalar($x) && $x !== '')->implode(' · ') ?: '—' }}</td>
                                <td class="py-1 pr-3">{{ is_numeric($r['puntaje'] ?? null) ? number_format((float) $r['puntaje'], 3, ',', '.') : '—' }}</td>
                                <td class="py-1">{{ $v->isEmpty() ? '—' : '👍 '.$v->where('vote', 1)->count().' · 👎 '.$v->where('vote', -1)->count() }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
        @endif
    </x-filament::section>

    <x-filament::section>
        <x-slot name="heading">Votos</x-slot>
        <x-slot name="description">Quien vota aparece con un seudónimo.</x-slot>
        @if ($votes->isEmpty())
            <p class="text-sm text-gray-500">Nadie votó esta búsqueda.</p>
        @else
            <ul class="text-sm grid gap-1" data-cira-log-votes>
                @foreach ($votes as $vote)
                    <li>
                        {{ $vote['vote'] > 0 ? '👍' : '👎' }}
                        {{ $vote['empresa_id'] ? ($names[$vote['empresa_id']] ?? 'id '.$vote['empresa_id']) : 'la búsqueda completa' }}
                        @if ($vote['reason']) · {{ $reasons[$vote['reason']] ?? $vote['reason'] }}@endif
                        @if ($vote['missing_empresa_id']) · falta: {{ $names[$vote['missing_empresa_id']] ?? 'id '.$vote['missing_empresa_id'] }}@endif
                        @if ($vote['comment']) · «{{ $vote['comment'] }}»@endif
                        <span class="text-gray-500">· {{ $vote['voter'] }} ({{ $vote['voter_kind'] === 'staff' ? 'personal' : 'público' }})</span>
                    </li>
                @endforeach
            </ul>
        @endif
    </x-filament::section>

    @if ($insightsAvailable)
        <x-filament::section>
            <x-slot name="heading">Análisis con IA</x-slot>
            <x-slot name="description">Propuestas para revisar. Nada se aplica solo.</x-slot>
            @if (! $insight)
                <p class="text-sm text-gray-500">Esta búsqueda aún no tiene análisis con IA.</p>
            @elseif ($insight->status !== 'completed')
                <p class="text-sm">El último análisis falló: {{ $insightErrors[$insight->error_code] ?? $insight->error_code }}</p>
            @else
                <div class="text-sm grid gap-2" data-cira-insight>
                    <p><strong>Causa probable:</strong> {{ $causes[$insight->cause] ?? $insight->cause }}@if ($insight->confidence) · confianza {{ $insight->confidence }}@endif</p>
                    <p>{{ $insight->summary }}</p>
                    @if (! empty($insight->proposals))
                        <ul class="grid gap-1">
                            @foreach ($insight->proposals as $proposal)
                                <li>
                                    <strong>{{ $proposalKinds[$proposal['tipo']] ?? $proposal['tipo'] }}</strong>
                                    @if ($proposal['empresa_id']) · {{ $insightNames[$proposal['empresa_id']] ?? 'id '.$proposal['empresa_id'] }}@endif
                                    @if ($proposal['termino']) · «{{ $proposal['termino'] }}»@endif
                                    @if ($proposal['categoria']) → {{ $proposal['categoria'] }}@endif
                                    <span class="text-gray-500">· {{ $proposal['evidencia'] }}</span>
                                </li>
                            @endforeach
                        </ul>
                    @endif
                    @foreach ($insight->validation_issues ?? [] as $issue)
                        <p class="text-xs text-gray-500">{{ $issue }}</p>
                    @endforeach
                    <p class="text-xs text-gray-500">{{ $insight->created_at?->timezone('America/Caracas')->format('d/m/Y H:i') }} · {{ $insight->model }}@if ($insight->cost_usd !== null) · {{ number_format($insight->cost_usd, 4) }} USD @endif</p>
                </div>
            @endif
        </x-filament::section>
    @endif
</x-filament-panels::page>
