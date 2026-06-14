<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'phone',
        'default_location_name',
        'role',
        'default_latitude',
        'default_longitude',
        'saved_locations',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $casts = [
        'email_verified_at' => 'datetime',
        'password'          => 'hashed',
        'default_latitude'  => 'decimal:7',
        'default_longitude' => 'decimal:7',
        'saved_locations'   => 'array',
    ];

    // Role constants
    const ROLE_CUSTOMER = 'customer';
    const ROLE_DRIVER   = 'driver';
    const ROLE_ADMIN    = 'admin';

    public function isAdmin(): bool    { return $this->role === self::ROLE_ADMIN; }
    public function isDriver(): bool   { return $this->role === self::ROLE_DRIVER; }
    public function isCustomer(): bool { return $this->role === self::ROLE_CUSTOMER; }

    // Relationships
    public function driverProfile()
    {
        return $this->hasOne(DriverProfile::class);
    }

    public function ordersAsCustomer()
    {
        return $this->hasMany(Order::class, 'customer_id');
    }

    public function ordersAsDriver()
    {
        return $this->hasMany(Order::class, 'driver_id');
    }
}
