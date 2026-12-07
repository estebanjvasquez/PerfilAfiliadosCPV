<?php

namespace App\Filament\Resources\CiraSearchLogResource\Pages;

use App\Filament\Resources\CiraSearchLogResource;
use App\Services\CiraEvaluation\CiraEvaluationService;
use Filament\Resources\Pages\ViewRecord;

/** Una búsqueda: la pregunta, cómo la entendió el agente, las empresas devueltas con su evidencia y los votos. */
class ViewCiraSearchLog extends ViewRecord
{
    protected static string $resource = CiraSearchLogResource::class;

    protected static string $view = 'filament.resources.cira-search-log.view';

    protected static ?string $title = 'Detalle de la búsqueda';

    protected function getViewData(): array
    {
        $log = $this->getRecord();
        $evidence = collect(is_array($log->result_evidence) ? $log->result_evidence : [])
            ->filter(fn ($row) => is_array($row) && isset($row['id']))
            ->sortBy(fn ($row) => $row['pos'] ?? PHP_INT_MAX)
            ->values();
        $ids = $evidence->pluck('id')->merge($log->result_empresa_ids)->all();
        $votes = app(CiraEvaluationService::class)->votesForLog((int) $log->id);

        return [
            'log' => $log,
            'tool' => CiraSearchLogResource::toolLabel($log->agent_tool),
            'source' => CiraSearchLogResource::SOURCES[$log->source] ?? $log->source,
            'evidence' => $evidence,
            'names' => CiraEvaluationService::companyNames(array_merge($ids, $votes->pluck('empresa_id')->filter()->all(), $votes->pluck('missing_empresa_id')->filter()->all())),
            'votes' => $votes,
            'reasons' => config('cira_evaluation.reasons'),
        ];
    }
}
