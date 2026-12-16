<?php

namespace App\Models;

use Spatie\Permission\Traits\HasRoles;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Illuminate\Support\Facades\DB;
use Filament\Models\Contracts\FilamentUser;
use Filament\Panel;


class User extends Authenticatable implements MustVerifyEmail, FilamentUser
{
    use HasApiTokens, HasFactory, Notifiable, HasRoles;
    /**
     * The attributes that are mass assignable.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'address',
        'facebook_profile',
        'instagram_profile',
        'email_verified_at',

    ];

    /**
     * TASK-0018 / SEC-03 P4 (F-SEC03-05): un buzón nuevo no hereda la verificación del anterior.
     *
     * Si el correo cambia de verdad (no solo en mayúsculas o espacios), la cuenta queda sin verificar, aunque la misma
     * edición intente fijar `email_verified_at`, y se borran los tokens de recuperación emitidos para el correo anterior.
     * El panel pide la verificación del buzón nuevo en el próximo ingreso (->emailVerification()), y mientras tanto la
     * ayuda por RIF no le escribe (AccountRecovery::eligibleForRif exige correo verificado). Si el correo no cambia, la
     * verificación se conserva. Los enlaces de verificación viejos ya no servían: llevan el hash del correo anterior.
     *
     * Orden (corrección de revisión 6819392897): los tokens se borran ANTES del UPDATE, en `updating`. Si el borrado
     * falla, la excepción corta el guardado y nada cambia; si después falla el UPDATE, solo se perdieron tokens, que se
     * pueden volver a pedir. Al revés (borrar en `updated`) un fallo dejaba el correo cambiado con los tokens del
     * anterior vivos. Dentro de una transacción, un rollback revierte las dos cosas juntas.
     *
     * Solo cubre escrituras por Eloquent. Hoy el único escritor del correo de una cuenta existente es la gestión de
     * usuarios (`UserResource` → `$record->update()`); un `DB::table('users')->update()` no pasaría por aquí.
     */
    protected static function booted(): void
    {
        static::updating(function (User $user): void {
            if (! $user->emailReallyChanges()) {
                return;
            }
            $broker = (string) config('auth.defaults.passwords');
            DB::table((string) config("auth.passwords.{$broker}.table"))
                ->where('email', (string) $user->getOriginal('email'))
                ->delete();
            $user->email_verified_at = null;
        });
    }

    /** Durante `updating`: el correo cambia a otro buzón (mayúsculas y espacios no cuentan). */
    private function emailReallyChanges(): bool
    {
        $normalize = fn ($email) => mb_strtolower(trim((string) $email));

        return $this->isDirty('email')
            && $normalize($this->getOriginal('email')) !== $normalize($this->getAttribute('email'));
    }

    public function empresas()
    {

        return $this->belongsToMany(Empresa::class, 'empresa_user');
        // ->wherePivot('empresa_id', 5);
    }

    /**
     * Filament v3 exige implementar FilamentUser::canAccessPanel(); sin esto, el panel
     * solo se permite cuando APP_ENV=local (salvaguarda propia de Filament para no dejar
     * un panel sin autorizacion explicita en un entorno real) - por eso cualquier usuario
     * autenticado recibia 403 en staging/produccion pese a loguear bien. Esto no existia
     * en Filament v2 (todo usuario autenticado podia entrar); se mantiene ese mismo
     * comportamiento aqui para no cambiar reglas de acceso como parte del upgrade.
     */
    public function canAccessPanel(Panel $panel): bool
    {
        return true;
    }

    /**
     * CPV-SEC-01 F-01 (Issue #2 `6293112309`): only a super admin may impersonate («Impersonate» in Usuarios). The
     * impersonation packages (stechstudio/filament-impersonate, lab404/laravel-impersonate) allow it to anyone when this
     * method does not exist, so seeing the user list was enough. The rules for who can open Usuarios are unchanged.
     */
    public function canImpersonate(): bool
    {
        return $this->hasRole(config('filament-shield.super_admin.name'));
    }

    public function users()
    {
        return $this->belongsToMany(User::class, 'user_id');
    }

    public function assets()
    {
        return $this->hasMany(Asset::class);
    }

    public function presences()
    {
        return $this->hasMany(Presence::class);
    }

    /**
     * CPV-VERIFICATION-FLOW-AND-COMPLETION (Issue #2 `6215451160`): el aviso de verificación lleva el enlace
     * firmado del PANEL (`filament.admin.auth.email-verification.verify`, con vencimiento
     * `auth.verification.expire`), no la ruta `verification.verify` de Laravel, que esta app no tiene.
     *
     * Es la única vía de envío. La usan el registro (App\Filament\Pages\Register), el «Pedir un nuevo enlace»
     * de la página de verificación y, si algo dispara el evento Registered de Laravel, su listener
     * SendEmailVerificationNotification.
     *
     * Sale por el transporte configurado. Con `log`, como hoy en staging, no llega a ningún buzón.
     */
    public function sendEmailVerificationNotification(): void
    {
        $notification = app(\Filament\Notifications\Auth\VerifyEmail::class);
        $notification->url = \Filament\Facades\Filament::getPanel('admin')->getVerifyEmailUrl($this);

        $this->notify($notification);
    }

    /**
     * Envía el aviso de verificación solo si la cuenta lo necesita: debe implementar MustVerifyEmail y no estar
     * verificada. Es el criterio que comparten el registro público (App\Filament\Pages\Register) y el alta manual
     * desde el panel (CreateUser, después de confirmar la transacción). Devuelve true si envió el aviso.
     */
    public function sendEmailVerificationIfPending(): bool
    {
        if (! $this instanceof \Illuminate\Contracts\Auth\MustVerifyEmail || $this->hasVerifiedEmail()) {
            return false;
        }

        $this->sendEmailVerificationNotification();

        return true;
    }

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
    ];
}
