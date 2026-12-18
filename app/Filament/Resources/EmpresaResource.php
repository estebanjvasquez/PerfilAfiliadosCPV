<?php

namespace App\Filament\Resources;

use Filament\Forms;
use App\Filament\Support\EmpresaProfileFields;
use App\Models\City;
use App\Models\User;
use Filament\Tables;
use App\Models\Sector;
use App\Models\Country;
use App\Models\Empresa;
use Barryvdh\DomPDF\PDF;
use App\Models\empresa_user;
use Filament\Forms\Form;
use Filament\Tables\Table;
use App\Models\JoinViewsModel;
use App\Exports\JoinViewExport;
use App\Models\countries_cities;
use Filament\Resources\Resource;
use App\Filament\Pages\JoinViews;
use Illuminate\Support\Facades\DB;
use Filament\Tables\Actions\Action;
use Filament\Tables\Filters\Filter;
use Filament\Tables\Filters\Layout;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Maatwebsite\Excel\Facades\Excel;
use Filament\Forms\Components\Select;
use Illuminate\Support\Facades\Blade;
use Filament\Tables\Actions\BulkAction;
use Filament\Forms\Components\Fieldset;
use Filament\Forms\Components\Repeater;
use Filament\Tables\Columns\ViewColumn;
use Filament\Notifications\Notification;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Filters\TernaryFilter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Filament\Forms\Components\MultiSelect;
use Barryvdh\DomPDF\Facade\Pdf as FacadePdf;
use Filament\Forms\Components\BelongsToSelect;
use Filament\Widgets\StatsOverviewWidget\Card;
use Illuminate\Validation\ValidationException;
use App\Filament\Resources\EmpresaResource\Pages;
use AlperenErsoy\FilamentExport\Tests\Models\Post;
use Filament\Widgets\StatsOverviewWidget as BaseWidget;
use Filament\Resources\RelationManagers\RelationManager;
use App\Filament\Resources\EmpresaResource\RelationManagers;
use AlperenErsoy\FilamentExport\Actions\FilamentExportBulkAction;
use App\Filament\Resources\EmpresaResource\Widgets\StatsOverview;
use App\Support\CompanyDossier;

class EmpresaResource extends Resource
{
    protected static ?string $model = Empresa::class;

    public static ?string $label = 'Empresa';

    public static ?string $navigationLabel = 'Empresas';

    protected static ?string $navigationIcon = 'heroicon-s-building-office';

    protected static ?string $recordTitleAttribute = 'name';

    protected static ?int $navigationSort = 1;

    public static function form(Form $form): Form
    {
        return $form
            ->schema([
                Forms\Components\TextInput::make('rif')->required()->unique(),
                Forms\Components\TextInput::make('name')->required()->maxLength(EmpresaProfileFields::NAME_MAX_LENGTH),
                Forms\Components\TextInput::make('ano_fund')->numeric()->minValue(1901),
                Forms\Components\TextInput::make('phone'),
                Select::make('city_id')->relationship('city', 'city_name')->placeholder('Seleccione una Ciudad')->searchable()
                    ->label('Ciudad'),
                Forms\Components\TextInput::make('website')->url(),
                EmpresaProfileFields::link('linkedin_profile'),
                EmpresaProfileFields::link('twitter_profile'),
                EmpresaProfileFields::link('instagram_profile'),
                EmpresaProfileFields::link('facebook_profile'),
                EmpresaProfileFields::link('youtube_profile'),
                EmpresaProfileFields::link('otros_profile'),
                Select::make('sector_principal_id')
                    ->label('Sector principal')
                    ->options(Sector::orderBy('name')->pluck('name', 'id'))
                    ->placeholder('Seleccione el sector principal')
                    ->reactive()
                    ->required()
                    ->disabled(fn (): bool => ! (Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false))
                    ->helperText(fn (): ?string => (Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false)
                        ? null
                        : 'Este dato lo define la Cámara Petrolera al registrar tu empresa. Si no estás de acuerdo, contacta a la CPV para solicitar el cambio.'),
                Select::make('sector_secundario_id')
                    ->label('Sector secundario (opcional)')
                    ->options(fn (callable $get) => Sector::orderBy('name')
                        ->where('id', '<>', $get('sector_principal_id'))
                        ->pluck('name', 'id'))
                    ->placeholder('Seleccione el sector secundario')
                    ->different('sector_principal_id'),

                Select::make('billing_id')
                    ->options([
                        '1' => '< 100000 USD',
                        '2' => '100001 - 1000000 USD',
                        '3' => '1000001 - 10000000 USD',
                        '4' => '> 10000001 USD'
                    ])->required(),

                Select::make('employees_id')
                    ->options([
                        '1' => '< 50',
                        '2' => '51 - 100',
                        '3' => '101 - 500',
                        '4' => '> 500'
                    ])->required(),

                Select::make('status_id')
                    ->label('Estatus actual')
                    ->options([
                        '1' => 'Activa',
                        '0' => 'Inactiva',
                    ])
                    ->default('1')
                    ->required(),
                Select::make('property_id')
                    ->options([
                        '1' => 'Privado',
                        '0' => 'Público',
                    ])->required(),

                Select::make('origin_id')
                    ->options([
                        '1' => 'Nacional',
                        '0' => 'Internacional',
                    ])->required(),

                Repeater::make('customers_country')
                    ->schema([
                        Forms\Components\TextInput::make('customer_name')->required(),
                        Select::make('country_id')->relationship('country', 'country_name')->required(),

                    ])
                    ->columns(3)

            ])->columns(3);
    }

