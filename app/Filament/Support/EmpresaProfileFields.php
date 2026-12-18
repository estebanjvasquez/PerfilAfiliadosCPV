<?php

namespace App\Filament\Support;

use Filament\Forms\Components\TextInput;

/**
 * Campos de la empresa cuyo límite debe coincidir con el ancho de su columna (TASK-0037).
 *
 * Antes, «Otros» no tenía límite en el formulario y su columna era VARCHAR(20): un enlace más largo hacía
 * fallar el UPDATE (MySQL estricto: 1406 «Data too long»; PostgreSQL: «value too long for type character
 * varying(20)»), con error 500 para el usuario. Port a staging en TASK-0038. Las redes sociales
 * tenían una máscara de 20 caracteres que cortaba los enlaces sin avisar. La migración
 * 2026_12_17_000001_widen_empresas_profile_link_columns ensancha las seis columnas a VARCHAR(255).
 */
class EmpresaProfileFields
{
    public const LINK_COLUMNS = [
        'linkedin_profile',
        'twitter_profile',
        'instagram_profile',
        'facebook_profile',
        'youtube_profile',
        'otros_profile',
    ];

    /** Ancho de las columnas de enlaces de `empresas` tras la migración de TASK-0037. */
    public const LINK_MAX_LENGTH = 255;

    /** Ancho de `empresas.name`. */
    public const NAME_MAX_LENGTH = 100;

    public static function link(string $column, ?string $label = null): TextInput
    {
        $field = TextInput::make($column)->maxLength(self::LINK_MAX_LENGTH);

        return $label === null ? $field : $field->label($label);
    }
}
