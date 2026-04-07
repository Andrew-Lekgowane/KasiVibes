<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PlatformSetting extends Model
{
    protected $fillable = ['platform_fee'];

    protected $casts = [
        'platform_fee' => 'decimal:2',
    ];

    /**
     * Get the current global platform fee.
     * Falls back to R20 if the settings row doesn't exist yet.
     */
    public static function getFee(): float
    {
        return (float) (static::first()?->platform_fee ?? 20.00);
    }

    /**
     * Persist the global platform fee (creates the row if missing).
     */
    public static function setFee(float $fee): void
    {
        $row = static::first();
        if ($row) {
            $row->update(['platform_fee' => $fee]);
        } else {
            static::create(['platform_fee' => $fee]);
        }
    }
}
