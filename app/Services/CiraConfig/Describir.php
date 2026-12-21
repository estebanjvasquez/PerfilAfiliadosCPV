<?php

namespace App\Services\CiraConfig;

/** TASK-0041: cada cambio del configurador en una frase que la persona entiende antes de aprobar. */
final class Describir
{
    /** @param  array<string, string>  $nombres  id de registro o region:clave => nombre */
    public static function cambio(array $c, array $nombres = []): string
    {
        $lugar = fn (string $id) => ($nombres[$id] ?? $id).(str_starts_with($id, 'region:') ? ' (región)' : '');
        $lista = fn (array $xs) => implode(', ', array_map(fn ($x) => '«'.$x.'»', $xs));
        $d = $c['datos'] ?? [];

        return match ($c['tipo']) {
            'fuente' => ($c['encendida'] ? 'Encender' : 'Apagar').' la fuente «'.Fuentes::nombre($c['fuente']).'».',
            'peso' => $c['peso'] === null
                ? 'Devolver la fuente «'.Fuentes::nombre($c['fuente']).'» a su peso por omisión ('.Fuentes::pesoOmision($c['fuente']).').'
                : 'Dar a la fuente «'.Fuentes::nombre($c['fuente']).'» el peso '.$c['peso'].' (por omisión '.Fuentes::pesoOmision($c['fuente']).').',
            'sede_region' => $c['activa']
                ? 'En las regiones, contar también las empresas con sede en sus estados (marcadas aparte).'
                : 'En las regiones, contar solo las empresas con trabajos documentados allí (no la sede).',
            'quitar' => 'Quitar el ajuste n.º '.$c['ajuste_id'].(isset($c['resumen']) ? ': '.$c['resumen'] : '.'),
            'agregar' => match ($c['ajuste']) {
                'alias' => 'Leer «'.$d['frase'].'» como '.$lugar($d['destino']).' ('.['consulta' => 'solo en la pregunta', 'texto' => 'solo en las experiencias', 'ambos' => 'en la pregunta y en las experiencias'][$d['uso']].').',
                'complemento' => 'Contar como trabajo en '.$lugar($d['destino']).' las experiencias que mencionan «'.$d['frase'].'».',
                'excluir' => 'No leer nunca «'.$d['frase'].'» como un lugar.',
                'modo' => $d['modo'] === 'nombre'
                    ? 'Reconocer '.$lugar($d['destino']).' por su nombre solo.'
                    : 'Reconocer '.$lugar($d['destino']).' solo con una palabra de contexto («campo», «bloque»…).',
                'registro' => 'Agregar '.mb_strtolower($d['tipo']).' «'.$d['nombre'].'» en la región '.($nombres['region:'.$d['region']] ?? $d['region']).' ('.implode(', ', $d['estados']).')'.($d['alias'] ? ', también escrito '.$lista($d['alias']) : '').'.',
                'region' => 'Agregar la región «'.$d['nombre'].'» (se reconoce por '.$lista($d['consulta']).')'.($d['estados'] ? ', con sede en '.implode(', ', $d['estados']) : '').'.',
                'estados_sede' => $d['estados']
                    ? 'En la región '.($nombres['region:'.$d['region']] ?? $d['region']).', contar la sede en: '.implode(', ', $d['estados']).'.'
                    : 'En la región '.($nombres['region:'.$d['region']] ?? $d['region']).', no contar la sede en ningún estado.',
                'desactivar' => 'Dejar de reconocer '.$lugar($d['destino']).'.',
                'equivalente' => 'Cuando la pregunta diga «'.$d['frase'].'», buscar también '.$lista($d['equivalentes']).'.',
                'categoria' => 'Llevar «'.$d['frase'].'» a las categorías CPV '.implode(', ', $d['codigos']).'.',
                'regla' => 'Regla para el agente de CIRA Test: «'.$d['texto'].'»',
                default => 'Ajuste '.$c['ajuste'].'.',
            },
            default => 'Cambio '.$c['tipo'].'.',
        };
    }

    /** Un ajuste vigente (de la base) en una frase. */
    public static function ajuste(array $a, array $nombres = []): string
    {
        return self::cambio(['tipo' => 'agregar', 'area' => $a['area'], 'ajuste' => $a['tipo'], 'datos' => $a['datos']], $nombres);
    }
}
