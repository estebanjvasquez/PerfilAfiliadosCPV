<?php

namespace App\Filament\Resources\CiraSearchLogResource\Pages;

use App\Filament\Pages\CiraSearchBehaviorPage;
use App\Filament\Resources\CiraSearchLogResource;
use Filament\Actions;
use Filament\Resources\Pages\ListRecords;

class ListCiraSearchLogs extends ListRecords
{
    protected static string $resource = CiraSearchLogResource::class;

    // Sin esto Filament pone en mayúscula cada palabra.
    protected static ?string $title = 'Búsquedas de usuarios';

    protected function getHeaderActions(): array
    {
        return [
            Actions\Action::make('behavior')->label('Comportamiento de los usuarios')->icon('heroicon-o-chart-bar')->color('gray')
                ->url(CiraSearchBehaviorPage::getUrl()),
        ];
    }
}
