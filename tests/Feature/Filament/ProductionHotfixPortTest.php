<?php

namespace Tests\Feature\Filament;

use App\Filament\Resources\EmpresaResource\Pages\CreateEmpresa;
use App\Filament\Resources\EmpresaResource\Pages\EditEmpresa;
use App\Models\Empresa;
use App\Models\EmpresaModuleStatus;
use App\Models\Experience;
use Filament\Facades\Filament;
use Filament\Forms\Components\TextInput;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Livewire\Livewire;
use PHPUnit\Framework\Attributes\Test;
use Tests\Feature\Filament\Concerns\ProfileModuleFixtures;
use Tests\TestCase;

/**
 * TASK-0038: port a staging de dos hotfixes de producción de diciembre de 2026.
 *
 * - TASK-0036 (`main` `41aaf9c`): «Experiencia relevante» marcaba 100 % con solo existir la fila `experiences`,
 *   aunque `exp_year` estuviera vacío. En staging, además, withCompletionData() cargaba la relación sin
 *   `exp_year`, así que el cálculo en bloque (reportes, Gerencia) tiene que verse igual que el de una empresa.
 * - TASK-0037 (`main` `7948982`): los enlaces del perfil eran VARCHAR(20) y las redes sociales tenían una máscara
 *   de 20 caracteres. Un enlace más largo en «Otros» daba error 500 al guardar (en PostgreSQL, «value too long
 *   for type character varying(20)»); en las redes, la máscara lo cortaba sin avisar.
 */
class ProductionHotfixPortTest extends TestCase
{
    use DatabaseTransactions;
    use ProfileModuleFixtures;

    protected $connectionsToTransact = ['pgsql'];

    private const LINKS = [
        'linkedin_profile',
        'twitter_profile',
        'instagram_profile',
        'facebook_profile',
        'youtube_profile',
        'otros_profile',
    ];

    /** El enlace del reporte de producción (53 caracteres). */
    private const LONG_LINK = 'https://whatsapp.com/channel/0029Vb9AVKZAInPoIh7xCI0c';

    private const ENTRY = ['type' => 'Experiencia Relevante', 'data' => ['exp_year' => '2026', 'Descripcion' => 'ZZZ experiencia sintética']];

    protected function setUp(): void
    {
        parent::setUp();

        Filament::setCurrentPanel(Filament::getPanel('admin'));
        $this->seedCatalogs();
    }

    private function experiencePercentages(Empresa $empresa): array
    {
        $module = EmpresaModuleStatus::MODULE_EXPERIENCIAS;

        return [
            'una empresa' => Empresa::query()->findOrFail($empresa->id)->moduleBreakdown()[$module]['percentage'],
            'en bloque' => Empresa::query()->withCompletionData()->findOrFail($empresa->id)->moduleBreakdown()[$module]['percentage'],
        ];
    }

    #[Test]
    public function experience_module_counts_entries_not_the_row(): void
    {
        $user = $this->affiliate();
        $empresa = $this->companyOf($user);
        $this->assertSame(['una empresa' => 0, 'en bloque' => 0], $this->experiencePercentages($empresa), 'Sin fila.');

        // La fila que queda al eliminar la última experiencia.
        $row = Experience::create(['empresa_id' => $empresa->id, 'exp_year' => []]);
        $this->assertSame(['una empresa' => 0, 'en bloque' => 0], $this->experiencePercentages($empresa), 'Fila sin entradas.');

        $row->update(['exp_year' => ['uuid-1' => self::ENTRY]]);
        $this->assertSame(['una empresa' => 100, 'en bloque' => 100], $this->experiencePercentages($empresa), 'Con una entrada.');

        // Eliminar la última experiencia: el módulo vuelve a 0 y el porcentaje guardado sigue al cálculo fresco.
        $withEntry = (int) DB::connection()->table('empresas')->where('id', $empresa->id)->value('completion_percentage');
        $row->update(['exp_year' => []]);
        $this->assertSame(['una empresa' => 0, 'en bloque' => 0], $this->experiencePercentages($empresa), 'Sin la última entrada.');
        $cached = (int) DB::connection()->table('empresas')->where('id', $empresa->id)->value('completion_percentage');
        $this->assertSame(Empresa::query()->withCompletionData()->findOrFail($empresa->id)->completionPercentage(), $cached);
        $this->assertLessThan($withEntry, $cached, 'El porcentaje guardado baja al quedar la fila vacía.');

        EmpresaModuleStatus::setStatus($empresa->id, EmpresaModuleStatus::MODULE_EXPERIENCIAS, true);
        $this->assertSame(['una empresa' => 100, 'en bloque' => 100], $this->experiencePercentages($empresa), '«No aplica» sigue contando.');
    }

