<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Move pricing to a single, global configuration:
     *
     *   platform_settings
     *     + delivery_prices      JSON   (admin-set price per litre tier, ZAR)
     *     + commission_percent   DEC    (admin cut, % of each order's price)
     *
     *   orders
     *     + price                DEC    (snapshot of the customer-facing price
     *                                    at the moment the order was created —
     *                                    global price changes never rewrite it)
     *
     *   driver_profiles
     *     - delivery_prices           (dropped — drivers no longer set prices)
     *     - custom_platform_fee       (dropped — no per-driver fee overrides)
     *
     * The existing `orders.platform_fee` column stays but its meaning changes:
     * it now stores the ABSOLUTE commission amount for that order, calculated
     * at acceptance as `price * commission_percent / 100`. Historical rows
     * (filled in migration 000012) still hold the old flat fee — that's fine,
     * earnings/fee-owed calculations sum whatever is in the column.
     */
    public function up(): void
    {
        // ── 1. Extend platform_settings ───────────────────────────────────────
        Schema::table('platform_settings', function (Blueprint $table) {
            $table->json('delivery_prices')->nullable()->after('platform_fee')
                  ->comment('Global per-litre-tier prices, e.g. {"500":50,"1000":90,...} (ZAR)');
            $table->decimal('commission_percent', 5, 2)->default(10.00)->after('delivery_prices')
                  ->comment('Admin cut: percentage of each order price');
        });

        // Seed sensible defaults into the single settings row
        $defaultPrices = [
            '500'   => 50.00,
            '1000'  => 90.00,
            '2000'  => 170.00,
            '3000'  => 250.00,
            '5000'  => 400.00,
            '10000' => 750.00,
        ];

        DB::table('platform_settings')->limit(1)->update([
            'delivery_prices'     => json_encode($defaultPrices),
            'commission_percent'  => 10.00,
            'updated_at'          => now(),
        ]);

        // If the settings table is empty, create the single seed row
        if (DB::table('platform_settings')->count() === 0) {
            DB::table('platform_settings')->insert([
                'platform_fee'        => 20.00,
                'delivery_prices'     => json_encode($defaultPrices),
                'commission_percent'  => 10.00,
                'created_at'          => now(),
                'updated_at'          => now(),
            ]);
        }

        // ── 2. Add price snapshot to orders ───────────────────────────────────
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('price', 10, 2)->nullable()->after('platform_fee')
                  ->comment('Customer-facing price snapshot at order creation (ZAR)');
        });

        // ── 3. Drop per-driver pricing overrides ──────────────────────────────
        Schema::table('driver_profiles', function (Blueprint $table) {
            if (Schema::hasColumn('driver_profiles', 'delivery_prices')) {
                $table->dropColumn('delivery_prices');
            }
            if (Schema::hasColumn('driver_profiles', 'custom_platform_fee')) {
                $table->dropColumn('custom_platform_fee');
            }
        });
    }

    public function down(): void
    {
        // Restore per-driver pricing columns
        Schema::table('driver_profiles', function (Blueprint $table) {
            if (!Schema::hasColumn('driver_profiles', 'delivery_prices')) {
                $table->json('delivery_prices')->nullable()->after('current_lng');
            }
            if (!Schema::hasColumn('driver_profiles', 'custom_platform_fee')) {
                $table->decimal('custom_platform_fee', 10, 2)->nullable()->after('delivery_prices');
            }
        });

        // Remove price snapshot from orders
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'price')) {
                $table->dropColumn('price');
            }
        });

        // Remove new global pricing columns from platform_settings
        Schema::table('platform_settings', function (Blueprint $table) {
            if (Schema::hasColumn('platform_settings', 'commission_percent')) {
                $table->dropColumn('commission_percent');
            }
            if (Schema::hasColumn('platform_settings', 'delivery_prices')) {
                $table->dropColumn('delivery_prices');
            }
        });
    }
};
