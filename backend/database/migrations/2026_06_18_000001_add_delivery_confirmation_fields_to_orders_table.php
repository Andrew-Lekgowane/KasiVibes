<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->timestamp('customer_delivery_confirmed_at')->nullable()->after('paid_at');
            $table->timestamp('driver_delivery_confirmed_at')->nullable()->after('customer_delivery_confirmed_at');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'customer_delivery_confirmed_at',
                'driver_delivery_confirmed_at',
            ]);
        });
    }
};
