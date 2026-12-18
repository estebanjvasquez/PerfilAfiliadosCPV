<?php

namespace Tests\Feature;

use Illuminate\Database\Migrations\Migration;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\Test;
use RuntimeException;
use Tests\TestCase;

/**
 * TASK-0038: ensayo de la migración 2026_12_17_000001_widen_empresas_profile_link_columns en PostgreSQL, sobre la
 * base aislada del runner (construida con las mismas migraciones que staging). En PostgreSQL el DDL es
 * transaccional: DatabaseTransactions deshace el ALTER TABLE al terminar.
 *
 * El preflight de solo lectura de staging (2026-12-18) mostró las seis columnas en VARCHAR(20), sin deriva y sin
 * vistas dependientes, así que bajar a 20 en down() devuelve exactamente el estado anterior.
 */
class WidenProfileLinkColumnsMigrationTest extends TestCase
{
    use DatabaseTransactions;

    protected $connectionsToTransact = ['pgsql'];

    private const LINKS = [
        'facebook_profile',
        'instagram_profile',
        'linkedin_profile',
        'otros_profile',
        'twitter_profile',
        'youtube_profile',
    ];

    private function migration(): Migration
    {
        return require database_path('migrations/2026_12_17_000001_widen_empresas_profile_link_columns.php');
    }

    /** @return array<string, array{0: int, 1: string}> ancho y si admite nulos, por columna */
    private function columns(): array
    {
        $schema = DB::connection()->selectOne('select current_schema() as esquema')->esquema;

        return DB::connection()->table('information_schema.columns')
            ->where('table_schema', $schema)
            ->where('table_name', 'empresas')
            ->whereIn('column_name', self::LINKS)
            ->orderBy('column_name')
            ->get(['column_name', 'character_maximum_length', 'is_nullable', 'data_type'])
            ->mapWithKeys(fn ($c) => [$c->column_name => [(int) $c->character_maximum_length, $c->is_nullable, $c->data_type]])
            ->all();
    }

    private function expected(int $width): array
    {
        return array_fill_keys(self::LINKS, [$width, 'YES', 'character varying']);
    }

    #[Test]
    public function up_widens_and_down_restores_the_previous_width(): void
    {
        $this->assertSame($this->expected(255), $this->columns(), 'Tras migrate: 255.');

        $this->migration()->down();
        $this->assertSame($this->expected(20), $this->columns(), 'Reversión: vuelve a 20, como estaba staging.');

        $this->migration()->up();
        $this->assertSame($this->expected(255), $this->columns(), 'Se puede volver a aplicar.');

        $this->migration()->up();
        $this->assertSame($this->expected(255), $this->columns(), 'Aplicarla dos veces no cambia nada.');
    }

    #[Test]
    public function down_refuses_when_a_link_does_not_fit_in_20(): void
    {
        $id = DB::connection()->table('empresas')->insertGetId([
            'rif' => 'J'.random_int(100000000, 999999999),
            'name' => 'ZZZ EMPRESA ENSAYO',
            'otros_profile' => 'https://whatsapp.com/channel/0029Vb9AVKZAInPoIh7xCI0c',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        try {
            $this->migration()->down();
            $this->fail('down() no debe truncar enlaces de más de 20 caracteres.');
        } catch (RuntimeException $e) {
            $this->assertStringContainsString('1 empresa(s)', $e->getMessage());
        }

        $this->assertSame($this->expected(255), $this->columns(), 'Las columnas no cambian.');
        $this->assertSame(
            'https://whatsapp.com/channel/0029Vb9AVKZAInPoIh7xCI0c',
            DB::connection()->table('empresas')->where('id', $id)->value('otros_profile'),
        );
    }
}
