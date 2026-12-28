<?php

namespace App\Filament\Resources\CiraFuenteResource\Pages;

use App\Filament\Resources\CiraFuenteResource;
use Filament\Resources\Pages\CreateRecord;

class CreateCiraFuente extends CreateRecord
{
    protected static string $resource = CiraFuenteResource::class;

    protected static ?string $title = 'Agregar fuente';

    protected function getRedirectUrl(): string
    {
        return static::getResource()::getUrl('index');
    }

    protected function getCreatedNotificationTitle(): ?string
    {
        return 'Fuente guardada como borrador. CIRA la usará cuando la apruebe.';
    }
}
