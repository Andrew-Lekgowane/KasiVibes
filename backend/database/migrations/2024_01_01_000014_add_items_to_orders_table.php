<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Add an `items` JSON column to orders so customers can order multiple
     * tanks of different sizes in a single order.
     *
     * Shape: [{"quantity_liters": 1000, "price": 90.00}, ...]
     *
     * The existing `quantity_liters` and `price` columns remain and hold
     * the totals for backward compatibility.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->json('items')->nullable()->after('price')
                  ->comment('Per-tank line items: [{quantity_liters, price}, ...]');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'items')) {
                $table->dropColumn('items');
            }
        });
    }
};
