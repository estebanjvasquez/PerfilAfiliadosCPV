<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CiraFuenteResource\Pages;
use App\Models\Cira\CiraFuente;
use App\Models\User;
use App\Services\CiraConfig\ConfiguradorService;
use Filament\Forms;
use Filament\Forms\Form;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Tables;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Support\Facades\Auth;

/**
 * TASK-0046 (2026-12-28): menú CIRA → «Fuentes de conocimiento». El administrador agrega, corrige, aprueba, apaga o quita
 * lo que CIRA puede decir fuera del directorio (inversión, leyes, sanciones, afiliación). Usa el mismo permiso que el
 * configurador del buscador (`configure_cira_search`).
 */
class CiraFuenteResource extends Resource
{
    protected static ?string $model = CiraFuente::class;

    protected static ?string $navigationIcon = 'heroicon-o-book-open';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Fuentes de conocimiento';

    protected static ?string $modelLabel = 'fuente de conocimiento';

    protected static ?string $pluralModelLabel = 'fuentes de conocimiento';

    protected static ?string $slug = 'cira-fuentes';

    protected static ?int $navigationSort = 5;

    protected static ?string $recordTitleAttribute = 'titulo';

    protected static bool $isGloballySearchable = false;

    /** Un solo permiso para todo; borrar definitivamente no se ofrece a nadie. */
    public static function can(string $action, ?Model $record = null): bool
    {
        $user = Auth::user();

        return in_array($action, ['viewAny', 'view', 'create', 'update', 'delete', 'restore'], true)
            && $user instanceof User && ConfiguradorService::puedeUsar($user) && CiraFuente::tableExists();
    }

