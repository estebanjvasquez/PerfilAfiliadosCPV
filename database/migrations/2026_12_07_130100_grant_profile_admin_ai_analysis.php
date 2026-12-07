<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Fase 2 (2026-12-07): permiso para pedir el análisis con IA de una búsqueda desde el panel, dado al rol
 * «administrador_perfil». El super admin ya lo tiene por su rol. `down()` solo quita lo que creó.
 */
return new class extends Migration
{
    public function up(): void
    {
        $permission = Permission::findOrCreate('analyze_cira_search_ai', 'web');
        Role::findOrCreate('administrador_perfil', 'web')->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $permission = Permission::query()->where('name', 'analyze_cira_search_ai')->where('guard_name', 'web')->first();
        if ($permission) {
            Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->first()?->revokePermissionTo($permission);
            if ($permission->roles()->count() === 0 && $permission->users()->count() === 0) {
                $permission->delete();
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
