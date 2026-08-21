<?php

namespace App\Services;

use App\Models\Order;
use App\Models\Product;
use Illuminate\Support\Facades\DB;

class MarketplaceInventoryService
{
    public function restoreForCancellation(Order $order): bool
    {
        if ($order->store_id === null) {
            return false;
        }

        return DB::transaction(function () use ($order): bool {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->stock_restored_at !== null) {
                return false;
            }

            $quantities = $lockedOrder->orderItems()
                ->whereNotNull('product_id')
                ->select('product_id', DB::raw('SUM(quantity) as quantity'))
                ->groupBy('product_id')
                ->get();

            foreach ($quantities as $line) {
                Product::query()
                    ->whereKey($line->product_id)
                    ->lockForUpdate()
                    ->first()
                    ?->increment('stock', (int) $line->quantity);
            }

            $lockedOrder->forceFill(['stock_restored_at' => now()])->save();
            $order->setAttribute('stock_restored_at', $lockedOrder->stock_restored_at);

            return true;
        });
    }
}
