<?php

namespace App\Services;

use App\Models\DriverPayment;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

/**
 * Progressive driver-payment enforcement.
 *
 * Business rules
 * --------------
 *   1. Threshold tiers
 *        - payment_count <  5 → minimum payable threshold = R50
 *        - payment_count >= 5 → minimum payable threshold = R200
 *
 *   2. A driver whose outstanding_balance has reached (>=) the threshold
 *      for their tier MUST settle the balance before they can receive any
 *      further order assignments.
 *
 *   3. An admin can hard-block a driver via DriverProfile::$is_blocked
 *      regardless of balance. The policy respects that flag.
 *
 * This class is the single source of truth for those rules — controllers
 * and other services should never re-implement the threshold logic
 * inline; they ask this service instead.
 */
class DriverPolicyService
{
    /** Threshold for drivers with fewer than PAYMENT_COUNT_TIER_UP payments. */
    public const THRESHOLD_NEW_DRIVER = 50.00;

    /** Threshold for established drivers (PAYMENT_COUNT_TIER_UP+ payments). */
    public const THRESHOLD_ESTABLISHED_DRIVER = 200.00;

    /** Number of confirmed payments at which a driver graduates to the higher tier. */
    public const PAYMENT_COUNT_TIER_UP = 5;

    // ─── Public API ────────────────────────────────────────────────────────

    /**
     * Return the minimum payment threshold (in Rand) for the given driver,
     * based on how many confirmed payments they have made.
     */
    public function getMinimumPaymentThreshold(User $driver): float
    {
        $count = $this->getPaymentCount($driver);

        return $count < self::PAYMENT_COUNT_TIER_UP
            ? self::THRESHOLD_NEW_DRIVER
            : self::THRESHOLD_ESTABLISHED_DRIVER;
    }

    /**
     * True when the driver's outstanding balance has caught up with (or
     * exceeded) their threshold — they MUST pay before taking anything new.
     */
    public function mustPayBeforeNewOrders(User $driver): bool
    {
        $balance = $this->getOutstandingBalance($driver);

        return $balance >= $this->getMinimumPaymentThreshold($driver);
    }

    /**
     * Final gate: may this driver receive a new order right now?
     *
     * Returns false for any of:
     *   - user is not an approved driver
     *   - driver is suspended or manually blocked
     *   - driver owes >= their threshold
     */
    public function canReceiveOrder(User $driver): bool
    {
        if (! $driver->isDriver()) {
            return false;
        }

        $profile = $driver->driverProfile;

        if ($profile === null || ! $profile->is_approved) {
            return false;
        }

        if ((bool) ($profile->is_suspended ?? false)) {
            return false;
        }

        if ((bool) ($profile->is_blocked ?? false)) {
            return false;
        }

        return ! $this->mustPayBeforeNewOrders($driver);
    }

    /**
     * Throwing variant for service/controller flows that want to surface
     * a 422 validation error with a clear, driver-facing message.
     *
     * @throws ValidationException
     */
    public function assertCanReceiveOrder(User $driver): void
    {
        if ($this->canReceiveOrder($driver)) {
            return;
        }

        $profile = $driver->driverProfile;
        $threshold = $this->getMinimumPaymentThreshold($driver);
        $balance = $this->getOutstandingBalance($driver);

        // Pick the most relevant reason so the UI shows the right message.
        if ($profile === null || ! $profile->is_approved) {
            throw ValidationException::withMessages([
                'driver' => ['Driver account is not approved and cannot receive orders.'],
            ]);
        }

        if ((bool) ($profile->is_suspended ?? false)) {
            throw ValidationException::withMessages([
                'driver' => ['Driver is suspended and cannot receive new orders.'],
            ]);
        }

        throw ValidationException::withMessages([
            'driver' => [sprintf(
                'Driver is blocked from receiving new orders. Outstanding balance R %.2f has reached the R %.2f threshold. The balance must be paid before accepting new orders.',
                $balance,
                $threshold
            )],
        ]);
    }

