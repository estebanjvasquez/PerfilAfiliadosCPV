<?php

namespace App\Filament\Resources;

use App\Filament\Resources\CiraSitioResource\Pages;
use App\Filament\Resources\CiraSitioResource\RelationManagers\DocumentosRelationManager;
use App\Filament\Resources\CiraSitioResource\RelationManagers\RecorridosRelationManager;
use App\Jobs\SincronizarSitioCira;
use App\Models\Cira\CiraSitio;
use App\Models\User;
use App\Services\CiraConfig\ConfiguradorService;
use App\Services\CiraWeb\Direccion;
use Closure;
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
use Illuminate\Validation\ValidationException;

/**
 * TASK-0048: menú CIRA → «Sitios web». Registra un sitio de la Cámara, su alcance y sus límites; muestra qué se leyó, qué
 * espera revisión y qué falló. Mismo permiso que las fuentes de conocimiento. Cada acción vuelve a comprobar el permiso.
 */
class CiraSitioResource extends Resource
{
    protected static ?string $model = CiraSitio::class;

    protected static ?string $navigationIcon = 'heroicon-o-globe-alt';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Sitios web';

    protected static ?string $modelLabel = 'sitio web';

    protected static ?string $pluralModelLabel = 'sitios web';

    protected static ?string $slug = 'cira-sitios';

    protected static ?int $navigationSort = 6;

    protected static ?string $recordTitleAttribute = 'nombre';

    protected static bool $isGloballySearchable = false;

    public static function can(string $action, ?Model $record = null): bool
    {
        $user = Auth::user();

        return in_array($action, ['viewAny', 'view', 'create', 'update', 'delete', 'restore'], true)
            && $user instanceof User && ConfiguradorService::puedeUsar($user) && CiraSitio::tableExists();
    }

    /** Ejecuta una acción del panel con su permiso y muestra el motivo si no se puede. */
    public static function hacer(Closure $accion, string $listo): void
    {
        abort_unless(static::can('update'), 403);
        try {
            $accion();
            Notification::make()->success()->title($listo)->send();
        } catch (\DomainException $e) {
            Notification::make()->danger()->title($e->getMessage())->send();
        }
    }

    /** La dirección de inicio tiene que estar en los dominios anotados; se dice en el formulario y no como un error. */
    public static function exigirDominio(array $datos): void
    {
        $dominios = array_filter((array) ($datos['dominios'] ?? []));
        if ($dominios !== [] && ! Direccion::enDominio((string) $datos['url_base'], array_map(fn ($d) => mb_strtolower(trim((string) $d)), array_values($dominios)))) {
            throw ValidationException::withMessages(['data.dominios' => 'Agregue también el dominio de la dirección de inicio.']);
        }
    }

