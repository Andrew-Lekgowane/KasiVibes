<?php

namespace App\Models;

use App\Enums\ListingStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Facades\Storage;

class Supplier extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'business_name',
        'slug',
        'logo_path',
        'banner_path',
        'description',
        'email',
        'phone',
        'address',
        'delivery_areas',
        'business_hours',
        'status',
        'rating_average',
        'rating_count',
        'source_type',
        'source_id',
    ];

    protected $casts = [
        'delivery_areas' => 'array',
        'business_hours' => 'array',
        'status' => ListingStatus::class,
        'rating_average' => 'decimal:2',
        'rating_count' => 'integer',
    ];

    protected $appends = ['logo_url', 'banner_url'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function store(): HasOne
    {
        return $this->hasOne(Store::class);
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', ListingStatus::Active->value);
    }

    public function getLogoUrlAttribute(): ?string
    {
        return $this->assetUrl($this->logo_path);
    }

    public function getBannerUrlAttribute(): ?string
    {
        return $this->assetUrl($this->banner_path);
    }

    private function assetUrl(?string $path): ?string
    {
        if (! $path) {
            return null;
        }

        return str_starts_with($path, '/')
            ? url($path)
            : url(Storage::disk('public')->url($path));
    }
}