    public static function getEloquentQuery(): Builder
    {
        // Portado de feature/supplhi-postgres-buscador (commits a540066/cf7435d/8eb4a19):
        // medido contra Postgres/Supabase remoto (~470ms fijos por round-trip, sin importar
        // cuantas filas trae cada query), esta tabla llego a pedir 12 round-trips por pagina
        // (7.6s). Al quitarse las columnas "Servicios" y "% Perfil" (unico motivo de
        // eager-loadear services/moduleStatuses/assets/management/contacts/experiences/
        // sustainabilities/presence), ninguna relacion hace falta ya para mostrar esta tabla:
        // solo quedan las 3 subqueries correlacionadas de ciudad/pais/sector (van DENTRO del
        // query principal via addSelect, 0 round-trips extra). Resultado: 1 solo round-trip
        // por pagina. Localmente (mysql) el mismo N+1 tardaba ~90s/311 queries para 30 filas.
        return parent::getEloquentQuery()
            ->whereRelation('users', 'users.id', '=', Auth::User()->id)
            ->select('empresas.*')
            ->addSelect([
                'joined_city_name' => DB::table('cities')
                    ->select('city_name')
                    ->whereColumn('cities.id', 'empresas.city_id')
                    ->limit(1),
            ])
            ->addSelect([
                'joined_country_name' => DB::table('cities')
                    ->join('countries', 'countries.id', '=', 'cities.country_id')
                    ->select('countries.country_name')
                    ->whereColumn('cities.id', 'empresas.city_id')
                    ->limit(1),
            ])
            ->addSelect([
                'joined_sector_name' => DB::table('sectors')
                    ->select('name')
                    ->whereColumn('sectors.id', 'empresas.sector_principal_id')
                    ->limit(1),
            ]);
    }

