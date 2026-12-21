<?php

namespace App\Services\CiraConfig;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * TASK-0041: valida y normaliza los cambios del configurador (los proponga la IA o la persona) contra el inventario del
 * Worker (registros, regiones y estados del mapa vigente) y el estado actual. Lo inválido no pasa: se explica en
 * «problemas». El Worker vuelve a validar al leer, así que esta es la primera de dos barreras.
 */
class ValidadorCambios
{
    public const AJUSTES = [
        'alias' => 'lugar', 'complemento' => 'lugar', 'excluir' => 'lugar', 'modo' => 'lugar', 'registro' => 'lugar',
        'region' => 'lugar', 'estados_sede' => 'lugar', 'desactivar' => 'lugar',
        'equivalente' => 'vocabulario', 'categoria' => 'vocabulario', 'regla' => 'regla',
    ];

    public const TIPOS_REGISTRO = ['Campo', 'Bloque', 'Refinería', 'Complejo petroquímico', 'Planta', 'Terminal', 'Instalación'];

    public const MAX_REGLAS = 25;

    public const MAX_CAMBIOS = 15;

    /** @var array<string, string> registro normalizado (id o nombre) => id */
    private array $registros = [];

    /** @var array<string, string> región normalizada (clave o nombre) => clave */
    private array $regiones = [];

    /** @var array<string, string> estado normalizado => nombre oficial */
    private array $estados = [];

    /** @var array<string, string> id de registro o region:clave => nombre legible */
    private array $nombrePorId = [];

    private int $siguienteId = 1;

    private int $reglasActivas = 0;

    /** @var list<array{area: string, tipo: string, datos: array}> */
    private array $activos = [];

    /** @var array<int, array{area: string, tipo: string, datos: array}> ajustes vigentes por id */
    private array $idsActivos = [];

    /**
     * @param  array  $inventario  respuesta de /cira-config/inventario
     * @param  array  $estado  EstadoConfig::actual()
     * @return array{0: list<array>, 1: list<string>}  cambios válidos y problemas
     */
    public function validar(array $crudos, array $inventario, array $estado): array
    {
        $this->prepararContexto($inventario, $estado);
        $cambios = [];
        $problemas = [];
        foreach (array_slice(array_values($crudos), 0, self::MAX_CAMBIOS) as $i => $crudo) {
            try {
                $c = $this->uno(is_array($crudo) ? $crudo : []);
                if ($c === null) {
                    continue;
                }
                $c['descripcion'] = Describir::cambio($c, $this->nombres());
                $c['motivo'] = Str::limit(trim((string) ($crudo['motivo'] ?? '')), 300, '…');
                $cambios[] = $c;
            } catch (\InvalidArgumentException $e) {
                $problemas[] = 'Cambio '.($i + 1).': '.$e->getMessage();
            }
        }
        if (count($crudos) > self::MAX_CAMBIOS) {
            $problemas[] = 'Se tomaron solo los primeros '.self::MAX_CAMBIOS.' cambios.';
        }

        return [$cambios, $problemas];
    }

    private function prepararContexto(array $inventario, array $estado): void
    {
        $this->registros = [];
        $this->nombrePorId = [];
        foreach ($inventario['mapa']['registros'] ?? [] as $r) {
            $this->nombrePorId[$r['id']] = (string) $r['nombre'];
            $this->registros[self::n($r['id'])] = $r['id'];
            $this->registros[self::n($r['nombre'])] ??= $r['id'];
            if (preg_match('/^T41-(\d+)$/', (string) $r['id'], $m)) {
                $this->siguienteId = max($this->siguienteId, (int) $m[1] + 1);
            }
        }
        $this->regiones = [];
        foreach ($inventario['mapa']['regiones'] ?? [] as $r) {
            $clave = Str::after((string) $r['id'], 'region:');
            $this->nombrePorId['region:'.$clave] = (string) $r['nombre'];
            $this->regiones[self::n($clave)] = $clave;
            $this->regiones[self::n($r['id'])] = $clave;
            $this->regiones[self::n($r['nombre'])] ??= $clave;
        }
        $this->estados = [];
        foreach ($inventario['estados'] ?? [] as $e) {
            $this->estados[self::n($e)] = $e;
        }
        $this->activos = [];
        $this->idsActivos = [];
        $this->reglasActivas = 0;
        foreach ($estado['ajustes'] ?? [] as $a) {
            $this->activos[] = ['area' => $a['area'], 'tipo' => $a['tipo'], 'datos' => $a['datos']];
            if ($a['id'] !== null) {
                $this->idsActivos[(int) $a['id']] = ['area' => $a['area'], 'tipo' => $a['tipo'], 'datos' => $a['datos']];
            }
            if ($a['area'] === 'regla') {
                $this->reglasActivas++;
            }
            if ($a['tipo'] === 'registro' && preg_match('/^T41-(\d+)$/', (string) ($a['datos']['id'] ?? ''), $m)) {
                $this->siguienteId = max($this->siguienteId, (int) $m[1] + 1);
            }
        }
    }

