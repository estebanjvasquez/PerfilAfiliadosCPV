<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * TASK-0037: las columnas de enlaces de `empresas` eran VARCHAR(20). Un enlace completo no cabía: en MySQL
 * estricto el guardado fallaba con 1406 «Data too long» (error 500, empresa 141, 2026-12-17). Se ensanchan a
 * VARCHAR(255) sin tocar los datos.
 *
 * En MySQL/MariaDB se usa MODIFY conservando el juego de caracteres, la colación y el NULL de cada columna,
 * leídos de information_schema, para que el único cambio sea el ancho.
 */
return new class extends Migration
{
    private const COLUMNS = [
        'linkedin_profile',
        'twitter_profile',
        'instagram_profile',
        'facebook_profile',
        'youtube_profile',
        'otros_profile',
    ];

    public function up()
    {
        $this->resize(255);
    }

    /**
     * Solo reduce de nuevo a 20 si ningún valor guardado lo supera: si no, MySQL estricto fallaría o los
     * truncaría. Revertir el código no requiere revertir esta migración (las columnas anchas no afectan al
     * código anterior).
     */
    public function down()
    {
        $tooLong = DB::table('empresas')
            ->where(function ($query) {
                foreach (self::COLUMNS as $column) {
                    $query->orWhereRaw('CHAR_LENGTH('.$column.') > 20');
                }
            })
            ->count();

        if ($tooLong > 0) {
            throw new RuntimeException(
                "No se puede volver a VARCHAR(20): {$tooLong} empresa(s) tienen enlaces de más de 20 caracteres."
            );
        }

        $this->resize(20);
    }

    private function resize(int $length): void
    {
        if (DB::getDriverName() !== 'mysql') {
            Schema::table('empresas', function (Blueprint $table) use ($length) {
                foreach (self::COLUMNS as $column) {
                    $table->string($column, $length)->nullable()->change();
                }
            });

            return;
        }

        $columns = DB::table('information_schema.COLUMNS')
            ->where('TABLE_SCHEMA', DB::getDatabaseName())
            ->where('TABLE_NAME', 'empresas')
            ->whereIn('COLUMN_NAME', self::COLUMNS)
            ->get(['COLUMN_NAME', 'CHARACTER_SET_NAME', 'COLLATION_NAME', 'IS_NULLABLE'])
            ->keyBy(fn ($column) => $column->COLUMN_NAME);

        $missing = array_diff(self::COLUMNS, $columns->keys()->all());
        if ($missing !== []) {
            throw new RuntimeException('Faltan columnas en empresas: '.implode(', ', $missing));
        }

        $modifications = array_map(function (string $name) use ($columns, $length) {
            $column = $columns[$name];
            $charset = $column->CHARACTER_SET_NAME ? " CHARACTER SET {$column->CHARACTER_SET_NAME}" : '';
            $collation = $column->COLLATION_NAME ? " COLLATE {$column->COLLATION_NAME}" : '';
            $nullable = $column->IS_NULLABLE === 'YES' ? 'NULL' : 'NOT NULL';

            return "MODIFY `{$name}` VARCHAR({$length}){$charset}{$collation} {$nullable}";
        }, self::COLUMNS);

        DB::statement('ALTER TABLE `empresas` '.implode(', ', $modifications));
    }
};
