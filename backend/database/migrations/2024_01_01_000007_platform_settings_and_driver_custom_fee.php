<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ── Global platform settings ─────────────────────────────────────────
        Schema::create('platform_settings', function (Blueprint $table) {
            $table->id();
            $table->decimal('platform_fee', 10, 2)->default(20.00)
                  ->comment('Default platform fee charged per delivery (ZAR)');
            $table->timestamps();
        });

        // Seed the single settings row
        DB::table('platform_settings')->insert([
            'platform_fee' => 20.00,
            'created_at'   => now(),
            'updated_at'   => now(),
        ]);

        // ── Per-driver fee override ──────────────────────────────────────────
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->decimal('custom_platform_fee', 10, 2)->nullable()->after('delivery_prices')
                  ->comment('If set, overrides the global platform_fee for this driver');
        });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->dropColumn('custom_platform_fee');
        });
        Schema::dropIfExists('platform_settings');
    }
};
