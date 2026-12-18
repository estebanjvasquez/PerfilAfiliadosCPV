<?php

namespace Tests\Unit;

use App\Models\Empresa;
use App\Models\Experience;
use Illuminate\Database\Eloquent\Collection;
use Tests\TestCase;

/**
 * TASK-0038, port de TASK-0036 (`main` `41aaf9c`): el módulo «Experiencia relevante» contaba como completo
 * con solo existir la fila `experiences`, aunque su `exp_year` estuviera vacío. Al eliminar la última
 * experiencia, la empresa seguía en 100 %.
 *
 * No toca la base de datos: la relación se fija en memoria, como la deja el eager-load de withCompletionData().
 */
class ExperienceCompletionTest extends TestCase
{
    private const ENTRY = ['type' => 'Experiencia Relevante', 'data' => ['exp_year' => '2026']];

    private function experience($expYear): Experience
    {
        $experience = new Experience();
        $experience->setRawAttributes(['exp_year' => $expYear === null ? null : json_encode($expYear)]);

        return $experience;
    }

    private function empresaWith(array $experiences): Empresa
    {
        $empresa = new Empresa();
        $empresa->setRelation('experiences', new Collection($experiences));

        return $empresa;
    }

    public function test_an_experience_row_counts_only_with_entries(): void
    {
        $this->assertTrue($this->experience(['uuid-1' => self::ENTRY])->hasEntries());
        $this->assertFalse($this->experience([])->hasEntries());
        $this->assertFalse($this->experience(null)->hasEntries());
    }

    public function test_empresa_with_only_an_empty_experiences_row_has_no_experience_entries(): void
    {
        $this->assertFalse($this->empresaWith([$this->experience([])])->hasExperienceEntries());
    }

    public function test_empresa_without_experiences_rows_has_no_experience_entries(): void
    {
        $this->assertFalse($this->empresaWith([])->hasExperienceEntries());
    }

    public function test_empresa_with_at_least_one_entry_has_experience_entries(): void
    {
        $empresa = $this->empresaWith([$this->experience([]), $this->experience(['uuid-1' => self::ENTRY])]);

        $this->assertTrue($empresa->hasExperienceEntries());
    }
}
