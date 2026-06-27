<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PriceListCategory extends Model
{
    public const DEFAULT_GROUPS = [
        [
            'name' => 'Local Water Supplies',
            'prices' => [
                ['quantity' => 'Drum (DROM)', 'quantity_liters' => null, 'price' => 60.00],
                ['quantity' => '1000L', 'quantity_liters' => 1000, 'price' => 250.00],
                ['quantity' => '2000L', 'quantity_liters' => 2000, 'price' => 350.00],
                ['quantity' => '2200L', 'quantity_liters' => 2200, 'price' => 400.00],
                ['quantity' => '2400L', 'quantity_liters' => 2400, 'price' => 400.00],
                ['quantity' => '2500L', 'quantity_liters' => 2500, 'price' => 400.00],
                ['quantity' => '2700L', 'quantity_liters' => 2700, 'price' => 400.00],
                ['quantity' => '5000L', 'quantity_liters' => 5000, 'price' => 800.00],
                ['quantity' => '10000L', 'quantity_liters' => 10000, 'price' => 1600.00],
            ],
        ],
        [
            'name' => 'Burgersfort Per Load (Individuals)',
            'prices' => [
                ['quantity' => '2500L', 'quantity_liters' => 2500, 'price' => 600.00],
                ['quantity' => '3000L', 'quantity_liters' => 3000, 'price' => 600.00],
                ['quantity' => '5000L', 'quantity_liters' => 5000, 'price' => 1200.00],
                ['quantity' => '10000L', 'quantity_liters' => 10000, 'price' => 2400.00],
            ],
        ],
    ];

    protected $fillable = [
        'name',
    ];

    public function prices(): HasMany
    {
        return $this->hasMany(Price::class)
            ->orderByRaw('CASE WHEN quantity_liters IS NULL THEN 0 ELSE 1 END')
            ->orderBy('quantity_liters')
            ->orderBy('id');
    }
}