    public static function form(Form $form): Form
    {
        return $form->schema([
            Forms\Components\Section::make('Qué es y para quién')
                ->columns(2)
                ->schema([
                    Forms\Components\TextInput::make('titulo')->label('Título')->required()->maxLength(160)->columnSpanFull()
                        ->placeholder('Por ejemplo: Reglamento de la Ley Orgánica de Hidrocarburos'),
                    Forms\Components\Select::make('ambito')->label('Para quién')->options(CiraFuente::AMBITOS)->required()->native(false),
                    Forms\Components\TextInput::make('responsable')->label('Responsable de mantenerla al día')->maxLength(120)
                        ->helperText('Nombre o cargo. Hace falta para aprobarla.'),
                    Forms\Components\DatePicker::make('consultada')->label('Fecha de consulta')->required()->maxDate(fn () => now('America/Caracas')->endOfDay())
                        ->helperText('Cuándo se comprobó por última vez. CIRA la muestra al usuario.'),
                    Forms\Components\DatePicker::make('vence')->label('Vence el')->afterOrEqual('consultada')
                        ->helperText('Pasada esta fecha, CIRA deja de usarla hasta que alguien la revise.'),
                ]),
            Forms\Components\Section::make('Qué puede decir CIRA')
                ->description('CIRA solo usa lo que escriba aquí. No abre los enlaces ni completa con otra información.')
                ->schema([
                    Forms\Components\Textarea::make('resumen')->label('Resumen para la primera respuesta')->rows(3)->maxLength(400)
                        ->helperText('Opcional. Solo en fuentes para inversionistas: aparece cuando alguien dice que quiere invertir. Una o dos frases.'),
                    Forms\Components\Repeater::make('puntos')->label('Puntos')->required()->minItems(1)->maxItems(12)->defaultItems(1)
                        ->addActionLabel('Agregar punto')->reorderable()->collapsible()->itemLabel(fn (array $state): ?string => $state['tema'] ?? null)
                        ->schema([
                            Forms\Components\TextInput::make('tema')->label('Tema')->required()->maxLength(80)->placeholder('Por ejemplo: Impuesto sobre la renta'),
                            Forms\Components\Textarea::make('texto')->label('Qué dice la fuente')->required()->rows(4)->maxLength(1200)
                                ->helperText('Escriba las cifras y fechas tal como están en la fuente: CIRA descarta cualquier cifra que no aparezca aquí.'),
                        ]),
                ]),
            Forms\Components\Section::make('Enlaces que verá el usuario')
                ->schema([
                    Forms\Components\Repeater::make('enlaces')->hiddenLabel()->required()->minItems(1)->maxItems(6)->defaultItems(1)->columns(3)
                        ->addActionLabel('Agregar enlace')
                        ->schema([
                            Forms\Components\TextInput::make('url')->label('Dirección web')->required()->url()->startsWith(['https://', 'http://'])->maxLength(500),
                            Forms\Components\TextInput::make('corto')->label('Nombre corto')->required()->maxLength(60),
                            Forms\Components\TextInput::make('nombre')->label('Nombre completo')->maxLength(200),
                        ]),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('id')
            ->columns([
                Tables\Columns\TextColumn::make('titulo')->label('Fuente')->wrap()->searchable()->extraAttributes(['style' => 'min-width: 16rem'])
                    ->description(fn (CiraFuente $r) => count($r->puntos ?? []).' puntos · '.count($r->enlaces ?? []).' enlaces'),
                Tables\Columns\TextColumn::make('ambito')->label('Para quién')->wrap()->formatStateUsing(fn (string $state) => trim(explode('(', CiraFuente::AMBITOS[$state] ?? $state)[0])),
                Tables\Columns\TextColumn::make('estado')->label('Estado')->badge()
                    ->getStateUsing(fn (CiraFuente $r) => $r->trashed() ? 'Quitada' : ($r->vencida() ? 'Vencida' : (CiraFuente::ESTADOS[$r->estado] ?? $r->estado)))
                    ->color(fn (string $state) => match ($state) { 'Aprobada' => 'success', 'Borrador' => 'warning', 'Vencida' => 'danger', default => 'gray' }),
                Tables\Columns\IconColumn::make('en_uso')->label('CIRA la usa')->boolean()->getStateUsing(fn (CiraFuente $r) => $r->enUso()),
                Tables\Columns\TextColumn::make('vence')->label('Vence')->date('d/m/Y')->placeholder('Sin fecha'),
                Tables\Columns\TextColumn::make('responsable')->label('Responsable')->placeholder('Sin asignar')->toggleable(),
            ])
            ->filters([Tables\Filters\TrashedFilter::make()->label('Quitadas')->placeholder('Sin las quitadas')->trueLabel('Todas')->falseLabel('Solo las quitadas')])
            ->actions([
                Tables\Actions\Action::make('aprobar')->label('Aprobar')->icon('heroicon-o-check-circle')->color('success')
                    ->visible(fn (CiraFuente $record) => ! $record->trashed() && $record->estado === CiraFuente::BORRADOR && static::can('update'))
                    ->requiresConfirmation()
                    ->modalDescription('CIRA empezará a usar este contenido en sus respuestas en uno o dos minutos. Apruébelo solo si alguien lo comprobó con la fuente original.')
                    ->action(function (CiraFuente $record): void {
                        abort_unless(static::can('update'), 403);
                        try {
                            $record->aprobar();
                            Notification::make()->success()->title('Fuente aprobada')->send();
                        } catch (\DomainException $e) {
                            Notification::make()->danger()->title($e->getMessage())->send();
                        }
                    }),
                Tables\Actions\Action::make('interruptor')
                    ->label(fn (CiraFuente $record) => $record->activa ? 'Apagar' : 'Encender')
                    ->icon(fn (CiraFuente $record) => $record->activa ? 'heroicon-o-pause' : 'heroicon-o-play')->color('gray')
                    ->visible(fn (CiraFuente $record) => ! $record->trashed() && static::can('update'))
                    ->action(function (CiraFuente $record): void {
                        abort_unless(static::can('update'), 403);
                        $record->update(['activa' => ! $record->activa]);
                        Notification::make()->success()->title($record->activa ? 'Fuente encendida' : 'Fuente apagada: CIRA deja de usarla en uno o dos minutos')->send();
                    }),
                Tables\Actions\Action::make('historial')->label('Historial')->icon('heroicon-o-clock')->color('gray')
                    ->modalSubmitAction(false)->modalCancelActionLabel('Cerrar')
                    ->modalContent(fn (CiraFuente $record) => view('filament.cira-fuente-historial', ['cambios' => $record->historial()->with('usuario:id,name')->limit(50)->get()])),
                Tables\Actions\EditAction::make(),
                Tables\Actions\DeleteAction::make()->label('Quitar')->modalHeading('Quitar la fuente')
                    ->modalDescription('CIRA deja de usarla en uno o dos minutos. Podrá restaurarla con el filtro «Quitadas».')->successNotificationTitle('Fuente quitada'),
                Tables\Actions\RestoreAction::make()->label('Restaurar')->successNotificationTitle('Fuente restaurada'),
            ])
            ->emptyStateHeading('No hay fuentes')
            ->emptyStateDescription('Sin fuentes aprobadas, CIRA no da datos legales, fiscales ni de sanciones: remite a la Cámara.');
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->withoutGlobalScopes([SoftDeletingScope::class]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListCiraFuentes::route('/'),
            'create' => Pages\CreateCiraFuente::route('/crear'),
            'edit' => Pages\EditCiraFuente::route('/{record}/editar'),
        ];
    }
}
