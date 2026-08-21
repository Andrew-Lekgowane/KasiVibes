<?php

namespace App\Models;

use App\Enums\ListingStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Product extends Model
{
    use HasFactory;

    protected $fillable = [
        'supplier_id',
        'store_id',
        'category_id',
        'name',
        'slug',
        'description',
        'image_path',
        'price',
        'stock',
        'weight',
        'unit',
        'sku',
        'status',
        'is_featured',
        'rating_average',
        'rating_count',
        'source_type',
        'source_id',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'stock' => 'integer',
        'weight' => 'decimal:3',
        'status' => ListingStatus::class,
        'is_featured' => 'boolean',
        'rating_average' => 'decimal:2',
        'rating_count' => 'integer',
    ];

    protected $appends = ['image_url'];

    public function supplier(): BelongsTo
    {
        return $this->belongsTo(Supplier::class);
    }

    public function store(): BelongsTo
    {
        return $this->belongsTo(Store::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(ProductImage::class)->orderBy('sort_order');
    }

    public function orderItems(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', ListingStatus::Active->value);
    }

    public function scopeAvailable(Builder $query): Builder
    {
        return $query->active()->where('stock', '>', 0);
    }

    public function getImageUrlAttribute(): ?string
    {
        if (! $this->image_path) {
            return null;
        }

        return str_starts_with($this->image_path, '/')
            ? url($this->image_path)
            : url(Storage::disk('public')->url($this->image_path));
    }
}
