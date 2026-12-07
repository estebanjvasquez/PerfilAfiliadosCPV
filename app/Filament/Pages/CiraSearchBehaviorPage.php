<?php

namespace App\Filament\Pages;

use App\Filament\Resources\CiraSearchLogResource;
use App\Services\CiraEvaluation\CiraEvaluationService;
use App\Services\CiraInsight\NoResultClassifier;
use Filament\Pages\Page;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

/**
 * Panel del administrador del perfil, fase 1 (2026-12-07): cómo usan CIRA los usuarios en un período. Volumen, búsquedas
 * sin resultado, votos negativos, tiempos y las preguntas más repetidas. Solo lectura y solo para el rol privilegiado,
 * comprobado en cada petición. Excluye las búsquedas de depuración.
 */
class CiraSearchBehaviorPage extends Page
{
    protected static ?string $navigationIcon = 'heroicon-o-chart-bar-square';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Comportamiento de los usuarios';

    protected static ?string $title = 'Comportamiento de los usuarios en CIRA';

    protected static ?string $slug = 'cira-busquedas/comportamiento';

    protected static ?int $navigationSort = 2;

    protected static string $view = 'filament.pages.cira-search-behavior';

    public const PERIODS = [7 => 'Últimos 7 días', 30 => 'Últimos 30 días', 90 => 'Últimos 90 días', 365 => 'Último año'];

    public int $dias = 30;

    public static function canAccess(): bool
    {
        return CiraSearchLogResource::canUsePanel(Auth::user());
    }

    public function boot(): void
    {
        abort_unless(static::canAccess(), 403);
    }

    public function updatedDias($value): void
    {
        $this->dias = array_key_exists((int) $value, self::PERIODS) ? (int) $value : 30;
    }

    /**
     * Preguntas sin resultados del período, agrupadas y clasificadas (fallo del buscador, posible empresa no afiliada,
     * falta vocabulario, ruido), por prioridad y frecuencia. Sin IA y sin costo.
     */
    public function classifiedNoResults(int $dias, int $limit): \Illuminate\Support\Collection
    {
        $question = "lower(trim(regexp_replace(user_input, '\s+', ' ', 'g')))";
        $classifier = app(NoResultClassifier::class);

        return DB::connection('pgsql')->table('cira_search_log')->where('created_at', '>=', now()->subDays($dias))->where('source', '!=', 'debug')
            ->whereNotNull('user_input')->where('result_count', 0)->whereRaw("coalesce(agent_tool, '') <> 'get_empresa'")
            ->selectRaw("$question as pregunta, count(*) as n, max(created_at) as ultima")
            ->groupByRaw($question)->orderByDesc('n')->orderByDesc('ultima')->limit($limit)->get()
            ->map(fn ($row) => (object) ((array) $row + $classifier->classify((string) $row->pregunta)))
            ->sortBy([['prioridad', 'asc'], ['n', 'desc']])->values();
    }

    /** CSV de las preguntas sin resultados del período, clasificadas. */
    public function exportNoResults(): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        abort_unless(static::canAccess(), 403);
        $dias = array_key_exists($this->dias, self::PERIODS) ? $this->dias : 30;
        $rows = $this->classifiedNoResults($dias, 500);

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fwrite($out, "﻿");
            fputcsv($out, ['pregunta', 'veces', 'ultima', 'clase', 'accion', 'categorias_del_catalogo']);
            foreach ($rows as $row) {
                // Evita que una hoja de cálculo interprete la pregunta como fórmula.
                $pregunta = preg_match('/^[=+\-@]/', $row->pregunta) ? "'".$row->pregunta : $row->pregunta;
                fputcsv($out, [$pregunta, $row->n, \Illuminate\Support\Carbon::parse($row->ultima)->timezone('America/Caracas')->format('Y-m-d'), $row->etiqueta, $row->accion, implode(' | ', $row->categorias)]);
            }
            fclose($out);
        }, 'cira-sin-resultados-'.$dias.'d-'.now()->format('Ymd').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    protected function getViewData(): array
    {
        $dias = array_key_exists($this->dias, self::PERIODS) ? $this->dias : 30;
        $since = now()->subDays($dias);
        $db = DB::connection('pgsql');
        $logs = fn () => $db->table('cira_search_log')->where('created_at', '>=', $since)->where('source', '!=', 'debug');

        $summary = $logs()->selectRaw(
            'count(*) as total,'
            .' count(*) filter (where result_count = 0) as sin_resultados,'
            .' count(*) filter (where result_count between 1 and 2) as pocos,'
            .' count(*) filter (where error is not null) as con_error,'
            .' count(*) filter (where response_ms > ?) as lentas,'
            .' percentile_cont(0.5) within group (order by response_ms) as p50_ms,'
            .' percentile_cont(0.9) within group (order by response_ms) as p90_ms',
            [CiraSearchLogResource::SLOW_MS]
        )->first();

        $votes = $db->table('cira_search_feedback as f')
            ->join('cira_search_log as l', 'l.id', '=', 'f.search_log_id')
            ->where('l.created_at', '>=', $since)->where('l.source', '!=', 'debug')
            ->selectRaw('count(*) filter (where f.vote > 0) as positivos, count(*) filter (where f.vote < 0) as negativos,'
                .' count(distinct f.search_log_id) filter (where f.vote < 0) as busquedas_con_negativo')
            ->first();

        $perDay = $logs()->selectRaw("to_char(date_trunc('day', created_at at time zone 'America/Caracas'), 'YYYY-MM-DD') as dia, count(*) as n,"
                .' count(*) filter (where result_count = 0) as sin_resultados')
            ->groupBy('dia')->orderBy('dia')->get();

        $question = "lower(trim(regexp_replace(user_input, '\\s+', ' ', 'g')))";
        $topQuestions = $logs()->whereNotNull('user_input')->whereRaw("coalesce(agent_tool, '') <> 'get_empresa'")
            ->selectRaw("$question as pregunta, count(*) as n, round(avg(result_count)) as promedio")
            ->groupByRaw($question)->orderByDesc('n')->orderBy('pregunta')->limit(15)->get();

        $noResults = $this->classifiedNoResults($dias, 15);

        $downvoted = $db->table('cira_search_feedback as f')
            ->join('cira_search_log as l', 'l.id', '=', 'f.search_log_id')
            ->where('l.created_at', '>=', $since)->where('l.source', '!=', 'debug')
            ->where('f.vote', '<', 0)->whereNotNull('f.empresa_id')
            ->selectRaw('f.empresa_id, count(*) as n')->groupBy('f.empresa_id')->orderByDesc('n')->limit(10)->get();
        $names = CiraEvaluationService::companyNames($downvoted->pluck('empresa_id')->all());

        $total = (int) ($summary->total ?? 0);

        return [
            'periods' => self::PERIODS,
            'total' => $total,
            'summary' => $summary,
            'pct' => fn ($n) => $total > 0 ? number_format(100 * (int) $n / $total, 1, ',', '.').' %' : '—',
            'secs' => fn ($ms) => $ms === null ? '—' : number_format((float) $ms / 1000, 1, ',', '.').' s',
            'votes' => $votes,
            'perDay' => $perDay,
            'maxPerDay' => max(1, (int) $perDay->max('n')),
            'topQuestions' => $topQuestions,
            'noResults' => $noResults,
            'downvoted' => $downvoted,
            'names' => $names,
            'listUrl' => CiraSearchLogResource::getUrl('index'),
        ];
    }
}