    // ─── State synchronisation ─────────────────────────────────────────────

    /**
     * Re-derive payment_count, outstanding_balance and is_blocked on the
     * driver's profile from their payment + delivery history.
     *
     * Call this:
     *   - after a DriverPayment is confirmed by an admin
     *   - after an Order transitions to delivered (platform_fee accrues)
     *   - on demand (e.g. a nightly job) to self-heal any drift
     */
    public function recomputeDriverState(User $driver): DriverProfile
    {
        $profile = $driver->driverProfile;

        if ($profile === null) {
            throw new \RuntimeException(
                "User #{$driver->id} has no driver profile; cannot recompute payment state."
            );
        }

        // If the payment-policy migration hasn't been applied yet, there are
        // no columns to write to. Log once and bail out without crashing.
        if (! $this->policyColumnsExist()) {
            Log::warning(
                'DriverPolicyService::recomputeDriverState skipped for user #'.$driver->id
                .' — driver_profiles is missing payment_count/outstanding_balance/is_blocked. '
                .'Run: php artisan migrate'
            );

            return $profile;
        }

        $paymentCount = (int) DriverPayment::where('driver_id', $driver->id)
            ->where('status', 'confirmed')
            ->count();

        $totalOwed = (float) Order::where('driver_id', $driver->id)
            ->where('status', Order::STATUS_DELIVERED)
            ->sum('platform_fee');

        $totalPaid = (float) DriverPayment::where('driver_id', $driver->id)
            ->where('status', 'confirmed')
            ->sum('amount');

        $outstanding = max(0.0, round($totalOwed - $totalPaid, 2));

        $threshold = $paymentCount < self::PAYMENT_COUNT_TIER_UP
            ? self::THRESHOLD_NEW_DRIVER
            : self::THRESHOLD_ESTABLISHED_DRIVER;

        $isBlocked = $outstanding >= $threshold;

        $profile->forceFill([
            'payment_count' => $paymentCount,
            'outstanding_balance' => $outstanding,
            // Auto-block crosses threshold; auto-unblock when paid back down.
            // An admin-set hard block (via a separate flow) should live in
            // its own column if needed — this one is policy-driven.
            'is_blocked' => $isBlocked,
        ])->save();

        if ($isBlocked) {
            $this->returnAcceptedOrdersToPool($driver);
        }

        return $profile->refresh();
    }

    /**
     * True when the driver_profiles table has all three columns the policy
     * needs. Lets the rest of the codebase keep working if the migration
     * hasn't been applied yet.
     */
    public function policyColumnsExist(): bool
    {
        return Schema::hasColumns('driver_profiles', [
            'payment_count',
            'outstanding_balance',
            'is_blocked',
        ]);
    }

    // ─── Internals ─────────────────────────────────────────────────────────

    private function getPaymentCount(User $driver): int
    {
        return (int) ($driver->driverProfile?->payment_count ?? 0);
    }

    private function getOutstandingBalance(User $driver): float
    {
        return (float) ($driver->driverProfile?->outstanding_balance ?? 0.0);
    }

    /**
     * When a driver crosses the payment threshold, any accepted deliveries
     * they have not started yet are returned so another driver can take them.
     */
    private function returnAcceptedOrdersToPool(User $driver): void
    {
        Order::where('driver_id', $driver->id)
            ->whereIn('status', [Order::STATUS_ACCEPTED, Order::STATUS_READY])
            ->get()
            ->each(function (Order $order) use ($driver): void {
                $releasedStatus = $order->store_id !== null ? Order::STATUS_READY : Order::STATUS_PENDING;
                $order->update([
                    'driver_id' => null,
                    'status' => $releasedStatus,
                    'platform_fee' => null,
                ]);

                OrderStatusLog::create([
                    'order_id' => $order->id,
                    'status' => $releasedStatus,
                    'changed_by' => $driver->id,
                    'note' => 'Returned to available orders because the driver reached the payment limit.',
                ]);
            });
    }
}
