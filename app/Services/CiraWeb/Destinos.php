<?php

namespace App\Services\CiraWeb;

/** TASK-0048: a qué IP se conecta un dominio. Solo direcciones públicas de internet; si una sola no lo es, se rechaza. */
class Destinos
{
    /** @return string la IP pública a la que hay que conectarse (la conexión queda fijada a ella) */
    public function ipPublica(string $host): string
    {
        $ips = $this->resolver($host);
        if ($ips === []) {
            throw new FalloDeRed("no se encontró el dominio {$host}");
        }
        foreach ($ips as $ip) {
            if (! self::esPublica($ip)) {
                throw new DestinoNoPermitido("el dominio {$host} apunta a una dirección interna");
            }
        }

        return $ips[0];
    }

    public static function esPublica(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE | FILTER_FLAG_GLOBAL_RANGE) !== false
            && (int) explode('.', $ip)[0] < 224
            && ! str_starts_with($ip, '192.88.99.');
    }

    /** @return list<string> */
    protected function resolver(string $host): array
    {
        return gethostbynamel($host.'.') ?: [];
    }
}
