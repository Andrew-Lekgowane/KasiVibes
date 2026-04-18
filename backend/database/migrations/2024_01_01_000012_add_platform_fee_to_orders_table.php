<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Snapshot the platform fee onto each order at the moment it is taken
     * (accepted by a driver or assigned by an admin). This guarantees that
     * changing the global or per-driver fee later does NOT retroactively
     * alter what was owed on already-taken orders.
     *
     * Only orders that have already been "taken" (accepted / in_progress /
     * delivered / cancelled-after-acceptance) get backfilled. Pending orders
     * stay NULL — their fee will be locked in when a driver accepts them.
     */
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('platform_fee', 10, 2)->nullable()->after('notes')
                  ->comment('Platform fee locked in when the driver took this order. NULL until accepted.');
        });

        // ── Backfill existing orders ────────────────────────────────────────
        // For each already-assigned order we snapshot what the current
        // effective fee would have been: driver's custom fee if set,
        // otherwise the current global fee. Best available approximation
        // since we don't have historical fee-change data yet.
        $globalFee = (float) (DB::table('platform_settings')->value('platform_fee') ?? 20.00);

        DB::table('orders')
            ->whereNotNull('driver_id')
            ->whereNull('platform_fee')
            ->orderBy('id')
            ->chunkById(500, function ($orders) use ($globalFee) {
                foreach ($orders as $order) {
                    $custom = DB::table('driver_profiles')
                        ->where('user_id', $order->driver_id)
                        ->value('custom_platform_fee');

                    $fee = $custom !== null ? (float) $custom : $globalFee;

                    DB::table('orders')
                        ->where('id', $order->id)
                        ->update(['platform_fee' => $fee]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('platform_fee');
        });
    }
};