    private function uno(array $c): ?array
    {
        $tipo = (string) ($c['tipo'] ?? '');

        return match ($tipo) {
            'fuente' => ['tipo' => 'fuente', 'fuente' => $this->fuente($c['fuente'] ?? null), 'encendida' => $this->interruptor($c['encendida'] ?? $c['valor'] ?? null)],
            'peso' => ['tipo' => 'peso', 'fuente' => $this->fuente($c['fuente'] ?? null), 'peso' => $this->peso($c['peso'] ?? $c['valor'] ?? null)],
            'sede_region' => ['tipo' => 'sede_region', 'activa' => $this->interruptor($c['activa'] ?? $c['valor'] ?? null)],
            'quitar' => $this->quitar($c),
            'agregar' => $this->agregar($c),
            default => throw new \InvalidArgumentException('tipo de cambio desconocido.'),
        };
    }

    private function quitar(array $c): array
    {
        $id = (int) ($c['ajuste_id'] ?? 0);
        if (! isset($this->idsActivos[$id])) {
            throw new \InvalidArgumentException("no hay un ajuste activo con id {$id}.");
        }
        $ajuste = $this->idsActivos[$id];
        unset($this->idsActivos[$id]);
        if ($ajuste['area'] === 'regla') {
            $this->reglasActivas--;
        }

        return ['tipo' => 'quitar', 'ajuste_id' => $id, 'area' => $ajuste['area'], 'resumen' => Describir::ajuste($ajuste, $this->nombrePorId)];
    }

    private function agregar(array $c): array
    {
        $ajuste = (string) ($c['ajuste'] ?? '');
        if (! isset(self::AJUSTES[$ajuste])) {
            throw new \InvalidArgumentException('tipo de ajuste desconocido.');
        }
        $datos = $c['datos'] ?? null;
        if (is_string($c['datos_json'] ?? null)) {
            $datos = json_decode($c['datos_json'], true);
        }
        if (! is_array($datos)) {
            throw new \InvalidArgumentException('faltan los datos del ajuste.');
        }
        $datos = match ($ajuste) {
            'alias' => ['destino' => $this->destino($datos['destino'] ?? null), 'frase' => $this->texto($datos['frase'] ?? null, 80, 'frase'), 'uso' => $this->opcion($datos['uso'] ?? 'ambos', ['consulta', 'texto', 'ambos'], 'uso')],
            'complemento' => ['destino' => $this->destino($datos['destino'] ?? null), 'frase' => $this->texto($datos['frase'] ?? null, 80, 'frase')],
            'excluir' => ['frase' => $this->texto($datos['frase'] ?? null, 80, 'frase')],
            'modo' => ['destino' => $this->destino($datos['destino'] ?? null, soloRegistros: true), 'modo' => $this->opcion($datos['modo'] ?? null, ['nombre', 'contexto'], 'modo')],
            'registro' => $this->registro($datos),
            'region' => $this->region($datos),
            'estados_sede' => ['region' => $this->claveRegion($datos['region'] ?? null), 'estados' => $this->listaEstados($datos['estados'] ?? [], vacia: true)],
            'desactivar' => ['destino' => $this->destino($datos['destino'] ?? null, soloRegistros: true)],
            'equivalente' => ['frase' => $this->texto($datos['frase'] ?? null, 80, 'frase'), 'equivalentes' => $this->frases($datos['equivalentes'] ?? [], 5, 'equivalentes', min: 1)],
            'categoria' => ['frase' => $this->texto($datos['frase'] ?? null, 80, 'frase'), 'codigos' => $this->codigos($datos['codigos'] ?? [])],
            'regla' => ['texto' => $this->regla($datos['texto'] ?? null)],
        };
        $area = self::AJUSTES[$ajuste];
        foreach ($this->activos as $a) {
            if ($a['tipo'] === $ajuste && $a['datos'] == $datos) {
                throw new \InvalidArgumentException('ese ajuste ya está activo.');
            }
        }
        $this->activos[] = ['area' => $area, 'tipo' => $ajuste, 'datos' => $datos];

        return ['tipo' => 'agregar', 'area' => $area, 'ajuste' => $ajuste, 'datos' => $datos];
    }

