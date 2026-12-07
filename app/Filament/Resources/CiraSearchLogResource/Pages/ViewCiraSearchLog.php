<?php

namespace App\Filament\Resources\CiraSearchLogResource\Pages;

use App\Filament\Resources\CiraSearchLogResource;
use App\Models\Cira\CiraSearchInsight;
use App\Services\CategoryAnalysis\CategoryAnalysisException;
use App\Services\CiraEvaluation\CiraEvaluationService;
use App\Services\CiraInsight\SearchInsightService;
use Filament\Actions\Action;
use Filament\Notifications\Notification;
use Filament\Resources\Pages\ViewRecord;
use Illuminate\Support\Facades\Auth;

/**
 * Una búsqueda: la pregunta, cómo la entendió el agente, las empresas devueltas con su evidencia, los votos y (fase 2)
 * el último análisis con IA, que se pide con un botón y nunca se aplica solo.
 */
class ViewCiraSearchLog extends ViewRecord
{
    protected static string $resource = CiraSearchLogResource::class;

    protected static string $view = 'filament.resources.cira-search-log.view';

    protected static ?string $title = 'Detalle de la búsqueda';

    protected function getHeaderActions(): array
    {
        return [
            Action::make('analizar_ia')
                ->label('Analizar con IA')
                ->icon('heroicon-o-sparkles')
                ->visible(fn () => SearchInsightService::canAnalyze(Auth::user()) && app(SearchInsightService::class)->enabled())
                ->requiresConfirmation()
                ->modalHeading('Analizar esta búsqueda con IA')
                ->modalDescription('Se envía al proveedor configurado la pregunta, las empresas devueltas con su perfil resumido y los votos (sin datos de quién votó). Tiene costo y cuenta contra el presupuesto diario.')
                ->modalSubmitActionLabel('Analizar')
                ->action(function () {
                    try {
                        $insight = app(SearchInsightService::class)->run($this->getRecord(), Auth::user());
                    } catch (CategoryAnalysisException $e) {
                        Notification::make()->danger()->title($e->getMessage())->send();

                        return;
                    }
                    $insight->status === CiraSearchInsight::STATUS_COMPLETED
                        ? Notification::make()->success()->title('Análisis listo.')->send()
                        : Notification::make()->danger()->title(CiraSearchInsight::ERRORS[$insight->error_code] ?? 'El análisis falló.')->send();
                }),
        ];
    }

    protected function getViewData(): array
    {
        $log = $this->getRecord();
        $evidence = collect(is_array($log->result_evidence) ? $log->result_evidence : [])
            ->filter(fn ($row) => is_array($row) && isset($row['id']))
            ->sortBy(fn ($row) => $row['pos'] ?? PHP_INT_MAX)
            ->values();
        $ids = $evidence->pluck('id')->merge($log->result_empresa_ids)->all();
        $votes = app(CiraEvaluationService::class)->votesForLog((int) $log->id);

        $available = CiraSearchInsight::tableExists();
        $insight = $available
            ? CiraSearchInsight::query()->where('search_log_id', $log->id)->latest('created_at')->latest('id')->first()
            : null;

        return [
            'log' => $log,
            'tool' => CiraSearchLogResource::toolLabel($log->agent_tool),
            'source' => CiraSearchLogResource::SOURCES[$log->source] ?? $log->source,
            'evidence' => $evidence,
            'names' => CiraEvaluationService::companyNames(array_merge($ids, $votes->pluck('empresa_id')->filter()->all(), $votes->pluck('missing_empresa_id')->filter()->all())),
            'votes' => $votes,
            'reasons' => config('cira_evaluation.reasons'),
            'insightsAvailable' => $available,
            'insight' => $insight,
            'insightNames' => CiraEvaluationService::companyNames(collect($insight?->proposals ?? [])->pluck('empresa_id')->filter()->all()),
            'causes' => CiraSearchInsight::CAUSES,
            'proposalKinds' => CiraSearchInsight::PROPOSALS,
            'insightErrors' => CiraSearchInsight::ERRORS,
        ];
    }
}
