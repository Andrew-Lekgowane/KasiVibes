<?php

namespace App\Enums;

enum ReviewTarget: string
{
    case Supplier = 'supplier';
    case Store = 'store';
    case Product = 'product';
    case Driver = 'driver';

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
