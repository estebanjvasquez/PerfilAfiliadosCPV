<?php

namespace App\Providers;

use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;
use Illuminate\Support\Facades\Gate;

class AuthServiceProvider extends ServiceProvider
{
    /**
     * The model to policy mappings for the application.
     *
     * @var array<class-string, class-string>
     */
    protected $policies = [
        'Spatie\Permission\Models\Role' => 'App\Policies\RolePolicy',
        // TASK-0010C: explícita para no depender del descubrimiento automático en algo que protege
        // datos de otras empresas.
        'App\Models\TaxonomyCategoryRequest' => 'App\Policies\TaxonomyCategoryRequestPolicy',
        // TASK-0027: internal panel of the CIRA evaluation, privileged role only.
        'App\Models\Cira\CiraEvalCampaign' => 'App\Policies\CiraEvaluationPanelPolicy',
        'App\Models\Cira\CiraEvalInvitation' => 'App\Policies\CiraEvaluationPanelPolicy',
        'App\Models\Cira\CiraEvaluation' => 'App\Policies\CiraEvaluationPanelPolicy',
        // 2026-12-07: panel de búsquedas de CIRA, solo lectura, rol privilegiado.
        'App\Models\Cira\CiraSearchLog' => 'App\Policies\CiraSearchLogPanelPolicy',
    ];

    /**
     * Register any authentication / authorization services.
     *
     * @return void
     */
    public function boot()
    {
        $this->registerPolicies();

        //
    }
}
