<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CiraConsultaDocumentalResource\Pages\ListCiraConsultasDocumentales;
use App\Models\Cira\CiraConsultaDocumental;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

/**
 * TASK-0048: qué preguntó la gente sobre la Cámara y qué no se pudo responder, para saber qué contenido falta. Solo lectura;
 * mismo permiso que el panel de búsquedas. No muestra la sesión de quien pregunta.
 */
class CiraConsultaDocumentalResource extends Resource
{
    protected static ?string $model = CiraConsultaDocumental::class;

    protected static ?string $navigationIcon = 'heroicon-o-question-mark-circle';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Preguntas sobre la Cámara';

    protected static ?string $modelLabel = 'pregunta';

    protected static ?string $pluralModelLabel = 'preguntas sobre la Cámara';

    protected static ?string $slug = 'cira-preguntas';

    protected static ?int $navigationSort = 7;

    protected static bool $isGloballySearchable = false;

    public static function can(string $action, ?Model $record = null): bool
    {
        return $action === 'viewAny' && CiraSearchLogResource::canUsePanel(Auth::user()) && Schema::connection('pgsql')->hasTable('cira_consultas_documentales');
    }

    public static function table(Table $table): Table
    {
        return $table->defaultSort('id', 'desc')
            ->modifyQueryUsing(fn (Builder $query) => $query->select(['id', 'pregunta', 'afirmaciones', 'descartadas', 'falta', 'fallo', 'created_at']))
            ->columns([
                Tables\Columns\TextColumn::make('created_at')->label('Fecha')->dateTime('d/m/Y H:i', 'America/Caracas'),
                Tables\Columns\TextColumn::make('pregunta')->label('Pregunta')->wrap()->searchable()->limit(300),
                Tables\Columns\TextColumn::make('resultado')->label('Respuesta')->badge()
                    ->getStateUsing(fn (CiraConsultaDocumental $r) => match (true) { $r->fallo => 'Falló la consulta', $r->falta === [] => 'Completa', $r->afirmaciones > 0 => 'Parcial', default => 'Sin información' })
                    ->color(fn (string $state) => match ($state) { 'Completa' => 'success', 'Parcial' => 'warning', default => 'danger' }),
                Tables\Columns\TextColumn::make('falta')->label('Qué faltó')->wrap()->getStateUsing(fn (CiraConsultaDocumental $r) => implode(' · ', $r->falta) ?: '—'),
            ])
            ->filters([Tables\Filters\Filter::make('con_falta')->label('Solo lo que faltó')->default()->query(fn (Builder $query) => $query->where(fn (Builder $q) => $q->where('fallo', true)->orWhereRaw("falta <> '[]'::jsonb")))])
            ->emptyStateHeading('No hay preguntas sin responder');
    }

    public static function getPages(): array
    {
        return ['index' => ListCiraConsultasDocumentales::route('/')];
    }
}
