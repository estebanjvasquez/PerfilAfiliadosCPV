<?php

use Illuminate\Database\Migrations\Migration;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * 2026-12-07, autorizado por el propietario: rol «administrador_perfil» para la persona que administra el Perfil de
 * Afiliados. Solo recibe el permiso del panel de búsquedas de CIRA (listado, detalle y comportamiento, en solo lectura).
 * No administra usuarios ni roles, y no ve el módulo de evaluación. No se asigna a ningún usuario: lo hace el super admin.
 */
return new class extends Migration
{
    public const ROLE = 'administrador_perfil';

    public const PERMISSION = 'view_cira_search_panel';

    public function up(): void
    {
        $permission = Permission::findOrCreate(self::PERMISSION, 'web');
        $role = Role::findOrCreate(self::ROLE, 'web');
        $role->givePermissionTo($permission);
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        $role = Role::query()->where('name', self::ROLE)->where('guard_name', 'web')->first();
        if ($role !== null && $role->users()->count() === 0) {
            $role->delete();
        }
        $permission = Permission::query()->where('name', self::PERMISSION)->where('guard_name', 'web')->first();
        if ($permission !== null && $permission->roles()->count() === 0 && $permission->users()->count() === 0) {
            $permission->delete();
        }
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
