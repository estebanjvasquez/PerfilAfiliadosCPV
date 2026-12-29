<?php

namespace App\Filament\Resources\CiraSitioResource\RelationManagers;

use App\Filament\Resources\CiraSitioResource;
use App\Models\Cira\CiraDocumento;
use App\Models\Cira\CiraDocumentoVersion;
use Filament\Forms;
use Filament\Resources\RelationManagers\RelationManager;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/** TASK-0048: las páginas de un sitio: qué se publicó, qué espera a una persona y qué no se pudo leer, con su motivo. */
class DocumentosRelationManager extends RelationManager
{
    protected static string $relationship = 'documentos';

    protected static ?string $title = 'Páginas';

    public static function canViewForRecord(Model $ownerRecord, string $pageClass): bool
    {
        return CiraSitioResource::can('view');
    }

    public function table(Table $table): Table
    {
        return $table->heading('Páginas')->modelLabel('página')->pluralModelLabel('páginas')
            ->modifyQueryUsing(fn (Builder $query) => $query->with('sitio'))
            ->defaultSort(fn (Builder $query) => $query->orderByRaw('(version_pendiente_id is not null) desc')->orderBy('id'))
            ->columns([
                Tables\Columns\TextColumn::make('titulo')->label('Página')->wrap()->searchable(['titulo', 'url_canonica'])->default('Sin título')
                    ->description(fn (CiraDocumento $r) => $r->url_canonica)->url(fn (CiraDocumento $r) => $r->url_canonica, true),
                Tables\Columns\TextColumn::make('estado')->label('Estado')->badge()
                    ->getStateUsing(fn (CiraDocumento $r) => $r->desactualizado() ? 'Sin comprobar a tiempo' : (CiraDocumento::ESTADOS[$r->estado] ?? $r->estado))
                    ->color(fn (string $state) => match ($state) { 'Publicado' => 'success', 'Espera revisión' => 'warning', 'Bloqueado', 'Sin comprobar a tiempo' => 'danger', default => 'gray' })
                    ->description(fn (CiraDocumento $r) => $r->motivo),
                Tables\Columns\TextColumn::make('comprobado_at')->label('Comprobada')->dateTime('d/m/Y H:i', 'America/Caracas')->placeholder('—'),
            ])
            ->filters([
                Tables\Filters\SelectFilter::make('estado')->label('Estado')->options(CiraDocumento::ESTADOS),
                Tables\Filters\Filter::make('por_revisar')->label('Por revisar')->query(fn (Builder $query) => $query->whereNotNull('version_pendiente_id')),
            ])
            ->actions([
                Tables\Actions\Action::make('ver')->label('Ver texto')->icon('heroicon-o-document-text')
                    ->visible(fn (CiraDocumento $record) => $record->version_vigente_id !== null || $record->version_pendiente_id !== null)
                    ->modalHeading(fn (CiraDocumento $record) => $record->titulo)->modalSubmitAction(false)->modalCancelActionLabel('Cerrar')
                    ->modalContent(fn (CiraDocumento $record) => view('filament.cira-documento', ['d' => $record->load(['vigente.fragmentos', 'pendiente.fragmentos'])])),
                Tables\Actions\Action::make('aprobar')->label('Publicar el cambio')->icon('heroicon-o-check-circle')->color('success')
                    ->visible(fn (CiraDocumento $record) => $record->version_pendiente_id !== null)
                    ->requiresConfirmation()->modalDescription('Léalo antes en «Ver texto». CIRA lo citará desde la siguiente pregunta si el sitio está autorizado.')
                    ->action(fn (CiraDocumento $record) => CiraSitioResource::hacer(fn () => $record->aprobarPendiente(), 'Publicado')),
                Tables\Actions\ActionGroup::make([
                    Tables\Actions\Action::make('rechazar')->label('Rechazar el cambio')->icon('heroicon-o-x-circle')->color('danger')
                        ->visible(fn (CiraDocumento $record) => $record->version_pendiente_id !== null)->requiresConfirmation()
                        ->action(fn (CiraDocumento $record) => CiraSitioResource::hacer(fn () => $record->rechazarPendiente(), 'Rechazado')),
                    Tables\Actions\Action::make('revertir')->label('Volver a una versión anterior')->icon('heroicon-o-arrow-uturn-left')
                        ->visible(fn (CiraDocumento $record) => $record->estado === 'publicado' && $record->versiones()->where('estado', 'reemplazada')->exists())
                        ->form(fn (CiraDocumento $record) => [Forms\Components\Select::make('version')->label('Versión')->required()->native(false)
                            ->options($record->versiones()->where('estado', 'reemplazada')->get()->mapWithKeys(fn (CiraDocumentoVersion $v) => [$v->id => "Versión {$v->n} · {$v->created_at->timezone('America/Caracas')->format('d/m/Y H:i')} · {$v->titulo}"])->all())])
                        ->action(fn (CiraDocumento $record, array $data) => CiraSitioResource::hacer(fn () => $record->revertirA(CiraDocumentoVersion::query()->findOrFail($data['version'])), 'CIRA vuelve a usar la versión anterior')),
                    Tables\Actions\Action::make('bloquear')->label('Bloquear')->icon('heroicon-o-no-symbol')->color('danger')
                        ->visible(fn (CiraDocumento $record) => $record->estado !== 'bloqueado')
                        ->modalDescription('CIRA deja de citarla desde la siguiente pregunta y ningún recorrido la vuelve a publicar.')
                        ->form([Forms\Components\TextInput::make('motivo')->label('Motivo')->required()->maxLength(200)])
                        ->action(fn (CiraDocumento $record, array $data) => CiraSitioResource::hacer(fn () => $record->bloquear($data['motivo']), 'Página bloqueada')),
                    Tables\Actions\Action::make('desbloquear')->label('Desbloquear')->icon('heroicon-o-lock-open')
                        ->visible(fn (CiraDocumento $record) => $record->estado === 'bloqueado')->requiresConfirmation()
                        ->modalDescription('Se vuelve a leer en el próximo recorrido. El texto que se bloqueó tendrá que aprobarse otra vez.')
                        ->action(fn (CiraDocumento $record) => CiraSitioResource::hacer(fn () => $record->desbloquear(), 'Página desbloqueada')),
                ]),
            ])
            ->emptyStateHeading('Todavía no hay páginas')->emptyStateDescription('Aparecen después del primer recorrido.');
    }
}
