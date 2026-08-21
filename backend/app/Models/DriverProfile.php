<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class DriverProfile extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'driver_number',
        'vehicle_plate',
        'vehicle_capacity_liters',
        'is_approved',
        'current_lat',
        'current_lng',
        'is_suspended',
        'suspension_reason',
        // Progressive payment-enforcement fields. See DriverPolicyService.
        'payment_count',
        'outstanding_balance',
        'is_blocked',
        'rating_average',
        'rating_count',
    ];

    protected $casts = [
        'is_approved' => 'boolean',
        'current_lat' => 'decimal:7',
        'current_lng' => 'decimal:7',
        'vehicle_capacity_liters' => 'integer',
        'is_suspended' => 'boolean',
        'payment_count' => 'integer',
        'outstanding_balance' => 'decimal:2',
        'is_blocked' => 'boolean',
        'rating_average' => 'decimal:2',
        'rating_count' => 'integer',
    ];

    protected $attributes = [
        'payment_count' => 0,
        'outstanding_balance' => 0,
        'is_blocked' => false,
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
