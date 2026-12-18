<?php

namespace Tests\Unit;

use App\Filament\Support\EmpresaProfileFields;
use Tests\TestCase;

/**
 * TASK-0038, port de TASK-0037 (`main` `7948982`). Regresión (producción, 2026-12-17): «Otros» no tenía límite en el formulario y su columna era
 * VARCHAR(20). Un enlace de WhatsApp de 53 caracteres hizo fallar el UPDATE en MySQL estricto (1406 «Data too
 * long», error 500). Las redes sociales tenían una máscara de 20 caracteres que cortaba los enlaces sin avisar
 * («https://www.linkedin»).
 *
 * Los campos de enlaces deben aceptar hasta 255 (el ancho de la columna tras la migración de TASK-0037), sin
 * máscara, y el nombre debe limitarse a los 100 de su columna.
 */
class EmpresaProfileFieldsTest extends TestCase
{
    private const LINKS = [
        'linkedin_profile',
        'twitter_profile',
        'instagram_profile',
        'facebook_profile',
        'youtube_profile',
        'otros_profile',
    ];

    public function test_the_six_link_columns_are_covered(): void
    {
        $this->assertSame(self::LINKS, EmpresaProfileFields::LINK_COLUMNS);
    }

    public function test_link_fields_accept_a_full_url_up_to_the_column_width(): void
    {
        foreach (self::LINKS as $column) {
            $field = EmpresaProfileFields::link($column, 'Etiqueta');

            $this->assertSame($column, $field->getName());
            $this->assertSame(255, $field->getMaxLength(), $column);
            $this->assertNull($field->getMask(), "{$column} no debe cortar el enlace con una máscara");
        }

        // El enlace del reporte (53 caracteres) cabe.
        $this->assertLessThanOrEqual(255, mb_strlen('https://whatsapp.com/channel/0029Vb9AVKZAInPoIh7xCI0c'));
    }

    public function test_company_name_limit_matches_its_column(): void
    {
        $this->assertSame(100, EmpresaProfileFields::NAME_MAX_LENGTH);
    }
}
