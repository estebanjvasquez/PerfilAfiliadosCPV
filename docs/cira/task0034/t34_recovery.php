<?php
// TASK-0034 ciclo 2, B-05/B-06: recuperación por correo y por RIF en el CLON, con usuarios ficticios
// (transacción revertida) y un buzón ficticio (Mailpit en la red interna). No imprime enlaces ni tokens.
require 'vendor/autoload.php';
$app = require 'bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Empresa;
use App\Models\User;
use App\Support\Auth\AccountRecovery;
use Filament\Facades\Filament;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;

if (! str_starts_with((string) DB::connection()->getConfig('host'), 't34clone-')) { echo "ABORT: not the clone\n"; exit(1); }
echo 'mail transport=' . config('mail.mailers.' . config('mail.default') . '.transport') . ' host=' . config('mail.mailers.smtp.host') . "\n";

$mailpit = getenv('MAILPIT_API');
$inbox = function () use ($mailpit): array {
    $j = json_decode((string) file_get_contents("$mailpit/api/v1/messages"), true);
    return $j['messages'] ?? [];
};
$body = fn (string $id) => json_decode((string) file_get_contents("$mailpit/api/v1/message/$id"), true);
$clear = fn () => file_get_contents("$mailpit/api/v1/messages", false, stream_context_create(['http' => ['method' => 'DELETE']]));

Filament::setCurrentPanel(Filament::getPanel('admin'));
$broker = Password::broker(Filament::getPanel('admin')->getAuthPasswordBroker());

DB::beginTransaction();
try {
    $clear();
    $u = User::forceCreate(['name' => 'ZZZ T34 Afiliado', 'email' => 'zzz-t34-afiliado@example.invalid', 'password' => bcrypt('Inicial-1234'), 'email_verified_at' => now()]);
    $u->assignRole(Spatie\Permission\Models\Role::findOrCreate((string) config('account_recovery.affiliate_role'), 'web'));
    $staff = User::forceCreate(['name' => 'ZZZ T34 Interno', 'email' => 'zzz-t34-interno@example.invalid', 'password' => bcrypt('Inicial-1234'), 'email_verified_at' => now()]);
    $staff->assignRole(Spatie\Permission\Models\Role::findOrCreate('zzz_t34_interno', 'web'));
    auth()->setUser($u);
    $rif = 'J' . random_int(100000000, 999999999);
    Empresa::create(['rif' => $rif, 'name' => 'ZZZ T34 EMPRESA FICTICIA', 'phone' => '+58-212-5551234']);
    Empresa::where('rif', $rif)->first()->users()->attach($staff->id);
    auth()->logout();
    echo 'empresa ficticia vinculada=' . ($u->empresas()->count()) . "\n";

    // B-05: correo existente, correo desconocido.
    AccountRecovery::sendByEmail('ZZZ-T34-AFILIADO@example.invalid ');
    AccountRecovery::sendByEmail('zzz-t34-noexiste@example.invalid');
    usleep(500000);
    $msgs = $inbox();
    echo 'B-05 mensajes=' . count($msgs) . ' destinatarios=' . implode(',', array_map(fn ($m) => $m['To'][0]['Address'], $msgs)) . "\n";
    $full = $body($msgs[0]['ID']);
    preg_match_all('#https?://[^\s"<>]+#', html_entity_decode((string) ($full['HTML'] ?? '') . ' ' . (string) ($full['Text'] ?? '')), $all); $m = [current(array_filter($all[0], fn ($x) => str_contains($x, 'token') || str_contains($x, 'reset'))) ?: '']; echo 'B-05 enlaces en el correo=' . count(array_unique($all[0])) . "\n";
    $url = html_entity_decode($m[0] ?? '');
    echo 'B-05 enlace host=' . parse_url($url, PHP_URL_HOST) . ' ruta=' . preg_replace('#/[^/]{30,}#', '/<token>', (string) parse_url($url, PHP_URL_PATH)) . ' params=' . implode(',', array_keys((function () use ($url) { parse_str((string) parse_url($url, PHP_URL_QUERY), $o); return $o; })())) . "\n";
    parse_str((string) parse_url($url, PHP_URL_QUERY), $q);
    $token = $q['token'] ?? basename((string) parse_url($url, PHP_URL_PATH));
    $reset = fn () => $broker->reset(['email' => $u->email, 'password' => 'Nueva-Clave-5678', 'password_confirmation' => 'Nueva-Clave-5678', 'token' => $token],
        fn ($user, $p) => $user->forceFill(['password' => bcrypt($p)])->save());
    echo 'B-05 primer uso=' . $reset() . ' segundo uso=' . $reset() . "\n";
    echo 'B-05 contraseña nueva válida=' . (Hash::check('Nueva-Clave-5678', $u->fresh()->password) ? 'sí' : 'no') . "\n";

    // B-06: por RIF (el cupo de tokens recientes se libera borrando el token del usuario, solo en el clon).
    DB::table(config('auth.passwords.users.table', 'password_resets'))->where('email', $u->email)->delete();
    $clear();
    AccountRecovery::sendByRif(AccountRecovery::normalizeRif($rif));
    AccountRecovery::sendByRif(AccountRecovery::normalizeRif('J000000001'));
    usleep(500000);
    $msgs = $inbox();
    echo 'B-06 mensajes=' . count($msgs) . ' destinatarios=' . implode(',', array_map(fn ($m) => $m['To'][0]['Address'], $msgs)) . "\n";
    $text = $msgs ? ($body($msgs[0]['ID'])['Text'] ?? '') : '';
    echo 'B-06 el correo menciona el RIF=' . (str_contains($text, $rif) || str_contains($text, substr($rif, 1)) ? 'sí' : 'no') . "\n";
} finally {
    DB::rollBack();
    $clear();
}
echo 'ficticios tras rollback=' . DB::table('users')->where('email', 'like', 'zzz-t34-%')->count() . ' empresas=' . DB::table('empresas')->where('name', 'like', 'ZZZ T34%')->count() . "\n";
