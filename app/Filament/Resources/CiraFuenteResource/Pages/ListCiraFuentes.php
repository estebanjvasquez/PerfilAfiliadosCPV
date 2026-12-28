<?php

namespace App\Filament\Resources\CiraFuenteResource\Pages;

use App\Filament\Resources\CiraFuenteResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListCiraFuentes extends ListRecords
{
    protected static string $resource = CiraFuenteResource::class;

    public function getSubheading(): ?string
    {
        return 'CIRA solo usa las fuentes aprobadas, encendidas y no vencidas. Por ahora las lee la versión de prueba; CIRA de producción no las usa.';
    }

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()->label('Agregar fuente')];
    }
}
