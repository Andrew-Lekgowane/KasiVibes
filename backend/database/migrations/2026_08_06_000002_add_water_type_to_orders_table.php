<?php

use App\Models\Order;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('water_type', 40)
                ->default(Order::WATER_TYPE_CLEAN_DRINKABLE)
                ->after('driver_id');

            $table->index('water_type');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'water_type')) {
                $table->dropIndex(['water_type']);
                $table->dropColumn('water_type');
            }
        });
    }
};
