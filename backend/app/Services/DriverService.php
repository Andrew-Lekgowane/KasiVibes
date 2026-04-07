<?php

namespace App\Services;

use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

class DriverService
{
    public function __construct(private readonly OrderService $orderService) {}

    /**
     * Paginated list of all pending orders available for any driver to accept.
     */
    public function getAvailableOrders(int $page = 1): LengthAwarePaginator
    {
        return Order::with('customer')
            ->where('status', Order::STATUS_PENDING)
            ->orderBy('created_at', 'asc')
            ->paginate(20, ['*'], 'page', $page);
    }

    /**
     * Assign this driver to a pending order and transition its status to 'accepted'.
     *
     * Business rules enforced here (admin assignments bypass these via AdminService):
     *   - Driver may not hold more than 2 active orders (accepted + in_progress) at once.
     *   - Driver must deliver at least one order before taking on a third.
     *
     * @throws ValidationException  When the order is no longer available or limits are exceeded.
     */
    public function accept(User $driver, Order $order): Order
    {
        if ($order->status !== Order::STATUS_PENDING) {
            throw ValidationException::withMessages([
                'order' => ['This order is no longer available.'],
            ]);
        }

        $activeCount = Order::where('driver_id', $driver->id)
            ->whereIn('status', [Order::STATUS_ACCEPTED, Order::STATUS_IN_PROGRESS])
            ->count();

        if ($activeCount >= 2) {
            throw ValidationException::withMessages([
                'order' => ['You already have 2 active orders. Please deliver at least one before accepting another.'],
            ]);
        }

        $order->update([
            'driver_id' => $driver->id,
            'status'    => Order::STATUS_ACCEPTED,
        ]);

        $this->orderService->logStatus($order, Order::STATUS_ACCEPTED, $driver->id, 'Order accepted by driver');

        return $order->load(['customer', 'driver', 'statusLogs']);
    }

    /**
     * Advance a driver-owned order to the next valid status.
     *
     * Valid transitions:
     *   accepted → in_progress
     *   in_progress → delivered
     *
     * @throws AuthorizationException  When the driver does not own this order.
     * @throws ValidationException     When the transition is not allowed.
     */
    public function updateStatus(User $driver, Order $order, string $status, ?string $note = null): Order
    {
        if ($order->driver_id !== $driver->id) {
            throw new AuthorizationException('You are not assigned to this order.');
        }

        $validTransitions = [
            Order::STATUS_ACCEPTED    => [Order::STATUS_IN_PROGRESS],
            Order::STATUS_IN_PROGRESS => [Order::STATUS_DELIVERED],
        ];

        $allowed = $validTransitions[$order->status] ?? [];

        if (!in_array($status, $allowed, true)) {
            throw ValidationException::withMessages([
                'status' => [
                    "Cannot transition from '{$order->status}' to '{$status}'.",
                ],
            ]);
        }

        // Only one order may be in_progress at a time.
        if ($status === Order::STATUS_IN_PROGRESS) {
            $alreadyInProgress = Order::where('driver_id', $driver->id)
                ->where('status', Order::STATUS_IN_PROGRESS)
                ->where('id', '!=', $order->id)
                ->exists();

            if ($alreadyInProgress) {
                throw ValidationException::withMessages([
                    'status' => ['You already have a delivery in progress. Complete it before starting another.'],
                ]);
            }
        }

        $order->update(['status' => $status]);

        $this->orderService->logStatus($order, $status, $driver->id, $note);

        return $order->load(['customer', 'statusLogs.changedBy']);
    }

    /**
     * Paginated list of all orders assigned to this driver.
     */
    public function getDriverOrders(User $driver, int $page = 1): LengthAwarePaginator
    {
        return Order::with(['customer', 'statusLogs'])
            ->where('driver_id', $driver->id)
            ->orderBy('updated_at', 'desc')
            ->paginate(10, ['*'], 'page', $page);
    }

    // ─── Pricing ──────────────────────────────────────────────────────────────

    /** Hard-coded fallback fee — used only when the DB row is missing. */
    public const PLATFORM_FEE = 20;

