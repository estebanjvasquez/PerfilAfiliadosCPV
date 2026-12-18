<?php

namespace App\Models;

use App\Filament\Resources\EmpresaResource\Pages\ListEmpresas;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Log;

class Empresa extends Model
{
    use HasFactory;

    //protected $table = 'empresas';

    protected $casts = [
        'customers_country' => 'array',
    ];

    protected $fillable = [
        'id',
        'rif',
        'name',
        'ano_fund',
        'phone',
        'website',
        'street',
        'city_id',
        'linkedin_profile',
        'twitter_profile',
        'instagram_profile',
        'facebook_profile',
        'youtube_profile',
        'otros_profile',
        'billing_id',
        'employees_id',
        'status_id',
        'property_id',
        'origin_id',
        'customers_country',
        'sector_principal_id',
        'sector_secundario_id',


    ];

    protected $hidden = [
        //---
    ];

    public function setRifAttribute($value): void
    {
        $this->attributes['rif'] = mb_strtoupper(preg_replace('/[^a-zA-Z0-9]/', '', (string) $value));
    }

    public function getEmpresaUser($vemp)
    {
        $user = strval(Auth::User()->id);

        $emps = DB::table('empresa_user')
            ->whereNotIn('empresa_id', DB::table($vemp)->pluck('empresa_id'))
            ->select("*", DB::raw("('id') as empresa_name"))
            ->from('empresas')
            ->join('empresa_user', 'empresas.id', '=', 'empresa_user.empresa_id')
            ->where('empresa_user.user_id', '=', $user)

            ->get();

        return $emps;
    }

    public function getAllEmpresaUser()
    {
        $user = strval(Auth::User()->id);

        $emps = DB::table('empresa_user')
            ->select("*", DB::raw("('id') as empresa_name"))
            ->from('empresas')
            ->join('empresa_user', 'empresas.id', '=', 'empresa_user.empresa_id')
            ->where('empresa_user.user_id', '=', $user)

            ->get();

        return $emps;
    }

