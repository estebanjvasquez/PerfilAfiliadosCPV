<x-filament-panels::page>
    <x-filament::section>
        <x-slot name="heading">Propuestas para revisar</x-slot>
        <x-slot name="description">Aprobar o rechazar no cambia el catálogo ni los perfiles: las aprobadas forman la lista de trabajo.</x-slot>
        <x-slot name="headerEnd">
            <x-filament::button size="sm" color="gray" icon="heroicon-o-arrow-down-tray" wire:click="exportApproved">CSV de aprobadas</x-filament::button>
        </x-slot>

        <div class="flex flex-wrap gap-3 mb-4 text-sm">
            <label>Estado
                <select wire:model.live="estado" class="rounded-lg border-gray-300 text-sm dark:bg-gray-900">
                    @foreach ($states as $value => $label)<option value="{{ $value }}">{{ $label }}</option>@endforeach
                </select>
            </label>
            <label>Tipo
                <select wire:model.live="tipo" class="rounded-lg border-gray-300 text-sm dark:bg-gray-900">
                    <option value="">Todos</option>
                    @foreach ($kinds as $value => $label)<option value="{{ $value }}">{{ $label }}</option>@endforeach
                </select>
            </label>
        </div>

        @if ($rows->isEmpty())
            <p class="text-sm text-gray-500">No hay propuestas en este estado.</p>
        @else
            <div class="grid gap-3" data-cira-proposals>
                @foreach ($rows as $row)
                    <div class="rounded-lg border border-gray-200 dark:border-white/10 p-3 text-sm grid gap-1" wire:key="p-{{ $row->key }}">
                        <div>
                            <strong>{{ $row->tipo_label }}</strong>
                            @if ($row->termino) · «{{ $row->termino }}»@endif
                            @if ($row->categoria) → {{ $row->categoria }}@endif
                            @if ($row->empresa_id) · {{ $names[$row->empresa_id] ?? 'id '.$row->empresa_id }}@endif
                        </div>
                        <div class="text-gray-500">
                            Pregunta: <a class="underline" href="{{ $logUrl($row->log_id) }}">{{ $row->pregunta }}</a>
                            · {{ $row->causa }}@if ($row->confianza) · confianza {{ $row->confianza }}@endif
                        </div>
                        @if ($row->evidencia)<div class="text-gray-500">{{ $row->evidencia }}</div>@endif
                        @if ($estado === 'pendientes')
                            <div class="flex flex-wrap items-center gap-2 mt-1">
                                <input type="text" maxlength="1000" placeholder="Nota (opcional)" wire:model="notas.{{ $row->key }}"
                                       class="rounded-lg border-gray-300 text-sm flex-1 min-w-[12rem] dark:bg-gray-900">
                                <x-filament::button size="sm" color="success" wire:click="approve({{ $row->insight_id }}, {{ $row->index }})">Aprobar</x-filament::button>
                                <x-filament::button size="sm" color="danger" wire:click="reject({{ $row->insight_id }}, {{ $row->index }})">Rechazar</x-filament::button>
                            </div>
                        @else
                            <div class="flex flex-wrap items-center gap-2 mt-1 text-gray-500">
                                @if ($row->nota)<span>Nota: {{ $row->nota }}</span>@endif
                                <span>{{ $row->decidida?->timezone('America/Caracas')->format('d/m/Y H:i') }}</span>
                                <x-filament::button size="xs" color="gray" wire:click="undo({{ $row->insight_id }}, {{ $row->index }})">Volver a pendiente</x-filament::button>
                            </div>
                        @endif
                    </div>
                @endforeach
            </div>
        @endif
    </x-filament::section>
</x-filament-panels::page>
