<?php

namespace App\Filament\Resources\CiraSitioResource\Pages;

use App\Filament\Resources\CiraSitioResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListCiraSitios extends ListRecords
{
    protected static string $resource = CiraSitioResource::class;

    public function getSubheading(): ?string
    {
        return 'Páginas públicas que CIRA puede leer y citar. Aprobar un sitio y autorizar su uso en respuestas son dos decisiones distintas.';
    }

    protected function getHeaderActions(): array
    {
        return [Actions\CreateAction::make()->label('Agregar sitio')];
    }
}
