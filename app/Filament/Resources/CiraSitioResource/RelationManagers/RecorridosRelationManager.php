<?php

namespace App\Filament\Resources\CiraSitioResource\RelationManagers;

use App\Filament\Resources\CiraSitioResource;
use App\Models\Cira\CiraSincronizacion;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/** TASK-0048: cada recorrido del sitio, con lo que cambió y lo que falló. Solo lectura. */
class RecorridosRelationManager extends RelationManager
{
    protected static string $relationship = 'sincronizaciones';

    protected static ?string $title = 'Recorridos';

    public static function canViewForRecord(Model $ownerRecord, string $pageClass): bool
    {
        return CiraSitioResource::can('view');
    }

    public function isReadOnly(): bool
    {
        return true;
    }

    public function table(Table $table): Table
    {
        $nombres = ['visitadas' => 'visitadas', 'altas' => 'nuevas', 'actualizadas' => 'actualizadas', 'sin_cambios' => 'sin cambios', 'en_revision' => 'por revisar', 'bajas' => 'retiradas', 'repetidas' => 'repetidas', 'fallos' => 'con fallo', 'mapas_con_fallo' => 'mapas del sitio con fallo', 'por_visitar' => 'más por visitar'];

        return $table->heading('Recorridos')->modelLabel('recorrido')->pluralModelLabel('recorridos')->poll('10s')
            ->columns([
                Tables\Columns\TextColumn::make('inicio_at')->label('Inicio')->dateTime('d/m/Y H:i', 'America/Caracas'),
                Tables\Columns\TextColumn::make('tipo')->label('Tipo')->formatStateUsing(fn (string $state) => ['programada' => 'Programado', 'manual' => 'Pedido', 'previa' => 'Vista previa'][$state] ?? $state),
                Tables\Columns\TextColumn::make('estado')->label('Estado')->badge()->formatStateUsing(fn (string $state) => CiraSincronizacion::ESTADOS[$state] ?? $state)
                    ->color(fn (string $state) => match ($state) { 'completa' => 'success', 'fallida', 'interrumpida' => 'danger', 'en_curso' => 'info', default => 'gray' }),
                Tables\Columns\TextColumn::make('resumen')->label('Resultado')->wrap()
                    ->getStateUsing(fn (CiraSincronizacion $r) => collect($nombres)->filter(fn ($n, $k) => ($r->conteo[$k] ?? 0) > 0)->map(fn ($n, $k) => $r->conteo[$k].' '.$n)->implode(' · ') ?: 'Sin novedades')
                    ->description(fn (CiraSincronizacion $r) => $r->error ?? $r->conteo['aviso'] ?? null),
            ])
            ->actions([
                Tables\Actions\Action::make('detalle')->label('Ver páginas')->icon('heroicon-o-eye')->visible(fn (CiraSincronizacion $record) => $record->detalle !== [])
                    ->modalHeading('Vista previa')->modalSubmitAction(false)->modalCancelActionLabel('Cerrar')
                    ->modalContent(fn (CiraSincronizacion $record) => view('filament.cira-sitio-previa', ['corrida' => $record])),
            ])
            ->emptyStateHeading('Todavía no se ha recorrido');
    }
}