    #[Test]
    public function the_six_link_columns_are_255_wide(): void
    {
        $widths = DB::connection()->table('information_schema.columns')
            ->where('table_schema', DB::connection()->selectOne('select current_schema() as esquema')->esquema)
            ->where('table_name', 'empresas')
            ->whereIn('column_name', self::LINKS)
            ->pluck('character_maximum_length', 'column_name')
            ->map(fn ($width) => (int) $width)
            ->sortKeys()
            ->all();

        $this->assertSame(array_fill_keys(collect(self::LINKS)->sort()->values()->all(), 255), $widths);
    }

    #[Test]
    public function link_fields_have_no_mask_and_the_column_limits(): void
    {
        $user = $this->affiliate();
        $empresa = $this->companyOf($user);

        $pages = [
            'edición' => Livewire::actingAs($user)->test(EditEmpresa::class, ['record' => $empresa->getRouteKey()]),
            'alta' => Livewire::actingAs($user)->test(CreateEmpresa::class),
        ];

        foreach ($pages as $page => $livewire) {
            $fields = $livewire->instance()->form->getFlatFields(withHidden: true);

            foreach (self::LINKS as $column) {
                $this->assertArrayHasKey($column, $fields, "{$page}: falta {$column}");
                $this->assertInstanceOf(TextInput::class, $fields[$column]);
                $this->assertNull($fields[$column]->getMask(), "{$page}: {$column} no debe cortar el enlace con una máscara");
                $this->assertSame(255, $fields[$column]->getMaxLength(), "{$page}: {$column}");
            }

            $this->assertSame(100, $fields['name']->getMaxLength(), "{$page}: nombre de la empresa");
        }
    }

    #[Test]
    public function the_edit_page_saves_full_links(): void
    {
        $user = $this->affiliate();
        $empresa = $this->companyOf($user);
        $links = [
            'linkedin_profile' => 'https://www.linkedin.com/company/zzz-empresa-sintetica',
            'twitter_profile' => 'https://x.com/zzz_empresa_sintetica',
            'instagram_profile' => 'https://www.instagram.com/zzz.empresa.sintetica/',
            'facebook_profile' => 'https://www.facebook.com/zzz.empresa.sintetica',
            'youtube_profile' => 'https://www.youtube.com/@zzz-empresa-sintetica',
            'otros_profile' => self::LONG_LINK,
        ];

        Livewire::actingAs($user)->test(EditEmpresa::class, ['record' => $empresa->getRouteKey()])
            ->fillForm($links + ['city_id' => $this->catalog['city'], 'sector_principal_id' => $this->catalog['sector'], 'status_id' => '1'])
            ->call('save')
            ->assertHasNoFormErrors();

        $saved = DB::connection()->table('empresas')->where('id', $empresa->id)->first(self::LINKS);
        $this->assertSame($links, (array) $saved);
    }

    #[Test]
    public function a_link_longer_than_the_column_is_a_validation_error(): void
    {
        $user = $this->affiliate();
        $empresa = $this->companyOf($user);

        Livewire::actingAs($user)->test(EditEmpresa::class, ['record' => $empresa->getRouteKey()])
            ->fillForm(['otros_profile' => 'https://ejemplo.test/'.str_repeat('a', 240), 'city_id' => $this->catalog['city'], 'sector_principal_id' => $this->catalog['sector'], 'status_id' => '1'])
            ->call('save')
            ->assertHasFormErrors(['otros_profile' => 'max']);

        $this->assertNull(DB::connection()->table('empresas')->where('id', $empresa->id)->value('otros_profile'));
    }
}
