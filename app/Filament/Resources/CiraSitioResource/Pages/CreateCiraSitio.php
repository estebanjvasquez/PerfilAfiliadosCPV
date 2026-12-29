<?php

namespace App\Filament\Resources\CiraSitioResource\Pages;

use App\Filament\Resources\CiraSitioResource;
use Filament\Resources\Pages\CreateRecord;

class CreateCiraSitio extends CreateRecord
{
    protected static string $resource = CiraSitioResource::class;

    protected static bool $canCreateAnother = false;

    protected function getCreatedNotificationTitle(): ?string
    {
        return 'Sitio guardado. No se visita hasta que lo apruebe.';
    }

    protected function beforeCreate(): void
    {
        CiraSitioResource::exigirDominio($this->data);
    }

    protected function getRedirectUrl(): string
    {
        return static::getResource()::getUrl('index');
    }
}