    public static function table(Table $table): Table
    {
        static $max = 2155;

        return $table
            ->columns([
                // CPV-COMPLETE-COMPANY-PDF (`6270558322`): aquí había un IconColumn::make('') con el enlace al PDF. Sin
                // nombre de campo su estado es null, así que Filament no dibujaba ningún ícono: el perfil completo no
                // tenía control visible. Ahora son acciones de fila reales (->actions(), abajo).
                Tables\Columns\TextColumn::make('name')->label('Nombre de la empresa'),
                Tables\Columns\IconColumn::make('status_id')
                    ->label('Activo')
                    ->boolean()
                    ->sortable()
                    ->tooltip('Indica si la empresa está activa en el sistema. Solo un administrador de la Cámara puede activarla o desactivarla.'),
                Tables\Columns\TextColumn::make('ano_fund')->label('Año de fundación'),
                Tables\Columns\TextColumn::make('joined_city_name')->label('Ciudad'),
                Tables\Columns\TextColumn::make('joined_country_name')
                    ->label('País')
                    ->formatStateUsing(function (?string $state): ?string {
                        if (blank($state)) {
                            return $state;
                        }

                        // "VEN – Venezuela (Bolivarian Republic of)" -> "VEN"
                        return preg_match('/^[A-Za-z]{2,4}/', $state, $matches) ? $matches[0] : $state;
                    })
                    ->tooltip(fn (Empresa $record): ?string => $record->joined_country_name),
                Tables\Columns\TextColumn::make('joined_sector_name')->label('Sector principal'),
                // Columnas "Servicios" y "% Perfil" removidas (ver getEloquentQuery()): forzaban
                // eager-loading de 7 relaciones para calcular completionPercentage() por fila,
                // el origen del N+1.
                // TASK-0011: el % vuelve, pero desde la columna cacheada `completion_percentage` (ya está en la fila:
                // 0 consultas extra). La recalculan Empresa::refreshCompletionPercentage() y empresas:refresh-completion.
                Tables\Columns\TextColumn::make('completion_percentage')
                    ->label('Perfil completado')
                    ->formatStateUsing(fn ($state): string => ((int) $state).'%')
                    ->badge()
                    ->color(fn ($state): string => match (true) {
                        (int) $state >= 100 => 'success',
                        (int) $state > 0 => 'warning',
                        default => 'danger',
                    })
                    ->sortable(),
            ])
            // Antes de las columnas: la acción principal de la fila es abrir el perfil para editarlo (antes solo el
            // nombre era clicable y nada lo indicaba). El PDF queda como acción secundaria, también en un teléfono.
            ->actions([
                static::editProfileAction(),
                static::fullProfileAction(),
                static::profileSectionsAction(),
            ], position: Tables\Enums\ActionsPosition::BeforeColumns)
            ->defaultPaginationPageOption(10)
            ->paginated([10, 25, 50])

            ->bulkActions([
                BulkAction::make('editar')
                    ->label('Editar')
                    ->icon('heroicon-o-pencil')
                    ->color('primary')
                    ->visible(fn (?Collection $records): bool => $records instanceof Collection && $records->count() === 1)
                    ->action(function (Collection $records, $action) {
                        if ($records->count() !== 1) {
                            Notification::make()
                                ->warning()
                                ->title('Seleccione una única empresa para editar')
                                ->send();

                            return;
                        }

                        $action->redirect(static::getUrl('edit', ['record' => $records->first()]));
                    }),

                BulkAction::make('activar')
                    ->label('Activar')
                    ->icon('heroicon-o-check-circle')
                    ->color('success')
                    ->visible(fn (): bool => Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false)
                    ->requiresConfirmation()
                    ->modalHeading('Activar empresas seleccionadas')
                    ->action(function (Collection $records) {
                        $records->each->update(['status_id' => 1]);

                        Notification::make()->success()->title('Empresas activadas')->send();
                    })
                    ->deselectRecordsAfterCompletion(),

                BulkAction::make('desactivar')
                    ->label('Desactivar')
                    ->icon('heroicon-o-x-circle')
                    ->color('warning')
                    ->visible(fn (): bool => Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false)
                    ->requiresConfirmation()
                    ->modalHeading('Desactivar empresas seleccionadas')
                    ->action(function (Collection $records) {
                        $records->each->update(['status_id' => 0]);

                        Notification::make()->success()->title('Empresas desactivadas')->send();
                    })
                    ->deselectRecordsAfterCompletion(),

                BulkAction::make('borrar')
                    ->label('Eliminar')
                    ->icon('heroicon-o-trash')
                    ->color('danger')
                    ->visible(fn (): bool => Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false)
                    ->requiresConfirmation()
                    ->modalHeading('Eliminar empresas seleccionadas')
                    ->modalSubheading('Esta acción eliminará permanentemente las empresas seleccionadas y TODOS sus datos asociados (Recursos, Sistemas de gestión, Experiencias, Presencia internacional, Enfoque de sostenibilidad, Contactos). Esta acción no se puede deshacer.')
                    ->modalButton('Eliminar definitivamente')
                    ->form([
                        Forms\Components\TextInput::make('confirmacion')
                            ->label('Para confirmar, escriba BORRAR')
                            ->placeholder('BORRAR')
                            ->required()
                            ->rules(['required', 'in:BORRAR']),
                    ])
                    ->action(function (Collection $records) {
                        try {
                            foreach ($records as $record) {
                                $record->deleteWithDependencies();
                            }

                            Notification::make()->success()->title('Empresas eliminadas correctamente')->send();
                        } catch (\Throwable $e) {
                            report($e);

                            Notification::make()
                                ->danger()
                                ->title('No se pudieron eliminar todas las empresas')
                                ->body('Ocurrió un error inesperado. Revise el log del servidor.')
                                ->send();
                        }
                    })
                    ->deselectRecordsAfterCompletion(),

                // Exportador GENÉRICO de las columnas de esta tabla (nombre, ciudad, país, sector…). No es el perfil completo.
                FilamentExportBulkAction::make('export')
                    ->label('Exportar listado')
                    ->icon('heroicon-o-table-cells')
                    ->modalHeading('Exportar listado de empresas')
                    ->modalDescription('Exporta solo las columnas de esta tabla. No es el perfil completo de la empresa: para eso use «Perfil completo (PDF)» en la fila de la empresa.'),
            ])

            // Los filtros (Activo/País/Ciudad/Sector) solo tienen sentido para quien administra
            // varias empresas a la vez — la gran mayoría de los usuarios ven una sola empresa y
            // el ícono de filtro solo agregaba ruido sin aportarles nada. Se ocultan por completo
            // para no-administradores (Filament esconde el ícono de filtro cuando no hay filtros
            // registrados).
            ->filters(
                (Auth::user()?->hasRole(config('filament-shield.super_admin.name')) ?? false)
                    ? [
                        TernaryFilter::make('status_id')->label('Activo'),

                        SelectFilter::make('country')
                            ->label('País')
                            ->searchable()
                            ->options(fn () => Country::orderBy('country_name')->pluck('country_name', 'id'))
                            ->query(fn (Builder $query, array $data) => filled($data['value'] ?? null)
                                ? $query->whereHas('city', fn (Builder $q) => $q->where('country_id', $data['value']))
                                : $query),

                        SelectFilter::make('city_id')
                            ->label('Ciudad')
                            ->searchable()
                            ->options(fn () => City::orderBy('city_name')->pluck('city_name', 'id')),

                        Filter::make('sector')
                            ->label('Sector')
                            ->form([
                                Select::make('sector_id')
                                    ->label('Sector')
                                    ->options(fn () => Sector::orderBy('name')->pluck('name', 'id')),
                            ])
                            ->query(fn (Builder $query, array $data) => filled($data['sector_id'] ?? null)
                                ? $query->where(fn (Builder $q) => $q
                                    ->where('sector_principal_id', $data['sector_id'])
                                    ->orWhere('sector_secundario_id', $data['sector_id']))
                                : $query),
                    ]
                    : []
            );
    }


