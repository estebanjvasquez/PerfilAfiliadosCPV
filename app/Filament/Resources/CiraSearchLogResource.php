<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CiraSearchLogResource\Pages;
use App\Models\Cira\CiraSearchLog;
use App\Models\User;
use App\Services\CiraEvaluation\CiraEvaluationService;
use Filament\Forms;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;

/**
 * Panel del administrador del perfil, fase 1 (2026-12-07): qué preguntan los usuarios en CIRA, qué devolvió el buscador,
 * cuánto tardó y cómo lo votaron. Solo lectura (CiraSearchLogPanelPolicy): el registro lo escribe el flujo de CIRA y el
 * modelo rechaza cualquier escritura. No muestra la sesión ni el visitante de quien pregunta.
 */
class CiraSearchLogResource extends Resource
{
    protected static ?string $model = CiraSearchLog::class;

    protected static ?string $navigationIcon = 'heroicon-o-magnifying-glass';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Búsquedas de usuarios';

    protected static ?string $modelLabel = 'búsqueda';

    protected static ?string $pluralModelLabel = 'Búsquedas de usuarios';

    protected static ?string $breadcrumb = 'Búsquedas de usuarios';

    protected static ?string $slug = 'cira-busquedas';

    protected static ?int $navigationSort = 1;

    /** Fuentes que escribe el flujo (CHECK de la tabla). */
    public const SOURCES = [
        'n8n_chat' => 'Chat CIRA',
        'evaluation' => 'Evaluación',
        'debug' => 'Depuración',
        'other' => 'Otra',
    ];

    /** Una búsqueda que tarda más que esto se marca como lenta (ms). */
    public const SLOW_MS = 15000;

    /** Permiso del rol «administrador_perfil» (migración 2026_12_07_120000). */
    public const PERMISSION = 'view_cira_search_panel';

    /** Acceso al panel de búsquedas: el rol privilegiado o quien tenga el permiso del panel, leído en cada petición. */
    public static function canUsePanel(?User $user): bool
    {
        if (! $user instanceof User) {
            return false;
        }

        return CiraEvaluationService::isPanelUser($user) || $user->checkPermissionTo(self::PERMISSION);
    }

    public static function canCreate(): bool
    {
        return false;
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->withCount([
            'feedback as votos_positivos' => fn (Builder $q) => $q->where('vote', '>', 0),
            'feedback as votos_negativos' => fn (Builder $q) => $q->where('vote', '<', 0),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('created_at', 'desc')
            ->columns([
                Tables\Columns\TextColumn::make('created_at')->label('Fecha')->dateTime('d/m/Y H:i')->sortable(),
                Tables\Columns\TextColumn::make('user_input')->label('Pregunta')->limit(80)->wrap()->searchable()
                    ->tooltip(fn (CiraSearchLog $record) => $record->user_input),
                Tables\Columns\TextColumn::make('agent_tool')->label('Tipo')
                    ->formatStateUsing(fn ($state) => self::toolLabel($state))->placeholder('—'),
                Tables\Columns\TextColumn::make('result_count')->label('Resultados')->numeric()->sortable()
                    ->badge()->color(fn ($state) => match (true) {
                        (int) $state === 0 => 'danger',
                        (int) $state <= 2 => 'warning',
                        default => 'gray',
                    }),
                Tables\Columns\TextColumn::make('response_ms')->label('Tiempo')->sortable()
                    ->formatStateUsing(fn ($state) => $state === null ? '—' : number_format($state / 1000, 1, ',', '.').' s')
                    ->color(fn ($state) => $state !== null && $state > self::SLOW_MS ? 'warning' : null),
                Tables\Columns\TextColumn::make('votos_positivos')->label('👍')->numeric()->sortable(),
                Tables\Columns\TextColumn::make('votos_negativos')->label('👎')->numeric()->sortable()
                    ->color(fn ($state) => $state > 0 ? 'danger' : null),
                Tables\Columns\TextColumn::make('error')->label('Error')
                    ->formatStateUsing(fn () => 'Sí')->badge()->color('danger')->placeholder(''),
                Tables\Columns\TextColumn::make('source')->label('Origen')
                    ->formatStateUsing(fn ($state) => self::SOURCES[$state] ?? $state)
                    ->toggleable(isToggledHiddenByDefault: true),
            ])
            ->filters([
                Tables\Filters\Filter::make('fecha')
                    ->form([
                        Forms\Components\DatePicker::make('desde')->label('Desde'),
                        Forms\Components\DatePicker::make('hasta')->label('Hasta'),
                    ])
                    ->query(fn (Builder $query, array $data) => $query
                        ->when($data['desde'] ?? null, fn (Builder $q, $d) => $q->whereDate('created_at', '>=', $d))
                        ->when($data['hasta'] ?? null, fn (Builder $q, $d) => $q->whereDate('created_at', '<=', $d))),
                Tables\Filters\Filter::make('sin_resultados')->label('Sin resultados')->toggle()
                    ->query(fn (Builder $query) => $query->where('result_count', 0)),
                Tables\Filters\Filter::make('pocos_resultados')->label('Con 1 o 2 resultados')->toggle()
                    ->query(fn (Builder $query) => $query->whereBetween('result_count', [1, 2])),
                Tables\Filters\Filter::make('voto_negativo')->label('Con voto negativo')->toggle()
                    ->query(fn (Builder $query) => $query->whereHas('feedback', fn (Builder $f) => $f->where('vote', '<', 0))),
                Tables\Filters\Filter::make('con_error')->label('Con error')->toggle()
                    ->query(fn (Builder $query) => $query->whereNotNull('error')),
                Tables\Filters\Filter::make('lentas')->label('Lentas (más de 15 s)')->toggle()
                    ->query(fn (Builder $query) => $query->where('response_ms', '>', self::SLOW_MS)),
                Tables\Filters\Filter::make('con_analisis_ia')->label('Con análisis de IA')->toggle()
                    ->visible(fn () => \App\Models\Cira\CiraSearchInsight::tableExists())
                    ->query(fn (Builder $query) => $query->whereExists(fn ($sub) => $sub->selectRaw('1')->from('cira_search_insights as i')
                        ->whereColumn('i.search_log_id', 'cira_search_log.id')->where('i.status', 'completed'))),
                Tables\Filters\SelectFilter::make('source')->label('Origen')->options(self::SOURCES),
            ])
            ->actions([
                Tables\Actions\ViewAction::make(),
            ])
            ->bulkActions([]);
    }

    public static function toolLabel(?string $tool): string
    {
        return match ($tool) {
            'search_empresas' => 'Búsqueda de empresas',
            'get_empresa' => 'Ficha de empresa',
            null, '' => '—',
            default => $tool,
        };
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListCiraSearchLogs::route('/'),
            'view' => Pages\ViewCiraSearchLog::route('/{record}'),
        ];
    }
}
