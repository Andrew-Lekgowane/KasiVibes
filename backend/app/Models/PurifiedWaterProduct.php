<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class PurifiedWaterProduct extends Model
{
    protected $fillable = [
        'brand_name',
        'water_size',
        'selling_price',
        'image_path',
        'is_active',
    ];

    protected $appends = [
        'image_url',
    ];

    protected $casts = [
        'selling_price' => 'decimal:2',
        'is_active' => 'boolean',
    ];

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    public function getImageUrlAttribute(): ?string
    {
        if (!$this->image_path) {
            return null;
        }

        return url(Storage::disk('public')->url($this->image_path));
    }
}
