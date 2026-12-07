<?php

namespace App\Filament\Pages;

use App\Filament\Resources\CiraSearchLogResource;
use App\Models\Cira\CiraInsightDecision;
use App\Models\Cira\CiraSearchInsight;
use App\Models\User;
use App\Services\CiraEvaluation\CiraEvaluationService;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Panel de búsquedas de CIRA, fase 2 (2026-12-07): cola de propuestas de la IA. Una fila por propuesta del último
 * análisis completado de cada búsqueda. La persona aprueba o rechaza con una nota. Aprobar NO cambia el catálogo, los
 * sinónimos ni los perfiles: las aprobadas son la lista de trabajo (exportable) para aplicar por el canal autorizado.
 */
class CiraProposalQueuePage extends Page
{
    public const PERMISSION = 'review_cira_ai_proposals';

    public const STATES = ['pendientes' => 'Pendientes', 'aprobada' => 'Aprobadas', 'rechazada' => 'Rechazadas'];

    protected static ?string $navigationIcon = 'heroicon-o-inbox-stack';

    protected static ?string $navigationGroup = 'CIRA';

    protected static ?string $navigationLabel = 'Propuestas de la IA';

    protected static ?string $title = 'Propuestas de la IA';

    protected static ?string $slug = 'cira-busquedas/propuestas';

    protected static ?int $navigationSort = 3;

    protected static string $view = 'filament.pages.cira-proposal-queue';

    public string $estado = 'pendientes';

    public string $tipo = '';

    /** @var array<string, string> notas en edición, por "insight:índice" */
    public array $notas = [];

    public static function canAccess(): bool
    {
        $user = Auth::user();

        return $user instanceof User && CiraSearchLogResource::canUsePanel($user)
            && (CiraEvaluationService::isPanelUser($user) || $user->checkPermissionTo(self::PERMISSION));
    }

    public function boot(): void
    {
        abort_unless(static::canAccess() && CiraSearchInsight::tableExists(), 403);
    }

    public function updatedEstado($value): void
    {
        $this->estado = array_key_exists((string) $value, self::STATES) ? (string) $value : 'pendientes';
    }

    public function updatedTipo($value): void
    {
        $this->tipo = array_key_exists((string) $value, CiraSearchInsight::PROPOSALS) ? (string) $value : '';
    }

    public function approve(int $insightId, int $index): void
    {
        $this->decide($insightId, $index, 'aprobada');
    }

    public function reject(int $insightId, int $index): void
    {
        $this->decide($insightId, $index, 'rechazada');
    }

    public function undo(int $insightId, int $index): void
    {
        abort_unless(static::canAccess(), 403);
        CiraInsightDecision::query()->where('insight_id', $insightId)->where('proposal_index', $index)->delete();
    }

    private function decide(int $insightId, int $index, string $decision): void
    {
        abort_unless(static::canAccess(), 403);
        $insight = CiraSearchInsight::query()->where('status', CiraSearchInsight::STATUS_COMPLETED)->find($insightId);
        if (! $insight || ! isset(($insight->proposals ?? [])[$index])) {
            Notification::make()->danger()->title('La propuesta ya no existe.')->send();

            return;
        }
        $note = mb_substr(trim((string) ($this->notas[$insightId.':'.$index] ?? '')), 0, 1000);
        CiraInsightDecision::query()->updateOrCreate(
            ['insight_id' => $insightId, 'proposal_index' => $index],
            ['decision' => $decision, 'note' => $note !== '' ? $note : null, 'decided_by' => Auth::id()],
        );
        unset($this->notas[$insightId.':'.$index]);
        Notification::make()->success()->title($decision === 'aprobada' ? 'Propuesta aprobada.' : 'Propuesta rechazada.')->send();
    }