    public static function form(Form $form): Form
    {
        $ruta = fn (): Closure => function (string $attribute, $value, Closure $fail): void {
            foreach ((array) $value as $v) {
                if (! preg_match('#^/[^\s?\#]{0,300}$#', (string) $v)) {
                    $fail('Cada ruta empieza por / y no lleva espacios, ? ni #. Ejemplo: /noticias/');
                }
            }
        };

        return $form->schema([
            Forms\Components\Section::make('Qué sitio y qué parte')
                ->description('CIRA solo lee lo que quede dentro de este alcance. Si lo cambia después de aprobarlo, hay que aprobarlo otra vez.')
                ->columns(2)
                ->schema([
                    Forms\Components\TextInput::make('nombre')->label('Nombre')->required()->maxLength(120),
                    Forms\Components\TextInput::make('responsable')->label('Responsable del contenido')->maxLength(120)->helperText('Nombre o cargo. Hace falta para aprobarlo.'),
                    Forms\Components\TextInput::make('url_base')->label('Dirección de inicio')->required()->maxLength(500)->columnSpanFull()->placeholder('https://ejemplo.org/')
                        ->rule(fn (): Closure => function (string $attribute, $value, Closure $fail): void {
                            Direccion::canonica((string) $value) ?? $fail('Escriba una dirección pública que empiece por https:// y sin parámetros.');
                        }),
                    Forms\Components\TagsInput::make('dominios')->label('Dominios permitidos')->placeholder('ejemplo.org')->helperText('Vacío: solo el de la dirección de inicio. Con «www» y sin «www» son distintos.')
                        ->rule(fn (): Closure => function (string $attribute, $value, Closure $fail): void {
                            foreach ((array) $value as $d) {
                                Direccion::canonica("https://{$d}/") ?? $fail("«{$d}» no es un dominio público.");
                            }
                        }),
                    Forms\Components\TagsInput::make('rutas_permitidas')->label('Rutas permitidas')->placeholder('/')->default(['/'])->rule($ruta)->helperText('«/» es todo el sitio.'),
                    Forms\Components\TagsInput::make('exclusiones')->label('Rutas excluidas')->placeholder('/privado/')->rule($ruta)->columnSpanFull()->helperText('Se puede usar * como comodín.'),
                ]),
            Forms\Components\Section::make('Cada cuánto y con qué límites')
                ->columns(3)
                ->schema([
                    Forms\Components\TextInput::make('frecuencia_horas')->label('Revisar cada (horas)')->numeric()->integer()->minValue(1)->maxValue(720)->default(24)->required(),
                    Forms\Components\TextInput::make('vigencia_dias')->label('Usar sin comprobar hasta (días)')->numeric()->integer()->minValue(1)->maxValue(365)->default(30)->required()->helperText('Si una página pasa este plazo sin poder comprobarse, CIRA deja de usarla.'),
                    Forms\Components\Select::make('politica_actualizacion')->label('Cuando algo cambia')->options(CiraSitio::POLITICAS)->default('automatica')->required()->native(false)->helperText('Leyes, impuestos y sanciones siempre esperan revisión.'),
                    Forms\Components\TextInput::make('max_paginas')->label('Páginas por turno')->numeric()->integer()->minValue(1)->maxValue(500)->default(60)->required(),
                    Forms\Components\TextInput::make('max_segundos')->label('Segundos por turno')->numeric()->integer()->minValue(10)->maxValue(900)->default(240)->required(),
                    Forms\Components\TextInput::make('pausa_ms')->label('Pausa entre páginas (milisegundos)')->numeric()->integer()->minValue(500)->maxValue(60000)->default(1000)->required(),
                ]),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->defaultSort('id')
            ->modifyQueryUsing(fn (Builder $query) => $query->withCount([
                'documentos as publicadas' => fn ($q) => $q->where('estado', 'publicado'),
                'documentos as por_revisar' => fn ($q) => $q->whereNotNull('version_pendiente_id'),
            ]))
            ->columns([
                Tables\Columns\TextColumn::make('nombre')->label('Sitio')->wrap()->searchable()->description(fn (CiraSitio $r) => $r->url_base),
                Tables\Columns\TextColumn::make('situacion')->label('Situación')->badge()
                    ->getStateUsing(fn (CiraSitio $r) => match (true) { $r->trashed() => 'Quitado', ! $r->activo => 'En pausa', $r->aprobado_at === null => 'Sin aprobar', default => 'Aprobado' })
                    ->color(fn (string $state) => match ($state) { 'Aprobado' => 'success', 'Sin aprobar' => 'warning', default => 'gray' }),
                Tables\Columns\IconColumn::make('en_uso')->label('CIRA lo usa')->boolean()->getStateUsing(fn (CiraSitio $r) => $r->enUso()),
                Tables\Columns\TextColumn::make('publicadas')->label('Páginas')->description(fn (CiraSitio $r) => $r->por_revisar ? "{$r->por_revisar} por revisar" : null),
                Tables\Columns\TextColumn::make('publicado_at')->label('Última actualización')->dateTime('d/m/Y H:i', 'America/Caracas')->placeholder('Nunca')->wrap()->description(fn (CiraSitio $r) => $r->aviso),
            ])
            ->filters([Tables\Filters\TrashedFilter::make()->label('Quitados')->placeholder('Sin los quitados')->trueLabel('Todos')->falseLabel('Solo los quitados')])
            ->actions([
                Tables\Actions\ActionGroup::make([
                    Tables\Actions\Action::make('previa')->label('Ver qué encontraría')->icon('heroicon-o-eye')
                        ->visible(fn (CiraSitio $record) => ! $record->trashed() && $record->activo)
                        ->requiresConfirmation()->modalDescription('Visita hasta 10 páginas del sitio y muestra el resultado en «Recorridos». No publica nada.')
                        ->action(fn (CiraSitio $record) => static::hacer(fn () => SincronizarSitioCira::dispatchAfterResponse($record->id, 'previa'), 'En un minuto verá el resultado en «Recorridos»')),
                    Tables\Actions\Action::make('aprobar')->label('Aprobar origen y alcance')->icon('heroicon-o-check-circle')->color('success')
                        ->visible(fn (CiraSitio $record) => ! $record->trashed() && $record->aprobado_at === null)
                        ->requiresConfirmation()->modalDescription('Desde ahora se leerán y actualizarán solas las páginas de este alcance. CIRA no las usa todavía: eso se autoriza aparte.')
                        ->action(fn (CiraSitio $record) => static::hacer(fn () => $record->aprobar(), 'Origen aprobado')),
                    Tables\Actions\Action::make('sincronizar')->label('Actualizar ahora')->icon('heroicon-o-arrow-path')
                        ->visible(fn (CiraSitio $record) => $record->recorrible())
                        ->action(fn (CiraSitio $record) => static::hacer(fn () => SincronizarSitioCira::dispatchAfterResponse($record->id, 'manual'), 'Actualización en marcha. Verá el resultado en «Recorridos»')),
                    Tables\Actions\Action::make('autorizar')->label('Autorizar uso en respuestas')->icon('heroicon-o-chat-bubble-left-right')->color('success')
                        ->visible(fn (CiraSitio $record) => ! $record->trashed() && $record->aprobado_at !== null && ! $record->autorizado_respuestas)
                        ->modalDescription(fn (CiraSitio $record) => 'CIRA citará este sitio en sus respuestas, con enlace. '.($record->senal_robots ? "El sitio publica esta señal de uso: {$record->senal_robots}. Confirme que la Cámara permite usar su texto en un asistente." : 'Confirme que la Cámara permite usar su texto en un asistente.'))
                        ->form([Forms\Components\Textarea::make('nota')->label('Quién lo autorizó y dónde consta')->required()->maxLength(500)])
                        ->action(fn (CiraSitio $record, array $data) => static::hacer(fn () => $record->autorizar($data['nota']), 'Uso autorizado')),
                    Tables\Actions\Action::make('revocar')->label('Dejar de usar en respuestas')->icon('heroicon-o-no-symbol')->color('danger')
                        ->visible(fn (CiraSitio $record) => $record->autorizado_respuestas)
                        ->requiresConfirmation()->modalDescription('CIRA deja de citarlo desde la siguiente pregunta.')
                        ->action(fn (CiraSitio $record) => static::hacer(fn () => $record->revocar(), 'CIRA dejó de usar este sitio')),
                    Tables\Actions\Action::make('pausa')->label(fn (CiraSitio $record) => $record->activo ? 'Poner en pausa' : 'Reanudar')->icon(fn (CiraSitio $record) => $record->activo ? 'heroicon-o-pause' : 'heroicon-o-play')
                        ->visible(fn (CiraSitio $record) => ! $record->trashed())
                        ->requiresConfirmation()->modalDescription(fn (CiraSitio $record) => $record->activo ? 'No se visita más y CIRA deja de citarlo hasta que lo reanude.' : 'Se vuelve a visitar y a citar.')
                        ->action(fn (CiraSitio $record) => static::hacer(fn () => $record->update(['activo' => ! $record->activo]), 'Listo')),
                    Tables\Actions\Action::make('historial')->label('Historial')->icon('heroicon-o-clock')
                        ->modalSubmitAction(false)->modalCancelActionLabel('Cerrar')
                        ->modalContent(fn (CiraSitio $record) => view('filament.cira-sitio-historial', ['cambios' => $record->historial()->with(['usuario:id,name', 'documento:id,titulo,url_canonica'])->limit(50)->get()])),
                    Tables\Actions\DeleteAction::make()->label('Quitar')->modalHeading('Quitar el sitio')->modalDescription('CIRA deja de citarlo desde la siguiente pregunta. Podrá restaurarlo con el filtro «Quitados».')->successNotificationTitle('Sitio quitado'),
                    Tables\Actions\RestoreAction::make()->label('Restaurar')->successNotificationTitle('Sitio restaurado'),
                ]),
                Tables\Actions\EditAction::make()->label('Abrir'),
            ])
            ->emptyStateHeading('No hay sitios web')
            ->emptyStateDescription('Registre el sitio de la Cámara para que CIRA pueda responder con sus páginas y citarlas.');
    }

    public static function getRelations(): array
    {
        return [DocumentosRelationManager::class, RecorridosRelationManager::class];
    }

    public static function getEloquentQuery(): Builder
    {
        return parent::getEloquentQuery()->withoutGlobalScopes([SoftDeletingScope::class]);
    }

    public static function getPages(): array
    {
        return [
            'index' => Pages\ListCiraSitios::route('/'),
            'create' => Pages\CreateCiraSitio::route('/crear'),
            'edit' => Pages\EditCiraSitio::route('/{record}/editar'),
        ];
    }
}
