<?php

namespace App\Filament\Resources\CiraConsultaDocumentalResource\Pages;

use App\Filament\Resources\CiraConsultaDocumentalResource;
use Filament\Resources\Pages\ListRecords;

class ListCiraConsultasDocumentales extends ListRecords
{
    protected static string $resource = CiraConsultaDocumentalResource::class;

    public function getSubheading(): ?string
    {
        return 'Lo que CIRA no pudo responder con las fuentes publicadas. Sirve para decidir qué contenido agregar.';
    }
}