    private function registro(array $d): array
    {
        $id = 'T41-'.$this->siguienteId++;
        $nombre = $this->texto($d['nombre'] ?? null, 80, 'nombre');
        if (isset($this->registros[self::n($nombre)])) {
            throw new \InvalidArgumentException("ya existe un lugar llamado «{$nombre}».");
        }
        $registro = [
            'id' => $id,
            'region' => $this->claveRegion($d['region'] ?? null),
            'estados' => $this->listaEstados($d['estados'] ?? []),
            'tipo' => $this->opcion($d['tipo'] ?? 'Campo', self::TIPOS_REGISTRO, 'tipo'),
            'nombre' => $nombre,
            'alias' => $this->frases($d['alias'] ?? [], 30, 'alias'),
            'contexto' => Str::limit(trim((string) ($d['contexto'] ?? '')), 200, ''),
            'modo' => $this->opcion($d['modo'] ?? 'nombre', ['nombre', 'contexto'], 'modo'),
        ];
        $this->registros[self::n($id)] = $id;
        $this->registros[self::n($nombre)] = $id;
        $this->nombrePorId[$id] = $nombre;

        return $registro;
    }

    private function region(array $d): array
    {
        $clave = $this->texto($d['clave'] ?? ($d['nombre'] ?? null), 40, 'clave');
        if (! preg_match('/^[\p{L}\p{N} .\-]{1,40}$/u', $clave)) {
            throw new \InvalidArgumentException('la clave de la región solo admite letras, números, espacios, punto y guion.');
        }
        if (isset($this->regiones[self::n($clave)])) {
            throw new \InvalidArgumentException("la región «{$clave}» ya existe.");
        }
        $region = [
            'clave' => $clave,
            'nombre' => $this->texto($d['nombre'] ?? $clave, 80, 'nombre'),
            'consulta' => $this->frases($d['consulta'] ?? [], 30, 'consulta', min: 1),
            'frases' => $this->frases($d['frases'] ?? [], 30, 'frases'),
            'estados' => $this->listaEstados($d['estados'] ?? [], vacia: true),
        ];
        $this->regiones[self::n($clave)] = $clave;
        $this->regiones[self::n('region:'.$clave)] = $clave;
        $this->nombrePorId['region:'.$clave] = $region['nombre'];

        return $region;
    }

    private function fuente(mixed $f): string
    {
        $f = (string) $f;
        if (! Fuentes::existe($f)) {
            throw new \InvalidArgumentException("la fuente «{$f}» no existe.");
        }

        return $f;
    }

    private function interruptor(mixed $v): bool
    {
        if (is_bool($v)) {
            return $v;
        }

        return match (Str::lower(trim((string) $v))) {
            'on', 'si', 'sí', 'true', '1', 'encender', 'encendida', 'activar', 'activa' => true,
            'off', 'no', 'false', '0', 'apagar', 'apagada', 'desactivar', 'inactiva' => false,
            default => throw new \InvalidArgumentException('valor de interruptor no válido.'),
        };
    }