    /**
     * CPV-COMPLETE-COMPANY-PDF (`6270558322`): «Perfil completo (PDF)», el control principal de cada fila. Lleva a la descarga
     * protegida (EmpresaExportController::pdf), no al exportador de la tabla. La lista ya muestra solo las empresas
     * vinculadas al usuario, y el permiso se mira una vez (sin consulta por fila). El controlador vuelve a autorizar todo.
     */
    /**
     * TASK-0011: «Editar perfil», la acción principal de cada fila. Lleva a la misma ficha que el nombre; la página
     * vuelve a autorizar como siempre (EditEmpresa, EmpresaAccess).
     */
    public static function editProfileAction(): Action
    {
        return Action::make('editar_perfil')
            ->label('Editar perfil')
            ->icon('heroicon-o-pencil-square')
            ->button()
            ->url(fn (Empresa $record): string => static::getUrl('edit', ['record' => $record]))
            ->visible(fn (Empresa $record): bool => static::canEdit($record));
    }

    public static function fullProfileAction(): Action
    {
        return Action::make('perfil_completo')
            ->label('Perfil completo (PDF)')
            ->icon('heroicon-o-document-arrow-down')
            // TASK-0011: secundaria (contorno gris), para que «Editar perfil» sea lo primero que se ve.
            ->button()
            ->outlined()
            ->color('gray')
            ->tooltip('Descarga el perfil completo de la empresa en PDF, con todas sus secciones')
            ->url(fn (Empresa $record): string => route('filament.admin.export.pdf', ['empresa' => $record->getKey()]))
            ->visible(fn (): bool => Auth::user()?->can('view_empresa') ?? false);
    }