    /** Volume tiers available for pricing (litres). */
    public const VOLUME_TIERS = [500, 1000, 2000, 3000, 5000, 10000];

    /**
     * Resolve the effective platform fee for a driver:
     *   1. Driver's custom_platform_fee (if admin has set one)
     *   2. Global fee from platform_settings table
     *   3. Hard-coded fallback (R20)
     */
    public function effectiveFee(User $driver): float
    {
        $custom = $driver->driverProfile?->custom_platform_fee;
        if ($custom !== null) {
            return (float) $custom;
        }
        return PlatformSetting::getFee();
    }

    /**
     * Return this driver's saved delivery prices plus their effective fee.
     */
    public function getPricing(User $driver): array
    {
        return [
            'prices'                    => $driver->driverProfile->delivery_prices ?? [],
            'volume_tiers'              => self::VOLUME_TIERS,
            'effective_fee'             => $this->effectiveFee($driver),
            'has_custom_fee'            => $driver->driverProfile?->custom_platform_fee !== null,
            'global_fee'                => PlatformSetting::getFee(),
        ];
    }

    /**
     * Persist the driver's per-volume prices.
     * Only keys matching VOLUME_TIERS are stored; others are silently dropped.
     *
     * @param  array<string,float>  $prices  e.g. ["1000" => 100, "2000" => 180]
     */
    public function updatePricing(User $driver, array $prices): array
    {
        // Only accept recognised tiers; cast values to float
        $clean = [];
        foreach (self::VOLUME_TIERS as $tier) {
            if (array_key_exists((string) $tier, $prices)) {
                $value = (float) $prices[(string) $tier];
                if ($value > 0) {
                    $clean[(string) $tier] = $value;
                }
            }
        }

        $driver->driverProfile->update(['delivery_prices' => $clean ?: null]);

        return [
            'message'      => 'Pricing saved successfully.',
            'prices'       => $clean,
            'volume_tiers' => self::VOLUME_TIERS,
        ];
    }

    /**
     * Return a full earnings + platform-fee summary for this driver.
     *
     * Uses the driver's custom fee if set, otherwise the global fee.
     * Platform fee is ALWAYS shown regardless of whether the driver has set prices.
     */
    public function getEarnings(User $driver): array
    {
        $delivered = Order::where('driver_id', $driver->id)
            ->where('status', Order::STATUS_DELIVERED)
            ->get(['id', 'quantity_liters']);

        $effectiveFee    = $this->effectiveFee($driver);
        $totalDeliveries = $delivered->count();
        $platformFeeOwed = $totalDeliveries * $effectiveFee;

        $prices     = $driver->driverProfile->delivery_prices ?? [];
        $hasPricing = !empty($prices);

        $breakdown     = [];
        $totalEarnings = 0.0;

        if ($hasPricing) {
            foreach ($delivered->groupBy('quantity_liters') as $qty => $orders) {
                $unitPrice = (float) ($prices[(string) $qty] ?? 0);
                $count     = $orders->count();
                $subtotal  = $count * $unitPrice;
                $totalEarnings += $subtotal;
                $breakdown[] = [
                    'quantity'   => (int) $qty,
                    'count'      => $count,
                    'unit_price' => $unitPrice,
                    'subtotal'   => $subtotal,
                ];
            }
            usort($breakdown, static fn($a, $b) => $a['quantity'] - $b['quantity']);
        }

        return [
            'has_pricing'               => $hasPricing,
            'prices'                    => $prices,
            'volume_tiers'              => self::VOLUME_TIERS,
            'total_deliveries'          => $totalDeliveries,
            'platform_fee_per_delivery' => $effectiveFee,
            'has_custom_fee'            => $driver->driverProfile?->custom_platform_fee !== null,
            'global_fee'                => PlatformSetting::getFee(),
            'platform_fee_owed'         => $platformFeeOwed,
            'total_earnings'            => $hasPricing ? $totalEarnings : null,
            'net_earnings'              => $hasPricing ? max(0.0, $totalEarnings - $platformFeeOwed) : null,
            'breakdown'                 => $breakdown,
        ];
    }
}
