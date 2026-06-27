<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Price extends Model
{
    protected $fillable = [
        'price_list_category_id',
        'quantity',
        'quantity_liters',
        'price',
    ];

    protected $casts = [
        'quantity_liters' => 'integer',
        'price' => 'decimal:2',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(PriceListCategory::class, 'price_list_category_id');
    }
}
