<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DriverPayment extends Model
{
    protected $table = 'driver_payments';

    protected $fillable = [
        'driver_id',
        'amount',
        'payment_method',
        'external_reference',
        'provider_reference',
        'provider_payload',
        'status',
        'proof_file',
        'proof_file_type',
        'driver_note',
        'admin_note',
        'reviewed_by',
        'reviewed_at',
        'paid_at',
    ];

    protected $casts = [
        'reviewed_at'       => 'datetime',
        'paid_at'           => 'datetime',
        'provider_payload'  => 'array',
        'amount'            => 'float',
    ];

    public function driver()
    {
        return $this->belongsTo(User::class, 'driver_id');
    }

    public function reviewedBy()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