    private function peso(mixed $v): ?float
    {
        if ($v === null || in_array(Str::lower(trim((string) $v)), ['', 'omision', 'omisión', 'default'], true)) {
            return null;
        }
        if (! is_numeric($v) || (float) $v < 0 || (float) $v > 10) {
            throw new \InvalidArgumentException('el peso debe ser un número entre 0 y 10.');
        }

        return round((float) $v, 2);
    }

    private function destino(mixed $d, bool $soloRegistros = false): string
    {
        $k = self::n((string) $d);
        if (isset($this->registros[$k])) {
            return $this->registros[$k];
        }
        if (! $soloRegistros && isset($this->regiones[$k])) {
            return 'region:'.$this->regiones[$k];
        }
        throw new \InvalidArgumentException('«'.Str::limit((string) $d, 60).'» no es '.($soloRegistros ? 'un campo o instalación' : 'un lugar').' del mapa.');
    }

    private function claveRegion(mixed $r): string
    {
        $k = self::n((string) $r);
        if (! isset($this->regiones[$k])) {
            throw new \InvalidArgumentException('«'.Str::limit((string) $r, 60).'» no es una región del mapa.');
        }

        return $this->regiones[$k];
    }

    private function listaEstados(mixed $lista, bool $vacia = false): array
    {
        $out = [];
        foreach (is_array($lista) ? $lista : [] as $e) {
            $nombre = $this->estados[self::n((string) $e)] ?? null;
            if ($nombre === null) {
                throw new \InvalidArgumentException('«'.Str::limit((string) $e, 40).'» no es un estado de Venezuela.');
            }
            $out[$nombre] = $nombre;
        }
        if (! $vacia && ! $out) {
            throw new \InvalidArgumentException('falta al menos un estado.');
        }

        return array_values($out);
    }

    private function codigos(mixed $lista): array
    {
        $codigos = array_values(array_unique(array_filter(array_map(fn ($c) => trim((string) $c), is_array($lista) ? $lista : []))));
        if (! $codigos || count($codigos) > 10) {
            throw new \InvalidArgumentException('indique entre 1 y 10 códigos CPV.');
        }
        $existen = DB::connection('pgsql')->table('taxonomy_categories')->whereIn('code', $codigos)->where('is_active', true)->pluck('code')->all();
        $faltan = array_diff($codigos, $existen);
        if ($faltan) {
            throw new \InvalidArgumentException('códigos CPV inexistentes o inactivos: '.implode(', ', $faltan).'.');
        }

        return $codigos;
    }

    private function regla(mixed $t): string
    {
        $texto = $this->texto($t, 400, 'texto');
        if (++$this->reglasActivas > self::MAX_REGLAS) {
            throw new \InvalidArgumentException('se alcanzó el máximo de '.self::MAX_REGLAS.' reglas activas; quite alguna primero.');
        }

        return $texto;
    }

    private function frases(mixed $lista, int $max, string $campo, int $min = 0): array
    {
        $out = [];
        foreach (is_array($lista) ? $lista : [] as $f) {
            $f = $this->texto($f, 80, $campo);
            $out[self::n($f)] = $f;
        }
        if (count($out) < $min || count($out) > $max) {
            throw new \InvalidArgumentException("«{$campo}» admite entre {$min} y {$max} frases.");
        }

        return array_values($out);
    }

    private function texto(mixed $t, int $max, string $campo): string
    {
        $t = trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string) $t) ?? '');
        if ($t === '' || mb_strlen($t) > $max) {
            throw new \InvalidArgumentException("«{$campo}» debe tener entre 1 y {$max} caracteres.");
        }

        return $t;
    }

    private function opcion(mixed $v, array $opciones, string $campo): string
    {
        foreach ($opciones as $o) {
            if (self::n((string) $v) === self::n($o)) {
                return $o;
            }
        }
        throw new \InvalidArgumentException("«{$campo}» no admite «".Str::limit((string) $v, 30).'».');
    }

    /** Nombres legibles para las descripciones: id de registro o region:clave => nombre. */
    private function nombres(): array
    {
        return $this->nombrePorId;
    }

    /** Minúsculas, sin tildes, espacios simples. */
    public static function n(string $s): string
    {
        return trim(preg_replace('/\s+/', ' ', Str::lower(Str::ascii($s))) ?? '');
    }
}
