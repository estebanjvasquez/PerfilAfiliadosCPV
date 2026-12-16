<?php

namespace App\Filament\Resources\UserResource\Pages;

use App\Filament\Resources\UserResource;
use App\Filament\Resources\UserResource\Concerns\UsesAccountWriteTransaction;
use App\Models\User;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\CreateRecord;

class CreateUser extends CreateRecord
{
    use UsesAccountWriteTransaction;

    protected static string $resource = UserResource::class;

    public function getTitle(): string
    {
        return trans('filament-user::user.resource.title.create');
    }

    // CPV-SEC-01-R2-ACCOUNT-PATH: the privileged-role grant is authorized before the sync, in the roles field's
    // saveRelationshipsUsing (UserResource::form). The account and its roles are written in one transaction, enabled
    // explicitly for this page (UsesAccountWriteTransaction; Filament's panel default is off). No after-create cleanup.

    /**
     * TASK-0034: an account created here gets ONE verification email, the same one public registration sends
     * (User::sendEmailVerificationIfPending), and only after the account transaction COMMITS. afterCommit callbacks are
     * discarded on rollback, so a failed create sends nothing. A sending failure must not turn a committed account
     * into an error page: it is reported and the admin is told to have the user ask for a new link.
     */
    protected function afterCreate(): void
    {
        $user = $this->getRecord();
        if (! $user instanceof User) {
            return;
        }

        $user->getConnection()->afterCommit(function () use ($user): void {
            try {
                $user->sendEmailVerificationIfPending();
            } catch (\Throwable $e) {
                report($e);
                Notification::make()
                    ->warning()
                    ->title('La cuenta se creó, pero no se pudo enviar el correo de verificación.')
                    ->body('El usuario puede iniciar sesión y usar «Pedir un nuevo enlace».')
                    ->persistent()
                    ->send();
            }
        });
    }
}
