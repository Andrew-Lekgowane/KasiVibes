<?php

namespace App\Enums;

enum FulfillmentMethod: string
{
    case SupplierDelivery = 'supplier_delivery';
    case RequestDriver = 'request_driver';

    /** @return string[] */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
