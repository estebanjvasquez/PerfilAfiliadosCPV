<?php

namespace App\Filament\Resources\CiraFuenteResource\Pages;

use App\Filament\Resources\CiraFuenteResource;
use App\Models\Cira\CiraFuente;
use Filament\Resources\Pages\EditRecord;

class EditCiraFuente extends EditRecord
{
    protected static string $resource = CiraFuenteResource::class;

    public function getSubheading(): ?string
    {
        return $this->getRecord()->estado === CiraFuente::APROBADA
            ? 'Esta fuente está aprobada. Si cambia su contenido, vuelve a borrador y CIRA deja de usarla hasta que la apruebe otra vez.'
            : null;
    }

    protected function getRedirectUrl(): string
    {
        return static::getResource()::getUrl('index');
    }

    protected function getSavedNotificationTitle(): ?string
    {
        return $this->getRecord()->estado === CiraFuente::APROBADA ? 'Guardada' : 'Guardada como borrador. CIRA la usará cuando la apruebe.';
    }
}
