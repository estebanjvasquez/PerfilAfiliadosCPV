<?php

namespace App\Policies;

use App\Models\User;
use App\Services\CiraEvaluation\CiraEvaluationService;
use Illuminate\Database\Eloquent\Model;

/**
 * Panel de búsquedas de CIRA (2026-12-07): solo lectura y solo para el rol privilegiado, igual que el módulo de
 * evaluación (CiraEvaluationPanelPolicy). El registro lo escribe el flujo de CIRA; desde el panel no se crea, edita ni
 * borra nada.
 */
class CiraSearchLogPanelPolicy
{
    public function viewAny(User $user): bool
    {
        return CiraEvaluationService::isPanelUser($user);
    }

    public function view(User $user, Model $record): bool
    {
        return CiraEvaluationService::isPanelUser($user);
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