    /** Propuestas del último análisis completado de cada búsqueda, con su decisión si la hay. */
    public function rows(string $estado, string $tipo, int $limit = 200): Collection
    {
        $latest = DB::connection('pgsql')->table('cira_search_insights')
            ->selectRaw('distinct on (search_log_id) id')
            ->where('status', CiraSearchInsight::STATUS_COMPLETED)
            ->orderBy('search_log_id')->orderByDesc('created_at')->orderByDesc('id');

        $insights = CiraSearchInsight::query()->whereIn('id', $latest)->with('searchLog:id,user_input,created_at')
            ->orderByDesc('created_at')->limit(500)->get();
        $decisions = CiraInsightDecision::query()->whereIn('insight_id', $insights->pluck('id'))->get()
            ->keyBy(fn ($d) => $d->insight_id.':'.$d->proposal_index);

        $rows = collect();
        foreach ($insights as $insight) {
            foreach ($insight->proposals ?? [] as $index => $proposal) {
                $decision = $decisions->get($insight->id.':'.$index);
                $state = $decision?->decision ?? 'pendientes';
                if ($state !== $estado || ($tipo !== '' && ($proposal['tipo'] ?? '') !== $tipo)) {
                    continue;
                }
                $rows->push((object) [
                    'key' => $insight->id.':'.$index,
                    'insight_id' => $insight->id,
                    'index' => $index,
                    'log_id' => $insight->search_log_id,
                    'pregunta' => $insight->searchLog?->user_input,
                    'causa' => CiraSearchInsight::CAUSES[$insight->cause] ?? $insight->cause,
                    'confianza' => $insight->confidence,
                    'tipo' => $proposal['tipo'] ?? '',
                    'tipo_label' => CiraSearchInsight::PROPOSALS[$proposal['tipo'] ?? ''] ?? ($proposal['tipo'] ?? ''),
                    'empresa_id' => $proposal['empresa_id'] ?? null,
                    'termino' => $proposal['termino'] ?? null,
                    'categoria' => $proposal['categoria'] ?? null,
                    'evidencia' => $proposal['evidencia'] ?? '',
                    'nota' => $decision?->note,
                    'decidida' => $decision?->updated_at,
                ]);
                if ($rows->count() >= $limit) {
                    break 2;
                }
            }
        }

        return $rows;
    }

    /** CSV de las propuestas aprobadas: la lista de trabajo. */
    public function exportApproved(): StreamedResponse
    {
        abort_unless(static::canAccess(), 403);
        $rows = $this->rows('aprobada', '', 5000);
        $names = CiraEvaluationService::companyNames($rows->pluck('empresa_id')->filter()->all());
        $cell = fn (?string $v) => $v !== null && preg_match('/^[=+\-@]/', $v) ? "'".$v : $v;

        return response()->streamDownload(function () use ($rows, $names, $cell) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\u{FEFF}");
            fputcsv($out, ['tipo', 'termino', 'categoria', 'empresa', 'pregunta', 'evidencia', 'nota', 'aprobada_el']);
            foreach ($rows as $r) {
                fputcsv($out, [$r->tipo_label, $cell($r->termino), $r->categoria, $r->empresa_id ? ($names[$r->empresa_id] ?? 'id '.$r->empresa_id) : null,
                    $cell($r->pregunta), $cell($r->evidencia), $cell($r->nota), $r->decidida?->timezone('America/Caracas')->format('Y-m-d H:i')]);
            }
            fclose($out);
        }, 'cira-propuestas-aprobadas-'.now()->format('Ymd').'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    protected function getViewData(): array
    {
        $rows = $this->rows($this->estado, $this->tipo);

        return [
            'rows' => $rows,
            'names' => CiraEvaluationService::companyNames($rows->pluck('empresa_id')->filter()->all()),
            'states' => self::STATES,
            'kinds' => CiraSearchInsight::PROPOSALS,
            'logUrl' => fn (int $id) => CiraSearchLogResource::getUrl('view', ['record' => $id]),
        ];
    }
}
