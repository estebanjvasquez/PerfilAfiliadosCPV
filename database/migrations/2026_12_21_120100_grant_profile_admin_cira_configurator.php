<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * TASK-0041 (2026-12-21): permiso para usar el configurador del buscador (perfil de prueba de CIRA), dado al rol
 * «administrador_perfil». El super admin ya lo tiene por su rol. `down()` solo quita lo que creó.
 */
return new class extends Migration
{
    public function up(): void
    {
        $permission = Permission::findOrCreate('configure_cira_search', 'web');
        Role::findOrCreate('administrador_perfil', 'web')->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $permission = Permission::query()->where('name', 'configure_cira_search')->where('guard_name', 'web')->first();
        if ($permission) {
            Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->first()?->revokePermissionTo($permission);
            if ($permission->roles()->count() === 0 && $permission->users()->count() === 0) {
                $permission->delete();
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
