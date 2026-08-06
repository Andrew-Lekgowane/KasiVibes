<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class PurifiedWaterProduct extends Model
{
    protected $fillable = [
        'supplier_id',
        'brand_name',
        'product_name',
        'water_size',
        'selling_price',
        'image_path',
        'is_active',
        'display_order',
    ];

    protected $appends = [
        'image_url',
    ];

    protected $casts = [
        'selling_price' => 'decimal:2',
        'is_active' => 'boolean',
        'display_order' => 'integer',
    ];

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(PurifiedWaterSupplier::class, 'supplier_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function scopeAvailableToCustomers(Builder $query): Builder
    {
        return $query
            ->active()
            ->whereNotNull('supplier_id')
            ->whereHas('supplier', static fn (Builder $supplierQuery): Builder => $supplierQuery->active());
    }

    public function getImageUrlAttribute(): ?string
    {
        if (!$this->image_path) {
            return null;
        }

        return url(Storage::disk('public')->url($this->image_path));
    }
}
