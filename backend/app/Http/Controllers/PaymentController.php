<?php

namespace App\Http\Controllers;

use App\Models\DriverPayment;
use App\Models\PlatformSetting;
use App\Services\DriverPolicyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class PaymentController extends Controller
{
    public function __construct(
        private readonly DriverPolicyService $driverPolicy,
    ) {}

    // ─── Driver ───────────────────────────────────────────────────────────────

    /**
     * Driver signals a payment, with optional proof file.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount'      => ['required', 'numeric', 'min:0.01'],
            'driver_note' => ['nullable', 'string', 'max:1000'],
            'proof'       => ['nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,pdf'],
        ]);

        $user = $request->user();

        // ── Guard 1: Driver must actually owe something ─────────────────────
        // Use all-time balance (total owed − total confirmed paid) so it
        // always matches what the earnings page shows as "outstanding".
        $deliveredOrders = $user->ordersAsDriver()
            ->where('status', 'delivered')
            ->get(['id', 'platform_fee', 'updated_at']);

        $totalOwed = (float) $deliveredOrders->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );

        $confirmedPaid = (float) DriverPayment::where('driver_id', $user->id)
            ->where('status', 'confirmed')
            ->sum('amount');

        $outstanding = max(0.0, round($totalOwed - $confirmedPaid, 2));

        if ($outstanding <= 0) {
            return response()->json([
                'message' => 'You have no outstanding balance — nothing to submit.',
                'errors'  => [
                    'amount' => ['You do not owe the system anything right now.'],
                ],
            ], 422);
        }

        // ── Guard 2: Prevent submitting money that is already pending ───────
        // Any pending (unreviewed) submissions should be subtracted from what
        // the driver can still submit. This stops the same owed amount from
        // being claimed twice while the admin is still reviewing.
        $pendingAmount = (float) DriverPayment::where('driver_id', $user->id)
            ->where('status', 'pending')
            ->sum('amount');

        $remainingToSubmit = max(0.0, $outstanding - $pendingAmount);

        if ($remainingToSubmit <= 0) {
            return response()->json([
                'message' => 'You already have a pending submission covering your balance. Please wait for the admin to review it.',
                'errors'  => [
                    'amount' => ['A pending submission already covers what you owe. You cannot submit the same amount twice.'],
                ],
            ], 422);
        }

        // Allow a tiny tolerance for floating-point rounding (1 cent).
        if ((float) $validated['amount'] > $remainingToSubmit + 0.01) {
            return response()->json([
                'message' => 'Amount exceeds what you still owe after pending submissions.',
                'errors'  => [
                    'amount' => [sprintf(
                        'You can submit at most R %.2f (balance outstanding R %.2f minus pending R %.2f).',
                        $remainingToSubmit,
                        $outstanding,
                        $pendingAmount
                    )],
                ],
            ], 422);
        }

        $proofPath = null;
        $proofType = null;

        if ($request->hasFile('proof') && $request->file('proof')->isValid()) {
            $file      = $request->file('proof');
            $proofPath = $file->store('payment_proofs', 'public');
            $proofType = in_array(strtolower($file->getClientOriginalExtension()), ['pdf']) ? 'pdf' : 'image';
        }

        $payment = DriverPayment::create([
            'driver_id'       => $user->id,
            'amount'          => $validated['amount'],
            'driver_note'     => $validated['driver_note'] ?? null,
            'proof_file'      => $proofPath,
            'proof_file_type' => $proofType,
        ]);

        return response()->json([
            'message' => 'Payment submitted. Admin will review it shortly.',
            'payment' => $payment,
        ], 201);
    }

    /**
     * Driver's own payment history.
     */
    public function myPayments(Request $request): JsonResponse
    {
        $payments = DriverPayment::where('driver_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->paginate(15, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($payments);
    }

    /**
     * Full driver stats: balance, cooperation score, payment breakdown, latest claim.
     */
    public function myStats(Request $request): JsonResponse
    {
        $user = $request->user();

        // Delivery stats — sum the snapshotted commission on each order so
        // later changes to prices or the commission % never rewrite history.
        $deliveredOrders = $user->ordersAsDriver()
            ->where('status', 'delivered')
            ->get(['id', 'platform_fee', 'updated_at']);

        $totalDeliveries = $deliveredOrders->count();
        $totalAccepted   = $user->ordersAsDriver()
            ->whereIn('status', ['accepted', 'in_progress', 'delivered', 'cancelled'])
            ->count();

        // Payment stats — snapshotted commission only; rows with NULL are
        // treated as 0 (should only happen for very old historical orders).
        $totalOwed      = (float) $deliveredOrders->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );
        $confirmedPaid  = (float) DriverPayment::where('driver_id', $user->id)->where('status', 'confirmed')->sum('amount');
        $pendingAmount  = (float) DriverPayment::where('driver_id', $user->id)->where('status', 'pending')->sum('amount');
        $confirmedCount = DriverPayment::where('driver_id', $user->id)->where('status', 'confirmed')->count();
        $pendingCount   = DriverPayment::where('driver_id', $user->id)->where('status', 'pending')->count();
        $rejectedCount  = DriverPayment::where('driver_id', $user->id)->where('status', 'rejected')->count();
        $totalSubmitted = DriverPayment::where('driver_id', $user->id)->count();
        $outstanding    = max(0.0, $totalOwed - $confirmedPaid);

        // ── Current billing cycle ────────────────────────────────────────────
        // Find the most recent confirmed payment so we can count only deliveries
        // made AFTER that point — this way the balance resets to R0 once paid
        // and only accumulates from new deliveries going forward.
        $lastConfirmedAt = DriverPayment::where('driver_id', $user->id)
            ->where('status', 'confirmed')
            ->orderByDesc('reviewed_at')
            ->value('reviewed_at');

        // Cycle deliveries use the same snapshotted-fee approach so that
        // a fee change mid-cycle doesn't rewrite what this cycle owes.
        $cycleOrders = $deliveredOrders->when(
            $lastConfirmedAt,
            fn ($c) => $c->filter(fn ($o) => $o->updated_at > $lastConfirmedAt)
        );

        $cycleDeliveries = $cycleOrders->count();
        $cycleOwed       = (float) $cycleOrders->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );

        // ── Cooperation score (0–100) ────────────────────────────────────────
        // Delivery component (40 pts): delivered / accepted ratio
        $deliveryScore = $totalAccepted > 0 ? ($totalDeliveries / $totalAccepted) * 40 : 40;

        // Payment component (60 pts): confirmed paid / total owed ratio, minus rejection penalty
        if ($totalOwed <= 0) {
            $paymentScore = 60;
        } else {
            $paidRatio    = min(1.0, $confirmedPaid / $totalOwed);
            $paymentScore = $paidRatio * 60;
            if ($totalSubmitted > 0) {
                $rejectionPenalty = ($rejectedCount / $totalSubmitted) * 10;
                $paymentScore     = max(0, $paymentScore - $rejectionPenalty);
            }
        }

        $cooperationScore = (int) round($deliveryScore + $paymentScore);

        // Rating label
        $ratingLabel = match(true) {
            $cooperationScore >= 90 => 'Excellent',
            $cooperationScore >= 75 => 'Good',
            $cooperationScore >= 60 => 'Average',
            $cooperationScore >= 40 => 'Needs Improvement',
            default                 => 'Poor',
        };

        $ratingStars = match(true) {
            $cooperationScore >= 90 => 5,
            $cooperationScore >= 75 => 4,
            $cooperationScore >= 60 => 3,
            $cooperationScore >= 40 => 2,
            default                 => 1,
        };

        // Latest payment claim
        $latestPayment = DriverPayment::where('driver_id', $user->id)
            ->orderBy('created_at', 'desc')
            ->first();

        return response()->json([
            // Balance — current cycle (resets after each confirmed payment)
            'commission_percent'    => PlatformSetting::getCommissionPercent(),
            'total_deliveries'      => $totalDeliveries,
            'cycle_deliveries'      => $cycleDeliveries,   // deliveries since last payment
            'cycle_owed'            => $cycleOwed,          // commission for those deliveries (resets to 0)
            'total_owed'            => $totalOwed,          // all-time (for cooperation score)
            'total_confirmed_paid'  => $confirmedPaid,
            'total_pending_amount'  => $pendingAmount,
            'balance_outstanding'   => $outstanding,        // real payable amount
            'last_confirmed_at'     => $lastConfirmedAt,
            // Payment counts
            'confirmed_count'       => $confirmedCount,
            'pending_count'         => $pendingCount,
            'rejected_count'        => $rejectedCount,
            'total_submitted'       => $totalSubmitted,
            // Cooperation
            'cooperation_score'     => $cooperationScore,
            'rating_label'          => $ratingLabel,
            'rating_stars'          => $ratingStars,
            // Latest claim for status tracker
            'latest_payment'        => $latestPayment,
        ]);
    }

    /**
     * How much the current driver owes (platform fee outstanding).
     * @deprecated Use myStats instead.
     */
    public function myBalance(Request $request): JsonResponse
    {
        $user = $request->user();

        // Sum the snapshotted commission on each delivered order so historical
        // totals stay stable even when the admin changes prices or the
        // commission percent later.
        $deliveredOrders = $user->ordersAsDriver()
            ->where('status', 'delivered')
            ->get(['id', 'platform_fee']);

        $deliveries = $deliveredOrders->count();
        $totalOwed  = (float) $deliveredOrders->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );
        $totalPaid  = (float) DriverPayment::where('driver_id', $user->id)->where('status', 'confirmed')->sum('amount');

        return response()->json([
            'commission_percent'  => PlatformSetting::getCommissionPercent(),
            'total_deliveries'    => $deliveries,
            'total_owed'          => $totalOwed,
            'total_paid'          => $totalPaid,
            'balance_outstanding' => max(0, $totalOwed - $totalPaid),
        ]);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    /**
     * Admin list of all payment submissions.
     */
    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status');

        $query = DriverPayment::with('driver:id,name,email')
            ->orderByRaw("FIELD(status, 'pending', 'confirmed', 'rejected')")
            ->orderBy('created_at', 'desc');

        if ($status) {
            $query->where('status', $status);
        }

        $payments = $query->paginate(20, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($payments);
    }

    /**
     * Pending payments count (for admin badge).
     */
    public function pendingCount(): JsonResponse
    {
        return response()->json([
            'count' => DriverPayment::where('status', 'pending')->count(),
        ]);
    }

    /**
     * Admin confirms a payment.
     */
    public function confirm(Request $request, DriverPayment $payment): JsonResponse
    {
        $validated = $request->validate([
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);

        // Wrap the whole flow in a DB transaction so that the payment update
        // and the driver-profile recompute either both succeed or both roll
        // back. Without this, an error in recompute (e.g. a missing migration)
        // would leave the payment marked confirmed but the driver's balance
        // stale.
        DB::transaction(function () use ($payment, $request, $validated) {
            $payment->update([
                'status'      => 'confirmed',
                'admin_note'  => $validated['admin_note'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => Carbon::now(),
            ]);

            // Re-sync the driver's payment_count / outstanding_balance /
            // is_blocked on their profile now that a new payment has cleared.
            // This is what keeps "Earnings" and "Payments" in sync — next
            // time the driver loads either page, the commission-owed and
            // the balance-outstanding numbers will reflect this payment.
            // The service itself handles the case where the migration
            // hasn't been applied yet (logs a warning instead of throwing).
            $payment->loadMissing('driver');
            if ($payment->driver) {
                $this->driverPolicy->recomputeDriverState($payment->driver);
            }
        });

        return response()->json([
            'message' => 'Payment confirmed.',
            'payment' => $payment->fresh('driver'),
        ]);
    }

    /**
     * Admin rejects a payment (e.g. invalid proof).
     */
    public function reject(Request $request, DriverPayment $payment): JsonResponse
    {
        $validated = $request->validate([
            'admin_note' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $payment->update([
            'status'      => 'rejected',
            'admin_note'  => $validated['admin_note'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => Carbon::now(),
        ]);

        return response()->json([
            'message' => 'Payment rejected.',
            'payment' => $payment->fresh('driver'),
        ]);
    }

    /**
     * Delete a payment record (admin only).
     */
    public function destroy(DriverPayment $payment): JsonResponse
    {
        // Remove proof file if present
        if ($payment->proof_file) {
            Storage::disk('public')->delete($payment->proof_file);
        }

        $payment->delete();

        return response()->json(['message' => 'Payment record deleted.']);
    }
}
