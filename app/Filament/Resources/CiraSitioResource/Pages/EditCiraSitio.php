<?php

namespace App\Filament\Resources\CiraSitioResource\Pages;

use App\Filament\Resources\CiraSitioResource;
use Filament\Resources\Pages\EditRecord;

class EditCiraSitio extends EditRecord
{
    protected static string $resource = CiraSitioResource::class;

    protected function beforeSave(): void
    {
        CiraSitioResource::exigirDominio($this->data);
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return $this->getRecord()->aprobado_at === null ? 'Guardado. No se visita hasta que lo apruebe.' : 'Guardado';
    }
}
