<?php

namespace App\Policies;

use App\Models\User;
use App\Filament\Resources\CiraSearchLogResource;
use Illuminate\Database\Eloquent\Model;

/**
 * Panel de búsquedas de CIRA (2026-12-07): solo lectura, para el rol privilegiado y para el rol «administrador_perfil»
 * (permiso view_cira_search_panel). El registro lo escribe el flujo de CIRA; desde el panel no se crea, edita ni
 * borra nada.
 */
class CiraSearchLogPanelPolicy
{
    public function viewAny(User $user): bool
    {
        return CiraSearchLogResource::canUsePanel($user);
    }

    public function view(User $user, Model $record): bool
    {
        return CiraSearchLogResource::canUsePanel($user);
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, Model $record): bool
    {
        return false;
    }

    public function delete(User $user, Model $record): bool
    {
        return false;
    }

    public function deleteAny(User $user): bool
    {
        return false;
    }

    public function forceDelete(User $user, Model $record): bool
    {
        return false;
    }

    public function forceDeleteAny(User $user): bool
    {
        return false;
    }

    public function restore(User $user, Model $record): bool
    {
        return false;
    }

    public function restoreAny(User $user): bool
    {
        return false;
    }
}
