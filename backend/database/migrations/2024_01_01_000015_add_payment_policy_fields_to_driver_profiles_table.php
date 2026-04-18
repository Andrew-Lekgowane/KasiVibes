<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Progressive driver payment enforcement.
 *
 * These three columns drive the DriverPolicyService:
 *   - payment_count        → selects the minimum-payment threshold
 *   - outstanding_balance  → how much the driver still owes the platform
 *   - is_blocked           → hard stop (auto-set when balance >= threshold,
 *                            but can also be toggled manually by an admin)
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->unsignedInteger('payment_count')
                ->default(0)
                ->after('suspension_reason');

            $table->decimal('outstanding_balance', 10, 2)
                ->default(0)
                ->after('payment_count');

            $table->boolean('is_blocked')
                ->default(false)
                ->after('outstanding_balance');
        });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->dropColumn([
                'payment_count',
                'outstanding_balance',
                'is_blocked',
            ]);
        });
    }
};
