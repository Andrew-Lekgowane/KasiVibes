<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            // Optional JSON map of volume (litres) → price (ZAR)
            // e.g. {"500": 50, "1000": 100, "2000": 180, "5000": 400, "10000": 750}
            $table->json('delivery_prices')->nullable()->after('current_lng');
        });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->dropColumn('delivery_prices');
        });
    }
};
