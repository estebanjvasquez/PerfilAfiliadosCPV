<?php

namespace Tests\Unit;

use App\Filament\Resources\EmpresaResource\RelationManagers\ExperiencesRelationManager;
use App\Models\Empresa;
use Tests\TestCase;

/**
 * Regresión: las filas de «Experiencia relevante» son virtuales y su clave es el UUID de la entrada
 * de `exp_year`. Si getKey() la convierte a entero («590067ab-…» → 590067, «e1…» → 0), las acciones
 * editar/eliminar reciben una clave que no existe en `exp_year`: eliminar no borra nada (sin error)
 * y editar agrega una entrada nueva en vez de reemplazar la elegida.
 *
 * No toca la base de datos: construye las filas como lo hace la tabla (buildRow) y comprueba que la
 * clave de cada fila apunta a su propia entrada.
 */
class ExperiencesRelationManagerRowKeyTest extends TestCase
{
    private const ENTRIES = [
        '590067ab-1c2d-4e5f-8a9b-0c1d2e3f4a5b' => ['type' => 'Experiencia Relevante', 'data' => ['exp_year' => '2026']],
        'e1f2a3b4-5c6d-4e7f-8a9b-0c1d2e3f4a5b' => ['type' => 'Experiencia Relevante', 'data' => ['exp_year' => '2025']],
        'a9b8c7d6-5e4f-4a3b-8c2d-1e0f9a8b7c6d' => ['type' => 'Experiencia Relevante', 'data' => ['exp_year' => '2024']],
    ];

    private function buildRows(): array
    {
        $empresa = new Empresa();
        $empresa->id = 141;

        $reflection = new \ReflectionClass(ExperiencesRelationManager::class);
        $manager = $reflection->newInstanceWithoutConstructor();
        $manager->ownerRecord = $empresa;

        $buildRow = $reflection->getMethod('buildRow');
        $buildRow->setAccessible(true);

        $rows = [];
        foreach (self::ENTRIES as $key => $entry) {
            $rows[$key] = $buildRow->invoke($manager, (string) $key, $entry, null);
        }

        return $rows;
    }

    public function test_each_virtual_row_keeps_its_entry_uuid_as_key(): void
    {
        foreach ($this->buildRows() as $uuid => $row) {
            $this->assertSame($uuid, (string) $row->getKey());
            $this->assertArrayHasKey((string) $row->getKey(), self::ENTRIES);
        }
    }

    public function test_virtual_row_keys_are_unique(): void
    {
        $keys = array_map(fn ($row) => (string) $row->getKey(), array_values($this->buildRows()));

        $this->assertSame($keys, array_unique($keys));
    }

    public function test_deleting_by_row_key_removes_only_that_entry(): void
    {
        $rows = $this->buildRows();
        $target = $rows['590067ab-1c2d-4e5f-8a9b-0c1d2e3f4a5b'];

        // Lo mismo que hace deleteEntry() con la clave que recibe de la acción.
        $entries = self::ENTRIES;
        unset($entries[(string) $target->getKey()]);

        $this->assertCount(2, $entries);
        $this->assertArrayNotHasKey('590067ab-1c2d-4e5f-8a9b-0c1d2e3f4a5b', $entries);
    }
}
