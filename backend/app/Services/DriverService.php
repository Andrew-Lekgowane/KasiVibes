<?php

namespace App\Services;

use App\Enums\FulfillmentMethod;
use App\Models\DriverPayment;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class DriverService
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly DriverPolicyService $driverPolicy,
        private readonly DriverTrackingService $tracking,
    ) {}

    /**
     * Paginated list of all pending orders available for any driver to accept.
     */
    public function getAvailableOrders(int $page = 1): LengthAwarePaginator
    {
        $orders = Order::with(['customer', 'supplier', 'store', 'orderItems.product.images'])
            ->where('fulfillment_method', FulfillmentMethod::RequestDriver->value)
            ->whereNull('driver_id')
            ->where(function ($query) {
                $query->where(function ($legacy) {
                    $legacy->whereNull('store_id')->where('status', Order::STATUS_PENDING);
                })->orWhere(function ($marketplace) {
                    $marketplace->whereNotNull('store_id')->where('status', Order::STATUS_READY);
                });
            })
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);

        return $this->hideProtectedDeliveryDetails($orders);
    }

    /**
     * Assign this driver to an available order. Marketplace orders stay ready
     * until the driver explicitly starts delivery.
     *
     * Business rules enforced here (admin assignments bypass these via AdminService):
     *   - Driver may not hold more than 2 active orders (accepted + in_progress) at once.
     *   - Driver must deliver at least one order before taking on a third.
     *
     * @throws ValidationException When the order is no longer available or limits are exceeded.
     */
    public function accept(User $driver, Order $order): Order
    {
        $order = DB::transaction(function () use ($driver, $order): Order {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            $isMarketplace = $lockedOrder->store_id !== null;
            $availableStatus = $isMarketplace ? Order::STATUS_READY : Order::STATUS_PENDING;

            if ($lockedOrder->status !== $availableStatus || $lockedOrder->driver_id !== null) {
                throw ValidationException::withMessages([
                    'order' => ['This order is no longer available.'],
                ]);
            }

            if ($lockedOrder->fulfillment_method !== FulfillmentMethod::RequestDriver->value) {
                throw ValidationException::withMessages([
                    'order' => ['This order is being delivered by its supplier.'],
                ]);
            }

            $this->driverPolicy->assertCanReceiveOrder($driver);

            $activeCount = Order::where('driver_id', $driver->id)
                ->whereIn('status', [Order::STATUS_ACCEPTED, Order::STATUS_READY, Order::STATUS_IN_PROGRESS])
                ->count();

            if ($activeCount >= 2) {
                throw ValidationException::withMessages([
                    'order' => ['You already have 2 active orders. Please deliver at least one before accepting another.'],
                ]);
            }

            $price = $lockedOrder->price !== null ? (float) $lockedOrder->price : 0.0;
            $commission = PlatformSetting::commissionFor($price);
            $assignedStatus = $isMarketplace ? Order::STATUS_READY : Order::STATUS_ACCEPTED;

            $lockedOrder->update([
                'driver_id' => $driver->id,
                'status' => $assignedStatus,
                'platform_fee' => $commission,
            ]);

            $this->orderService->logStatus($lockedOrder, $assignedStatus, $driver->id, 'Order accepted by driver');

            return $lockedOrder;
        });

        return $this->hideProtectedDeliveryDetailsForOrder(
            $order->load(['customer', 'driver', 'statusLogs'])
        );
    }

    /**
     * Advance a driver-owned order to the next valid status.
     *
     * Valid transitions:
     *   accepted → in_progress
     *
     * @throws AuthorizationException When the driver does not own this order.
     * @throws ValidationException When the transition is not allowed.
     */
    public function updateStatus(User $driver, Order $order, string $status, ?string $note = null): Order
    {
        if ($order->driver_id !== $driver->id) {
            throw new AuthorizationException('You are not assigned to this order.');
        }

        $validTransitions = [
            Order::STATUS_ACCEPTED => [Order::STATUS_IN_PROGRESS],
            Order::STATUS_READY => [Order::STATUS_IN_PROGRESS],
        ];

        $allowed = $validTransitions[$order->status] ?? [];

        if (! in_array($status, $allowed, true)) {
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

        return $this->hideProtectedDeliveryDetailsForOrder(
            $order->load(['customer', 'statusLogs.changedBy'])
        );
    }

    /**
     * Driver confirms the delivery is complete. This closes the active job so
     * the driver can continue accepting work; customer confirmation is tracked
     * separately for admin control/audit.
     *
     * @throws AuthorizationException When the driver does not own this order.
     * @throws ValidationException When the order is not actively delivering.
     */
    public function confirmDelivery(User $driver, Order $order): Order
    {
        if ($order->driver_id !== $driver->id) {
            throw new AuthorizationException('You are not assigned to this order.');
        }

        if ($order->driver_delivery_confirmed_at !== null && $order->status === Order::STATUS_DELIVERED) {
            return $this->hideProtectedDeliveryDetailsForOrder(
                $order->load(['customer', 'driver', 'statusLogs.changedBy'])
            );
        }

        if ($order->status !== Order::STATUS_IN_PROGRESS) {
            throw ValidationException::withMessages([
                'order' => ['You can only confirm a delivery that is currently in progress.'],
            ]);
        }

        $order->update([
            'status' => Order::STATUS_DELIVERED,
            'driver_delivery_confirmed_at' => now(),
        ]);

        $this->orderService->logStatus(
            $order,
            Order::STATUS_DELIVERED,
            $driver->id,
            'Delivery confirmed by driver'
        );

        $this->tracking->stopTrackingOrder($order);
        $this->driverPolicy->recomputeDriverState($driver);

        return $this->hideProtectedDeliveryDetailsForOrder(
            $order->load(['customer', 'driver', 'statusLogs.changedBy'])
        );
    }

    /**
     * Paginated list of all orders assigned to this driver.
     */
    public function getDriverOrders(User $driver, int $page = 1): LengthAwarePaginator
    {
        $orders = Order::with(['customer', 'supplier', 'store', 'orderItems.product.images', 'statusLogs'])
            ->where('driver_id', $driver->id)
            ->orderByRaw(
                'CASE WHEN status IN (?, ?, ?) THEN 0 ELSE 1 END',
                [Order::STATUS_IN_PROGRESS, Order::STATUS_ACCEPTED, Order::STATUS_READY]
            )
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);

        return $this->hideProtectedDeliveryDetails($orders);
    }

    /**
     * Release an accepted order back to the pending pool so other drivers
     * can pick it up. Only allowed while the order is still in 'accepted'
     * status (i.e. before the driver starts the delivery).
     *
     * @throws AuthorizationException When the driver does not own this order.
     * @throws ValidationException When the order is already in progress/delivered.
     */
    public function releaseOrder(User $driver, Order $order): Order
    {
        if ($order->driver_id !== $driver->id) {
            throw new AuthorizationException('You are not assigned to this order.');
        }

        if (! in_array($order->status, [Order::STATUS_ACCEPTED, Order::STATUS_READY], true)) {
            throw ValidationException::withMessages([
                'order' => ['You can only release an order before delivery starts.'],
            ]);
        }

        $releasedStatus = $order->store_id !== null ? Order::STATUS_READY : Order::STATUS_PENDING;

        $order->update([
            'driver_id' => null,
            'status' => $releasedStatus,
            'platform_fee' => null,
        ]);

        $this->orderService->logStatus($order, $releasedStatus, $driver->id, 'Order released by driver');
        $this->tracking->stopTrackingDriverOrder($driver, $order);

        return $this->hideProtectedDeliveryDetailsForOrder(
            $order->load(['customer', 'statusLogs.changedBy'])
        );
    }

    /**
     * Full earnings + platform-commission summary for this driver.
     *
     * Earnings = sum(order.price) on delivered orders MINUS sum(order.platform_fee).
     * Both numbers are snapshotted at order time, so changing global prices or
     * the admin commission percent later never rewrites past earnings.
     */
    public function getEarnings(User $driver): array
    {
        $delivered = Order::where('driver_id', $driver->id)
            ->where('status', Order::STATUS_DELIVERED)
            ->get(['id', 'quantity_liters', 'platform_fee', 'price']);

        $totalDeliveries = $delivered->count();

        // Sum snapshotted commission amounts owed to admin for delivered orders.
        // This is the GROSS commission across all deliveries — before any
        // payments the driver has actually made.
        $platformFeeOwed = (float) $delivered->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );

        // Sum snapshotted customer prices (gross earnings before commission).
        $totalEarnings = (float) $delivered->sum(
            fn ($o) => $o->price !== null ? (float) $o->price : 0.0
        );

        // ── Sync with DriverPayment ─────────────────────────────────────────
        // When the driver submits a payment and the admin approves it, the
        // amount needs to show up on the earnings page too so the driver can
        // see "yes, this has been paid and approved". We expose three extra
        // numbers so the UI can render the status properly:
        //
        //   platform_fee_paid        — sum of admin-confirmed payments
        //   platform_fee_pending     — sum of submissions still in review
        //   platform_fee_outstanding — owed - paid (what's still actually due)
        $platformFeePaid = (float) DriverPayment::where('driver_id', $driver->id)
            ->where('status', 'confirmed')
            ->sum('amount');

        $platformFeePending = (float) DriverPayment::where('driver_id', $driver->id)
            ->where('status', 'pending')
            ->where(function ($query) {
                $query->where('payment_method', 'manual')
                    ->orWhereNotNull('provider_reference');
            })
            ->sum('amount');

        $platformFeeOutstanding = max(0.0, round($platformFeeOwed - $platformFeePaid, 2));
        $threshold = $this->driverPolicy->getMinimumPaymentThreshold($driver);
        $thresholdPercent = $threshold > 0 ? min(100, round(($platformFeeOutstanding / $threshold) * 100)) : 0;
        $paymentWarning = $this->paymentWarning($platformFeeOutstanding, $threshold);

        // Per-tier breakdown from the snapshotted prices (so fee/price
        // changes don't rewrite what the driver sees here either).
        $breakdown = [];
        foreach ($delivered->groupBy('quantity_liters') as $qty => $orders) {
            $count = $orders->count();
            $subtotal = (float) $orders->sum(
                fn ($o) => $o->price !== null ? (float) $o->price : 0.0
            );
            $unitPrice = $count > 0 ? round($subtotal / $count, 2) : 0.0;
            $breakdown[] = [
                'quantity' => (int) $qty,
                'count' => $count,
                'unit_price' => $unitPrice,
                'subtotal' => $subtotal,
            ];
        }
        usort($breakdown, static fn ($a, $b) => $a['quantity'] - $b['quantity']);

        return [
            'prices' => PlatformSetting::getDeliveryPrices(),
            'volume_tiers' => PlatformSetting::getVolumeTiers(),
            'commission_percent' => PlatformSetting::getCommissionPercent(),
            'total_deliveries' => $totalDeliveries,
            // Commission split — lets the UI show owed vs paid vs outstanding.
            'platform_fee_owed' => $platformFeeOwed,
            'platform_fee_paid' => $platformFeePaid,
            'platform_fee_pending' => $platformFeePending,
            'platform_fee_outstanding' => $platformFeeOutstanding,
            'payment_threshold' => $threshold,
            'threshold_percent' => $thresholdPercent,
            'payment_warning_level' => $paymentWarning['level'],
            'payment_warning_message' => $paymentWarning['message'],
            'is_payment_blocked' => $platformFeeOutstanding >= $threshold,
            // True when everything owed has been paid and approved.
            'all_settled' => $platformFeeOutstanding <= 0.0 && $platformFeeOwed > 0.0,
            'total_earnings' => $totalEarnings,
            'net_earnings' => max(0.0, $totalEarnings - $platformFeeOwed),
            'breakdown' => $breakdown,
        ];
    }

    private function hideProtectedDeliveryDetails(LengthAwarePaginator $orders): LengthAwarePaginator
    {
        $orders->getCollection()->transform(
            fn (Order $order) => $this->hideProtectedDeliveryDetailsForOrder($order)
        );

        return $orders;
    }

    private function hideProtectedDeliveryDetailsForOrder(Order $order): Order
    {
        if ($order->status === Order::STATUS_IN_PROGRESS) {
            return $order;
        }

        $order->setAttribute('lat', null);
        $order->setAttribute('lng', null);
        $order->setAttribute('notes', null);

        $this->hideCustomerDetails($order);

        return $order;
    }

    private function hideCustomerDetails(Order $order): void
    {
        if ($order->relationLoaded('customer') && $order->customer) {
            $order->customer->makeHidden([
                'email',
                'phone',
                'name',
                'default_latitude',
                'default_longitude',
                'saved_locations',
            ]);
        }

        if (! $order->relationLoaded('statusLogs')) {
            return;
        }

        $order->statusLogs->each(function ($log): void {
            if ($log->relationLoaded('changedBy') && $log->changedBy?->isCustomer()) {
                $log->changedBy->makeHidden([
                    'email',
                    'phone',
                    'name',
                    'default_latitude',
                    'default_longitude',
                    'saved_locations',
                ]);
            }
        });
    }

    /**
     * @return array{level: string, message: string|null}
     */
    private function paymentWarning(float $outstanding, float $threshold): array
    {
        if ($threshold <= 0 || $outstanding <= 0) {
            return ['level' => 'none', 'message' => null];
        }

        if ($outstanding >= $threshold) {
            return [
                'level' => 'blocked',
                'message' => sprintf(
                    'You have reached your R %.2f payment limit. Please pay your outstanding balance before accepting more orders.',
                    $threshold
                ),
            ];
        }

        if ($outstanding >= ($threshold * 0.75)) {
            return [
                'level' => 'near_limit',
                'message' => sprintf(
                    'You are getting close to your R %.2f payment limit. Paying soon will keep your account ready for new orders.',
                    $threshold
                ),
            ];
        }

        return ['level' => 'none', 'message' => null];
    }
}