    /**
     * «Elegir secciones»: el mismo PDF, con «Todas las secciones» marcado por defecto. Solo arma la URL con `?secciones=`.
     * El servidor valida esa lista contra CompanyDossier::SECTIONS y autoriza como siempre.
     */
    public static function profileSectionsAction(): Action
    {
        return Action::make('perfil_secciones')
            ->label('Elegir secciones')
            ->icon('heroicon-o-adjustments-horizontal')
            ->iconButton()
            ->color('gray')
            ->tooltip('Elegir secciones: descargar el perfil en PDF solo con las secciones que elija')
            ->visible(fn (): bool => Auth::user()?->can('view_empresa') ?? false)
            ->modalHeading('Descargar el perfil en PDF')
            ->modalDescription('Por defecto se descarga el perfil completo, con todas sus secciones.')
            ->modalSubmitActionLabel('Descargar PDF')
            ->form([
                Forms\Components\Radio::make('alcance')
                    ->label('Contenido')
                    ->options([
                        'todas' => 'Todas las secciones (perfil completo)',
                        'elegir' => 'Solo las secciones que elija',
                    ])
                    ->default('todas')
                    ->required()
                    ->live(),
                Forms\Components\CheckboxList::make('secciones')
                    ->label('Secciones')
                    ->options(CompanyDossier::SECTIONS)
                    ->descriptions(CompanyDossier::SECTION_DESCRIPTIONS)
                    ->default(array_keys(CompanyDossier::SECTIONS))
                    ->columns(2)
                    ->bulkToggleable()
                    ->helperText('Las secciones que desmarque no aparecerán, y el PDF dirá cuáles se omitieron.')
                    ->visible(fn (Forms\Get $get): bool => $get('alcance') === 'elegir')
                    ->required(fn (Forms\Get $get): bool => $get('alcance') === 'elegir'),
            ])
            ->action(function (Empresa $record, array $data, $livewire): void {
                $sections = ($data['alcance'] ?? 'todas') === 'elegir'
                    ? CompanyDossier::sectionsFrom(array_values((array) ($data['secciones'] ?? [])))
                    : array_keys(CompanyDossier::SECTIONS);
                $params = ['empresa' => $record->getKey()];
                if (! CompanyDossier::isComplete($sections)) {
                    $params['secciones'] = implode(',', $sections);
                }
                $livewire->redirect(route('filament.admin.export.pdf', $params));
            });
    }

    public static function getRelations(): array
    {
        return [
            RelationManagers\ChambersRelationManager::class,
            RelationManagers\ContactsRelationManager::class,
            RelationManagers\UsersRelationManager::class,
            RelationManagers\ServicesRelationManager::class,
            RelationManagers\TaxonomyCategoriesRelationManager::class,
            RelationManagers\AssetsRelationManager::class,
            RelationManagers\ManagementRelationManager::class,
            RelationManagers\ExperiencesRelationManager::class,
            RelationManagers\PresenceRelationManager::class,
            RelationManagers\SustainabilitiesRelationManager::class,
        ];
    }


    public static function getPages(): array
    {
        return [
            'index' => Pages\ListEmpresas::route('/'),
            'create' => Pages\CreateEmpresa::route('/create'),
            'edit' => Pages\EditEmpresa::route('/{record}/edit'),

        ];
    }


    public static function getNavigationBadge(): ?string
    {
        // Este metodo lo llama Filament en CADA carga de pagina del panel (arma el badge del
        // sidebar), no solo al entrar a Empresas. Sin cache, esta query contra Supabase se
        // sumaba a la respuesta de CUALQUIER navegacion (incluida la carcasa con el skeleton de
        // deferLoading, ver AdminPanelProvider::boot()) y la bloqueaba hasta terminar - eso daba
        // la sensacion de "sistema colgado" en TODAS las opciones de navegacion, no solo en
        // reportes pesados. El numero no necesita estar exacto al segundo (solo cambia cuando se
        // vincula/desvincula un usuario a una empresa), asi que se cachea 60s por usuario.
        $userId = Auth::id();

        if (! $userId) {
            return null;
        }

        return (string) Cache::remember(
            "empresas-nav-badge-user-{$userId}",
            60,
            fn () => self::$model::whereRelation('users', 'users.id', '=', $userId)->count()
        );
    }

    public static function getWidgets(): array
    {
        return [
            StatsOverview::class,
        ];
    }

    /*  public function incidentReport($id)
    {
        $record = JoinViews::find($id);
        $pdf = App::make('dompdf.wrapper');
        $pdf->loadView('pdf.report_pdf', compact('record')); // Pass the variable $record to the blade file
        return $pdf->stream(); // renders the PDF in the browser
    } */
}
