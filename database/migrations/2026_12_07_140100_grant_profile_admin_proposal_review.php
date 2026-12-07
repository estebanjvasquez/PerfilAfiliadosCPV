<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Fase 2 (2026-12-07): permiso para aprobar o rechazar las propuestas de la IA, dado al rol
 * «administrador_perfil». El super admin ya lo tiene por su rol. `down()` solo quita lo que creó.
 */
return new class extends Migration
{
    public function up(): void
    {
        $permission = Permission::findOrCreate('review_cira_ai_proposals', 'web');
        Role::findOrCreate('administrador_perfil', 'web')->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $permission = Permission::query()->where('name', 'review_cira_ai_proposals')->where('guard_name', 'web')->first();
        if ($permission) {
            Role::query()->where('name', 'administrador_perfil')->where('guard_name', 'web')->first()?->revokePermissionTo($permission);
            if ($permission->roles()->count() === 0 && $permission->users()->count() === 0) {
                $permission->delete();
            }
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
