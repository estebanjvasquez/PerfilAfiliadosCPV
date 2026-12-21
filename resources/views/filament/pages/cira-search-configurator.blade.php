<x-filament-panels::page>
    <p class="text-sm text-gray-500">
        Estos cambios afectan solo a <strong>CIRA Test</strong> (perfil de prueba). CIRA de producción no los usa.
        Todo cambio queda como propuesta con vista previa y se aplica solo al aprobarlo; cualquier propuesta aplicada se puede revertir.
    </p>
    @if ($errorWorker)
        <p class="text-sm text-danger-600">No se pudo consultar el buscador: {{ $errorWorker }}</p>
    @endif

    {{-- 1. Chat --}}
    <x-filament::section>
        <x-slot name="heading">Instrucciones a la IA</x-slot>
        <x-slot name="description">Escriba qué quiere ajustar, por ejemplo: «el Lago debe incluir Zulia», «cuando digan chupón busca camión de vacío», «apaga la búsqueda por significado en experiencias».</x-slot>

        <div class="grid gap-3" data-cira-config-chat>
            @forelse ($propuestas as $p)
                <div class="rounded-lg border border-gray-200 dark:border-white/10 p-3 text-sm grid gap-2" wire:key="prop-{{ $p->id }}">
                    <div class="flex flex-wrap items-center gap-2 text-gray-500">
                        <span>n.º {{ $p->id }}</span>
                        <span>· {{ $p->origen === 'manual' ? 'Cambio manual' : 'Instrucción' }}</span>
                        <span>· {{ $fecha($p->created_at) }}</span>
                        <x-filament::badge :color="match ($p->estado) { 'aplicada' => 'success', 'borrador' => 'warning', 'revertida' => 'gray', 'descartada' => 'gray', default => 'danger' }">
                            {{ $estados[$p->estado] ?? $p->estado }}
                        </x-filament::badge>
                    </div>
                    <div><strong>{{ $p->origen === 'manual' ? 'Cambio' : 'Usted' }}:</strong> {{ $p->instruccion }}</div>
                    @if ($p->respuesta)
                        <div><strong>IA:</strong> {{ $p->respuesta }}</div>
                    @endif
                    @if ($p->preguntas)
                        <div><strong>Preguntas de la IA:</strong>
                            <ul class="list-disc ms-5">@foreach ($p->preguntas as $q)<li>{{ $q }}</li>@endforeach</ul>
                        </div>
                    @endif

                    @if ($p->cambios)
                        <div><strong>Cambios propuestos:</strong>
                            <ol class="list-decimal ms-5">
                                @foreach ($p->cambios as $c)
                                    <li>{{ $c['descripcion'] ?? '' }}@if (! empty($c['motivo']))<span class="text-gray-500"> — {{ $c['motivo'] }}</span>@endif</li>
                                @endforeach
                            </ol>
                        </div>
                    @endif
                    @if ($p->problemas)
                        <div class="text-warning-600"><strong>No se incluyeron:</strong>
                            <ul class="list-disc ms-5">@foreach ($p->problemas as $x)<li>{{ $x }}</li>@endforeach</ul>
                        </div>
                    @endif

                    @php($v = $p->vista_previa)
                    @if (is_array($v) && isset($v['error']))
                        <div class="text-danger-600">Vista previa no disponible: {{ $v['error'] }}</div>
                    @elseif (is_array($v) && ! empty($v['omitida']))
                        <div class="text-gray-500">Las reglas del agente no cambian el buscador: se ven al conversar con CIRA Test después de aprobar.</div>
                    @elseif (is_array($v) && isset($v['resultados']))
                        <div class="grid gap-2" data-cira-config-preview>
                            <strong>Vista previa (CIRA Test, antes → después):</strong>
                            @foreach ($v['resultados'] as $r)
                                @php($q = $r['consulta'] ?? [])
                                <div class="rounded border border-gray-100 dark:border-white/5 p-2">
                                    <div>
                                        «{{ $q['query'] ?? '' }}»@if (! empty($q['lugar'])) en «{{ $q['lugar'] }}»@endif:
                                        <strong>{{ $r['antes']['total'] ?? 0 }} → {{ $r['despues']['total'] ?? 0 }}</strong> empresas
                                        @if (! empty($r['despues']['lugar']['lugares']))
                                            <span class="text-gray-500">· lugar: {{ collect($r['despues']['lugar']['lugares'])->pluck('nombre')->join(', ') }}@if (! empty($r['despues']['lugar']['estados_sede'])) (sede en {{ implode(', ', $r['despues']['lugar']['estados_sede']) }})@endif</span>
                                        @endif
                                    </div>
                                    @if (! empty($r['entran']))
                                        <div class="text-success-700">Entran ({{ $r['entran_total'] }}): {{ collect($r['entran'])->take(10)->map(fn ($e) => $e['nombre'].($e['motivo'] ? ' ('.$e['motivo'].')' : ''))->join('; ') }}@if ($r['entran_total'] > 10) …@endif</div>
                                    @endif
                                    @if (! empty($r['salen']))
                                        <div class="text-danger-700">Salen ({{ $r['salen_total'] }}): {{ collect($r['salen'])->take(10)->pluck('nombre')->join('; ') }}@if ($r['salen_total'] > 10) …@endif</div>
                                    @endif
                                    @if (empty($r['entran']) && empty($r['salen']))
                                        <div class="text-gray-500">Mismas empresas{{ ($r['antes']['total'] ?? 0) ? '; puede cambiar el orden' : '' }}.</div>
                                    @endif
                                    <details class="text-gray-500">
                                        <summary>Primeras empresas después del cambio</summary>
                                        <ol class="list-decimal ms-5">
                                            @foreach (array_slice($r['despues']['empresas'] ?? [], 0, 10) as $e)
                                                <li>{{ $e['nombre'] }}@if ($e['motivo']) — {{ $e['motivo'] }}@endif</li>
                                            @endforeach
                                        </ol>
                                    </details>
                                </div>
                            @endforeach
                        </div>
                    @endif

                    <div class="flex flex-wrap items-center gap-2">
                        @if ($p->estado === 'borrador')
                            <x-filament::button size="sm" color="success" wire:click="aprobar({{ $p->id }})" :disabled="! $vistaLista($p)"
                                wire:confirm="¿Aplicar estos cambios a CIRA Test?">Aprobar</x-filament::button>
                            <x-filament::button size="sm" color="gray" wire:click="recalcular({{ $p->id }})">Recalcular vista previa</x-filament::button>
                            <x-filament::button size="sm" color="danger" wire:click="descartar({{ $p->id }})">Descartar</x-filament::button>
                        @elseif ($p->estado === 'aplicada')
                            <span class="text-gray-500">Aplicada {{ $fecha($p->decidido_at) }}</span>
                            <x-filament::button size="sm" color="gray" wire:click="revertir({{ $p->id }})"
                                wire:confirm="¿Deshacer esta propuesta en CIRA Test?">Revertir</x-filament::button>
                        @elseif ($p->estado === 'revertida')
                            <span class="text-gray-500">Revertida {{ $fecha($p->revertido_at) }}</span>
                        @endif
                    </div>
                </div>
            @empty
                <p class="text-sm text-gray-500">Todavía no hay instrucciones.</p>
            @endforelse
        </div>

        <form wire:submit="enviar" class="grid gap-2 mt-4">
            <textarea wire:model="mensaje" rows="3" maxlength="2000" placeholder="Escriba una instrucción…"
                      class="rounded-lg border-gray-300 text-sm dark:bg-gray-900" @disabled(! $iaDisponible)></textarea>
            <div class="flex flex-wrap items-center gap-2">
                <x-filament::button type="submit" :disabled="! $iaDisponible">
                    <span wire:loading.remove wire:target="enviar">Enviar</span>
                    <span wire:loading wire:target="enviar">La IA está preparando la propuesta…</span>
                </x-filament::button>
                @unless ($iaDisponible)
                    <span class="text-sm text-gray-500">La IA no está configurada: complete «Configuración del análisis con IA».</span>
                @endunless
            </div>
        </form>
    </x-filament::section>

    {{-- 2. Fuentes y pesos --}}
    <x-filament::section collapsible>
        <x-slot name="heading">Fuentes de búsqueda y pesos</x-slot>
        <x-slot name="description">Apague una fuente para que CIRA Test no la consulte. El peso decide cuánto aporta al orden (vacío = peso por omisión).</x-slot>

        <div class="grid gap-2 text-sm" data-cira-config-sources>
            @foreach ($catalogo as $clave => [$nombre, $descripcion, $omision])
                <div class="flex flex-wrap items-center gap-3 border-b border-gray-100 dark:border-white/5 pb-2" wire:key="f-{{ $clave }}">
                    <label class="flex items-center gap-2 min-w-[16rem]">
                        <input type="checkbox" wire:model="fuentes.{{ $clave }}" class="rounded border-gray-300">
                        <strong>{{ $nombre }}</strong>
                    </label>
                    <label class="flex items-center gap-1">Peso
                        <input type="number" step="0.1" min="0" max="10" wire:model="pesos.{{ $clave }}" placeholder="{{ $omision }}"
                               class="rounded-lg border-gray-300 text-sm w-24 dark:bg-gray-900">
                    </label>
                    <span class="text-gray-500 flex-1 min-w-[16rem]">{{ $descripcion }}</span>
                </div>
            @endforeach
            <label class="flex items-center gap-2 mt-2">
                <input type="checkbox" wire:model="sedeRegion" class="rounded border-gray-300">
                En las búsquedas por región, contar también las empresas con sede en sus estados (aparecen aparte, después de las que tienen trabajos documentados allí).
            </label>
            <label class="grid gap-1 mt-2">Consultas para la vista previa (una por línea; «consulta @ lugar»)
                <textarea wire:model="consultasManual" rows="3" class="rounded-lg border-gray-300 text-sm dark:bg-gray-900"></textarea>
            </label>
            <div>
                <x-filament::button wire:click="proponerManual">
                    <span wire:loading.remove wire:target="proponerManual">Proponer estos cambios</span>
                    <span wire:loading wire:target="proponerManual">Calculando la vista previa…</span>
                </x-filament::button>
            </div>
        </div>
    </x-filament::section>

    {{-- 3. Ajustes vigentes --}}
    <x-filament::section collapsible>
        <x-slot name="heading">Ajustes vigentes</x-slot>
        <x-slot name="description">Lo que hoy usa CIRA Test además del mapa y el vocabulario de siempre. Quitar uno crea una propuesta que hay que aprobar.</x-slot>
        @if ($ajustes->isEmpty())
            <p class="text-sm text-gray-500">No hay ajustes vigentes.</p>
        @else
            @foreach ($areas as $area => $titulo)
                @if ($ajustes->has($area))
                    <h3 class="text-sm font-semibold mt-2">{{ $titulo }}</h3>
                    <ul class="text-sm grid gap-1">
                        @foreach ($ajustes[$area] as $a)
                            <li class="flex flex-wrap items-center gap-2" wire:key="a-{{ $a['id'] }}">
                                <span class="text-gray-500">n.º {{ $a['id'] }}</span>
                                <span class="flex-1">{{ $a['descripcion'] }}</span>
                                <x-filament::button size="xs" color="gray" wire:click="quitarAjuste({{ $a['id'] }})">Quitar</x-filament::button>
                            </li>
                        @endforeach
                    </ul>
                @endif
            @endforeach
        @endif
    </x-filament::section>
</x-filament-panels::page>