    public static function boot()
    {
        parent::boot();

        static::created(function ($item) {
            //$idempresa = DB::getPdo()->lastInsertId();
            $idempresa = $item->id;
            $user = strval(Auth::User()->id);

            DB::insert('insert into empresa_user (empresa_id, user_id, created_at, updated_at) 
            values (?, ?, ?, ?)', [$idempresa, $user, now(), now()]);

            DB::insert('insert into empresa_user (empresa_id, user_id, created_at, updated_at) 
            select ?, model_id, now(), now() from model_has_roles where role_id = 1 and model_id <> ?', [$idempresa, $user]);

            /* select (?, ?, ?, ?)', [$idempresa, ] 
            select 1, model_id, now(), now() from model_has_roles where role_id = 1 and model_id <> 3 */
        });
    }

    public function country()
    {
        return $this->belongsTo(Country::class);
    }

    public function city()
    {
        return $this->belongsTo(City::class);
    }

    public function contacts()
    {
        return $this->belongsToMany(Contact::class)->withPivot('is_principal');
    }

    /**
     * Contacto principal de la empresa (pedido del cliente): a diferencia de principalUser(),
     * esto SI es explicito (columna contact_empresa.is_principal, ver migracion
     * 2026_09_04_083547) porque el cliente necesita poder elegirlo a mano, no inferirlo por
     * antiguedad - el contacto mas viejo no es necesariamente el que la empresa quiere mostrar
     * en reportes/graficas. setPrincipalContact() garantiza que nunca haya mas de uno.
     */
    public function principalContact(): ?Contact
    {
        return $this->contacts()->wherePivot('is_principal', true)->first();
    }

    /**
     * Marca $contact como el unico contacto principal de esta empresa, desmarcando cualquier
     * otro. $contact debe ya estar vinculado (contacts()) a esta empresa - no lo vincula solo.
     */
    public function setPrincipalContact(Contact $contact): void
    {
        DB::transaction(function () use ($contact) {
            DB::table('contact_empresa')->where('empresa_id', $this->id)->update(['is_principal' => false]);
            DB::table('contact_empresa')
                ->where('empresa_id', $this->id)
                ->where('contact_id', $contact->id)
                ->update(['is_principal' => true]);
        });
    }

    public function chambers()
    {
        return $this->belongsToMany(Chamber::class);
    }

    public function users()
    {
        $user_id = Auth::User()->id;
        /*         $empresas =
            DB::table('empresas')
            ->selectRaw('empresas.name , group_concat(DISTINCT users.name)')
            ->join('empresa_user', 'empresas.id', '=', 'empresa_user.empresa_id')
            ->join('users', 'empresa_user.user_id', '=', 'users.id')
            ->where('users.id', '=', $user_id)
            ->groupBy('empresas.id', 'empresas.name')
            ->get(); */

        return $this->belongsToMany(User::class, 'empresa_user');
        //    ->wherePivot('user_id', $user_id);
    }

    /**
     * Usuario principal de la empresa: el usuario vinculado mas antiguo
     * (primer empresa_user.created_at) que no tenga el rol super_admin.
     * No hay una columna "is_primary" en empresa_user, asi que se infiere
     * por antiguedad de vinculacion, que en la practica coincide con quien
     * creo la empresa (ver Empresa::boot()).
     */
    public function principalUser(): ?User
    {
        return $this->users()
            ->whereDoesntHave('roles', fn ($query) => $query->where('name', config('filament-shield.super_admin.name')))
            ->orderBy('empresa_user.created_at')
            ->first();
    }

    public function sectors()
    {
        return $this->belongsToMany(Sector::class, 'empresa_sector_service');
    }

    public function services()
    {
        return $this->belongsToMany(Service::class, 'empresa_sector_service');
        //return $this->belongsTo(Service::class, 'empresa_sector_service');
    }

    public function assets()
    {
        return $this->hasMany(Asset::class);
    }

    public function presence()
    {
        return $this->hasOne(Presence::class);
    }

    public function management()
    {
        return $this->hasMany(Management::class);
    }

    public function experiences()
    {
        return $this->hasMany(Experience::class);
    }

    public function sustainabilities()
    {
        return $this->hasMany(Sustainability::class);
    }

    public function sectorPrincipal()
    {
        return $this->belongsTo(Sector::class, 'sector_principal_id');
    }

    public function sectorSecundario()
    {
        return $this->belongsTo(Sector::class, 'sector_secundario_id');
    }

    public function moduleStatuses()
    {
        return $this->hasMany(EmpresaModuleStatus::class);
    }

    /**
     * Categorías CPV vinculadas (Fase 4) - `EmpresaTaxonomyCategory` vive en la conexión `pgsql`,
     * distinta a la de este modelo (`mysql`), pero un `hasMany` corre siempre contra la conexión
     * del modelo RELACIONADO, no la del dueño - mismo patrón cross-connection ya usado en el
     * proyecto (ver `EmpresaTaxonomyCategory::empresa()` -> `EmpresaPgsql`, no `self`).
     */
    public function taxonomyCategories(): HasMany
    {
        return $this->hasMany(EmpresaTaxonomyCategory::class, 'empresa_id');
    }

    /**
     * Ids de los sectores permitidos para la empresa (principal y secundario).
     */
    public function allowedSectorIds(): array
    {
        return array_map('intval', array_values(array_filter([
            $this->sector_principal_id,
            $this->sector_secundario_id,
        ])));
    }

    /**
     * Ids de los sectores distintos derivados de los servicios ya asociados.
     */
    public function distinctSectorIds(): array
    {
        return DB::table('empresa_sector_service')
            ->join('services', 'services.id', '=', 'empresa_sector_service.service_id')
            ->where('empresa_sector_service.empresa_id', $this->id)
            ->distinct()
            ->pluck('services.sectors_id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    public function isModuleNoAplica(string $module): bool
    {
        return EmpresaModuleStatus::isNoAplica($this->id, $module);
    }

    /**
     * Estado (completo/incompleto) de cada tipo de Recursos: tiene datos cargados
     * en el Asset, o fue marcado "No Aplica" a nivel de ese tipo individual.
     *
     * Usa `$this->assets`/`$this->moduleStatuses` (acceso a la relacion ya cargada, o
     * lazy-load-y-cache si no) en vez de `$this->assets()->first()`/consultas nuevas a
     * EmpresaModuleStatus - ver nota de rendimiento en moduleBreakdown() mas abajo.
     */
    /**
     * Cuenta de una relacion hasMany/belongsToMany usada en moduleBreakdown() solo para saber
     * si hay "al menos una fila". Si el caller ya trajo el conteo con withCount('relacion')
     * (1 subquery dentro del query principal, sin round-trip aparte - ver
     * EmpresaResource::getEloquentQuery()) lo usa directo; si no, cae al conteo sobre la
     * coleccion eager-cargada (o la carga de una, cacheandola) - mismo resultado, un poco
     * mas caro en round-trips.
     */
    private function relationHasAny(string $relation): bool
    {
        $countKey = $relation . '_count';

        if (array_key_exists($countKey, $this->attributes)) {
            return ((int) $this->attributes[$countKey]) > 0;
        }

        return count($this->{$relation}) > 0;
    }

    /**
     * Si la empresa tiene al menos una experiencia registrada. No basta con que exista la fila
     * `experiences`: queda vacía al eliminar la última experiencia (ver Experience::hasEntries()).
     * Usa la relación ya cargada (withCompletionData()) o la carga una vez, como relationHasAny().
     * TASK-0038, port de TASK-0036 (`main` `41aaf9c`).
     */
    public function hasExperienceEntries(): bool
    {
        return $this->experiences->contains(fn (Experience $experience) => $experience->hasEntries());
    }

    /**
     * Igual que relationHasAny() pero para relaciones hasOne consultadas con
     * withExists('relacion') en vez de eager-load completo.
     */
    private function relationExists(string $relation): bool
    {
        $existsKey = $relation . '_exists';

        if (array_key_exists($existsKey, $this->attributes)) {
            return (bool) $this->attributes[$existsKey];
        }

        return $this->{$relation} !== null;
    }

    public function recursosSubTypeStatus(): array
    {
        $asset = $this->assets->first();
        $naFlags = EmpresaModuleStatus::subTypeFlagsFromCollection($this->moduleStatuses, EmpresaModuleStatus::MODULE_RECURSOS);

        return [
            'employee' => ! empty($asset?->employee) || $naFlags['employee'],
            'machinery' => ! empty($asset?->machinery) || $naFlags['machinery'],
            'facility' => ! empty($asset?->facility) || $naFlags['facility'],
            'inventory' => ! empty($asset?->inventory) || $naFlags['inventory'],
        ];
    }

    /**
     * Estado (completo/incompleto) de cada sección de Sistemas de Gestión: tiene
     * al menos una certificación marcada o "Otros" activado, o fue marcada
     * "No Aplica" a nivel de esa sección individual.
     */
    public function gestionSubTypeStatus(): array
    {
        $management = $this->management->first();
        $naFlags = EmpresaModuleStatus::subTypeFlagsFromCollection($this->moduleStatuses, EmpresaModuleStatus::MODULE_GESTION);

        return [
            'calidad' => (bool) ($management?->iso9001 || $management?->iso17025 || $management?->quality_otros) || $naFlags['calidad'],
            'ambiente' => (bool) ($management?->iso14001 || $management?->iso50001 || $management?->environment_otros) || $naFlags['ambiente'],
            'credibilidad' => (bool) ($management?->dun || $management?->iso37001 || $management?->credibility_otros) || $naFlags['credibilidad'],
            'seguridad' => (bool) ($management?->iso45001 || $management?->ovid || $management?->security_otros) || $naFlags['seguridad'],
            'proyectos' => (bool) ($management?->pmi || $management?->pmi_otros) || $naFlags['proyectos'],
            'seguridad_info' => (bool) ($management?->iso27001 || $management?->info_otros) || $naFlags['seguridad_info'],
        ];
    }

    /**
     * % de completitud de un módulo con sub-tipos (Recursos/Gestión): 100% si el
     * módulo entero está en "No Aplica" (independiente de los sub-tipos), si no,
     * la fracción de sub-tipos completos.
     */
    private function subTypeModulePercentage(bool $wholeModuleNoAplica, array $subTypeStatus): int
    {
        if ($wholeModuleNoAplica) {
            return 100;
        }

        if (empty($subTypeStatus)) {
            return 100;
        }

        return (int) round(100 * count(array_filter($subTypeStatus)) / count($subTypeStatus));
    }

    /**
     * Detalle de completitud del perfil, un renglón por módulo/sección. Fuente
     * única de verdad para completionData()/completionPercentage() y para el
     * reporte/vista de completitud de administradores.
     *
     * *** Nota de rendimiento (Fase 2, verificacion de renderizado contra Postgres/Supabase) ***:
     * este metodo dispara ~8-11 consultas por llamada si cada relacion/EmpresaModuleStatus se
     * consulta "en frio". Eso es invisible en MySQL local (latencia <1ms por consulta), pero
     * contra Supabase (latencia de red real, medida en ~400ms/consulta desde este entorno de
     * desarrollo) convertia un export de las 402 empresas (CompletionExport) en ~30 minutos.
     * Se cambio `->relacion()->metodo()` (SIEMPRE dispara una consulta nueva) por
     * `$this->relacion` (usa la coleccion ya eager-cargada si el caller uso
     * `Empresa::query()->withCompletionData()->get()`, o hace lazy-load-y-cachea una sola vez si
     * no) - mismo resultado, pero de 1 consulta compartida por relacion en vez de 1 por llamada,
     * y de 0 consultas adicionales cuando el caller eager-carga de antemano (ver
     * scopeWithCompletionData() mas abajo, usado por CompletionExport/GerenciaMetrics).
     */
    public function moduleBreakdown(): array
    {
        $naFlags = EmpresaModuleStatus::flagsFromCollection($this->moduleStatuses);

        $recursosDetail = $this->recursosSubTypeStatus();
        $gestionDetail = $this->gestionSubTypeStatus();

        return [
            'datos_generales' => [
                'label' => 'Datos Generales',
                'percentage' => 100,
                'detail' => null,
            ],
            'sectores' => [
                'label' => 'Sectores y Servicios',
                'percentage' => $this->relationHasAny('services') ? 100 : 0,
                'detail' => null,
            ],
            'contactos' => [
                'label' => 'Contactos',
                'percentage' => $this->relationHasAny('contacts') ? 100 : 0,
                'detail' => null,
            ],
            EmpresaModuleStatus::MODULE_RECURSOS => [
                'label' => EmpresaModuleStatus::MODULES[EmpresaModuleStatus::MODULE_RECURSOS],
                'percentage' => $this->subTypeModulePercentage($naFlags[EmpresaModuleStatus::MODULE_RECURSOS], $recursosDetail),
                'detail' => $recursosDetail,
            ],
            EmpresaModuleStatus::MODULE_GESTION => [
                'label' => EmpresaModuleStatus::MODULES[EmpresaModuleStatus::MODULE_GESTION],
                'percentage' => $this->subTypeModulePercentage($naFlags[EmpresaModuleStatus::MODULE_GESTION], $gestionDetail),
                'detail' => $gestionDetail,
            ],
            EmpresaModuleStatus::MODULE_PRESENCIA => [
                'label' => EmpresaModuleStatus::MODULES[EmpresaModuleStatus::MODULE_PRESENCIA],
                'percentage' => ($this->relationExists('presence') || $naFlags[EmpresaModuleStatus::MODULE_PRESENCIA]) ? 100 : 0,
                'detail' => null,
            ],
            EmpresaModuleStatus::MODULE_EXPERIENCIAS => [
                'label' => EmpresaModuleStatus::MODULES[EmpresaModuleStatus::MODULE_EXPERIENCIAS],
                'percentage' => ($this->hasExperienceEntries() || $naFlags[EmpresaModuleStatus::MODULE_EXPERIENCIAS]) ? 100 : 0,
                'detail' => null,
            ],
            EmpresaModuleStatus::MODULE_SOSTENIBILIDAD => [
                'label' => EmpresaModuleStatus::MODULES[EmpresaModuleStatus::MODULE_SOSTENIBILIDAD],
                'percentage' => ($this->relationHasAny('sustainabilities') || $naFlags[EmpresaModuleStatus::MODULE_SOSTENIBILIDAD]) ? 100 : 0,
                'detail' => null,
            ],
        ];
    }

    /**
     * Scope de conveniencia: agrega el eager-loading que moduleBreakdown() (y sus metodos
     * privados recursosSubTypeStatus()/gestionSubTypeStatus()) necesitan para no disparar
     * consultas nuevas fila por fila. Usar en cualquier lugar que llame moduleBreakdown()/
     * completionPercentage()/completionData() sobre una coleccion COMPLETA de empresas (reportes,
     * dashboards) - no hace falta para una sola empresa suelta (ManagementView, etc.), donde el
     * lazy-load-y-cache de cada relacion ya es suficientemente barato.
     */
    public function scopeWithCompletionData(Builder $query): Builder
    {
        return $query->with([
            'assets',
            'management',
            'services:id',
            'contacts:id',
            'presence',
            // experiences/sustainabilities son hasMany: restringir columnas en una relacion
            // hasMany/hasOne exige incluir la FK (empresa_id) explicitamente, si no Eloquent no
            // puede asociar las filas cargadas a su empresa y la relacion queda vacia para TODAS
            // (bug real encontrado al verificar: sin empresa_id aqui, moduleBreakdown() daba
            // 'experiencias' => 0% para empresas que en realidad SI tenian experiencias).
            // TASK-0038: exp_year hace falta para hasExperienceEntries(): el módulo cuenta las entradas, no la fila.
            'experiences:id,empresa_id,exp_year',
            'sustainabilities:id,empresa_id',
            'moduleStatuses',
        ]);
    }

    /**
     * Version en bloque de principalUser()->name, para reportes que iteran TODAS las empresas
     * (CompletionExport) - evita 1 consulta por empresa (join+whereDoesntHave+orderBy+first)
     * reduciendolo a 2 consultas totales (ids de super_admin, y el join en bloque). Devuelve
     * [empresa_id => nombre] solo para las empresas que SI tienen un usuario principal.
     */
    public static function principalUserNamesFor(iterable $empresaIds): array
    {
        $empresaIds = collect($empresaIds)->values()->all();

        if (empty($empresaIds)) {
            return [];
        }

        $superAdminRole = config('filament-shield.super_admin.role_name');
        $superAdminIds = User::role($superAdminRole)->pluck('id')->all();

        $rows = DB::table('empresa_user')
            ->join('users', 'users.id', '=', 'empresa_user.user_id')
            ->whereIn('empresa_user.empresa_id', $empresaIds)
            ->when(! empty($superAdminIds), fn ($q) => $q->whereNotIn('users.id', $superAdminIds))
            ->orderBy('empresa_user.empresa_id')
            ->orderBy('empresa_user.created_at')
            ->select('empresa_user.empresa_id', 'users.name')
            ->get();

        $names = [];
        foreach ($rows as $row) {
            // El primero por empresa_id, ya ordenado por antiguedad de vinculacion, es el
            // "principal" - misma regla que principalUser() (ver docblock de ese metodo).
            $names[$row->empresa_id] ??= $row->name;
        }

        return $names;
    }

    /**
     * Version en bloque de principalContact()->name, para reportes que iteran TODAS las empresas
     * (CompletionView/CompletionExport) - evita 1 consulta por empresa. A diferencia de
     * principalUserNamesFor(), no hace falta ordenar/quedarse con el primero: is_principal
     * garantiza a lo sumo un contacto marcado por empresa (ver setPrincipalContact()), asi que
     * el join da directo 0 o 1 fila por empresa_id. Devuelve [empresa_id => nombre] solo para
     * las empresas que YA tienen un contacto marcado como principal.
     */
    public static function principalContactNamesFor(iterable $empresaIds): array
    {
        $empresaIds = collect($empresaIds)->values()->all();

        if (empty($empresaIds)) {
            return [];
        }

        return DB::table('contact_empresa')
            ->join('contacts', 'contacts.id', '=', 'contact_empresa.contact_id')
            ->whereIn('contact_empresa.empresa_id', $empresaIds)
            ->where('contact_empresa.is_principal', true)
            ->pluck('contacts.name', 'contact_empresa.empresa_id')
            ->all();
    }

    /**
     * Version en bloque de count(distinctSectorIds()), para reportes que iteran TODAS las
     * empresas (SectorsExport) - evita 1 consulta por empresa. Devuelve [empresa_id => cantidad],
     * con 0 para las empresas sin ningun sector vinculado (no aparecen en el resultado del join).
     */
    public static function distinctSectorCountsFor(iterable $empresaIds): array
    {
        $empresaIds = collect($empresaIds)->values()->all();

        if (empty($empresaIds)) {
            return [];
        }

        $rows = DB::table('empresa_sector_service')
            ->join('services', 'services.id', '=', 'empresa_sector_service.service_id')
            ->whereIn('empresa_sector_service.empresa_id', $empresaIds)
            ->select('empresa_sector_service.empresa_id', 'services.sectors_id')
            ->distinct()
            ->get();

        $counts = [];
        foreach ($rows as $row) {
            $counts[$row->empresa_id] = ($counts[$row->empresa_id] ?? 0) + 1;
        }

        return $counts;
    }

    /**
     * Estado de completitud por módulo del perfil.
     * Un módulo cuenta como completo si tiene datos o si fue marcado "No Aplica".
     */
    public function completionData(): array
    {
        return collect($this->moduleBreakdown())
            ->mapWithKeys(fn (array $info) => [$info['label'] => $info['percentage'] >= 100])
            ->all();
    }

    public function completionPercentage(): int
    {
        return (int) round(collect($this->moduleBreakdown())->avg('percentage'));
    }

    /**
     * Recalcula completionPercentage() y lo persiste en la columna cacheada
     * "completion_percentage" (ver migracion 2026_09_01_130000). Es la UNICA
     * fuente de escritura de esa columna - todo lo que pueda cambiar el
     * resultado de moduleBreakdown() debe llamar esto para que el cache no
     * quede desactualizado (ver EmpresaObserver y los hooks ->after() en
     * ServicesRelationManager/ContactsRelationManager).
     *
     * Recarga las relaciones en vez de confiar en las que ya esten en memoria
     * (fresh()) porque esto se llama justo despues de que ALGO cambio (un
     * asset, un attach de servicio, etc.) y la instancia que dispara el
     * refresh puede no ser la misma que trae los datos ya actualizados.
     *
     * saveQuietly() (no update()) para no re-disparar el evento "saved" de
     * Empresa y evitar cualquier posibilidad de loop con observers futuros
     * que a su vez escuchen ese evento.
     *
     * timestamps=false antes de guardar: bug real encontrado en la BD de pruebas (pedido del
     * cliente, "frescura del dato" en los reportes gerenciales). empresas.updated_at se usa en
     * EmpresasEstancadasWidget/GerenciaMetrics como "hace cuanto la empresa actualizo su
     * perfil" - un dato que la Camara necesita para saber si una afiliada dejo de mantener su
     * informacion al dia. Sin esto, CUALQUIER save() (incluso saveQuietly()) toca updated_at
     * automaticamente si el valor de completion_percentage cambia, y este metodo es EXACTAMENTE
     * eso: un recalculo interno de cache, no una edicion real de la empresa. El caso mas grave ya
     * ocurrido: el backfill unico de la migracion 2026_09_01_130000 (columna nace en 0 para todas
     * las filas existentes) hizo que TODAS las empresas mostraran completion_percentage real
     * distinto de 0 la primera vez que corrio - eso SI disparo un cambio real de atributo, y
     * updated_at de las 402 empresas existentes quedo pisado con la fecha de ese backfill
     * (verificado: los 402 registros cayeron en una ventana de ~4 minutos), perdiendo el
     * historial real de cuando cada una edito su perfil de verdad. Esto no revierte ese dano ya
     * hecho (el valor original no se puede recuperar desde la app), pero evita que se repita en
     * cada recalculo periodico (empresas:refresh-completion cada 15 min, o cualquier attach/
     * detach de servicios/contactos) de aca en adelante.
     */
    public function refreshCompletionPercentage(): void
    {
        $fresh = static::query()->withCompletionData()->find($this->id);

        if (! $fresh) {
            return;
        }

        // Asignacion directa de atributo (NO updateQuietly(['completion_percentage' => ...])):
        // "completion_percentage" a proposito no esta en $fillable (es un campo interno
        // calculado, no debe poder llegar por mass-assignment desde un form/request), asi que
        // pasarlo por un array de update() lo descartaria en silencio - bug real encontrado y
        // corregido durante la verificacion de este mismo cambio (updateQuietly() devolvia
        // true pero no persistia nada).
        $fresh->timestamps = false;
        $fresh->completion_percentage = $fresh->completionPercentage();
        $fresh->saveQuietly();
    }

    /**
     * Borra la empresa y todo lo que depende exclusivamente de ella. Las FK de
     * assets/management/experiences/presences/sustainabilities/contact_empresa/
     * chamber_empresa/empresa_sector_service/empresa_user no tienen
     * cascadeOnDelete (ver migraciones), asi que MySQL bloquea el borrado si no
     * se limpian antes. Los registros hasMany/hasOne son exclusivos de la
     * empresa y se borran; las relaciones belongsToMany a catalogos
     * compartidos (Chamber, Service/Sector, User) solo se desvinculan
     * (detach), nunca se borran esas entidades. Contact no es un catalogo
     * real compartido, asi que se desvincula y luego se borran los que
     * quedaron sin ninguna empresa asociada.
     */
    public function deleteWithDependencies(): void
    {
        DB::transaction(function () {
            $this->assets()->delete();
            $this->management()->delete();
            $this->experiences()->delete();
            $this->presence()->delete();
            $this->sustainabilities()->delete();

            $contactIds = $this->contacts()->pluck('contacts.id')->all();
            $this->contacts()->detach();
            Contact::whereIn('id', $contactIds)->whereDoesntHave('empresas')->delete();

            $this->chambers()->detach();
            $this->services()->detach(); // limpia empresa_sector_service (cubre tambien sectors())
            $this->users()->detach();

            $this->delete(); // empresa_module_status cae solo via FK cascadeOnDelete
        });
    }
}
