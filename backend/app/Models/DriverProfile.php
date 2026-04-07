<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DriverProfile extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'vehicle_plate',
        'vehicle_capacity_liters',
        'is_approved',
        'current_lat',
        'current_lng',
        'delivery_prices',
        'custom_platform_fee',
    ];

    protected $casts = [
        'is_approved'              => 'boolean',
        'current_lat'              => 'decimal:7',
        'current_lng'              => 'decimal:7',
        'vehicle_capacity_liters'  => 'integer',
        'delivery_prices'          => 'array',
        'custom_platform_fee'      => 'decimal:2',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
