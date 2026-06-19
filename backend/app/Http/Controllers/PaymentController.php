<?php

namespace App\Http\Controllers;

use App\Http\Requests\ConfirmDriverPaymentRequest;
use App\Http\Requests\InitiateDriverPayfastRequest;
use App\Http\Requests\RejectDriverPaymentRequest;
use App\Http\Requests\StoreDriverPaymentRequest;
use App\Models\DriverPayment;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\DriverPolicyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PaymentController extends Controller
{
    public function __construct(
        private readonly DriverPolicyService $driverPolicy,
        private readonly AuditLogService $auditLog,
    ) {}

    // ─── Driver ───────────────────────────────────────────────────────────────

    public function payfastStatus(): JsonResponse
    {
        return response()->json([
            'enabled' => PlatformSetting::isPayfastEnabled(),
            'message' => PlatformSetting::getPayfastDisabledMessage(),
            'sandbox' => (bool) config('payfast.sandbox'),
            'configured' => $this->payfastIsConfigured(),
        ]);
    }

    public function initiatePayfast(InitiateDriverPayfastRequest $request): JsonResponse
    {
        if (!PlatformSetting::isPayfastEnabled()) {
            return response()->json([
                'message' => PlatformSetting::getPayfastDisabledMessage(),
            ], 423);
        }

        if (!$this->payfastIsConfigured()) {
            return response()->json([
                'message' => 'Online payments are not fully configured yet. Please use EFT or try again later.',
            ], 503);
        }

        $validated = $request->validated();

        $user = $request->user();
        $balance = $this->driverBalance($user);

        if ($balance['outstanding'] <= 0) {
            return response()->json([
                'message' => 'You have no outstanding balance to pay.',
                'errors' => ['amount' => ['You do not owe the system anything right now.']],
            ], 422);
        }

        if ($balance['remaining_to_submit'] <= 0) {
            return response()->json([
                'message' => 'You already have pending payments covering your outstanding balance.',
                'errors' => ['amount' => ['Please wait for your pending payment to clear before starting another payment.']],
            ], 422);
        }

        $amount = round((float) $validated['amount'], 2);

        if ($amount > $balance['remaining_to_submit'] + 0.01) {
            return response()->json([
                'message' => sprintf('You can pay at most R %.2f right now.', $balance['remaining_to_submit']),
                'errors' => ['amount' => ['Amount exceeds the balance still payable after pending payments.']],
            ], 422);
        }

        $payment = DriverPayment::create([
            'driver_id' => $user->id,
            'amount' => $amount,
            'payment_method' => 'payfast',
            'external_reference' => $this->newPaymentReference($user),
            'driver_note' => 'PayFast online payment initiated.',
        ]);

        $frontendUrl = rtrim((string) config('payfast.frontend_url'), '/');
        $backendUrl = rtrim((string) config('payfast.backend_url'), '/');

        $fields = [
            'merchant_id' => (string) config('payfast.merchant_id'),
            'merchant_key' => (string) config('payfast.merchant_key'),
            'return_url' => $frontendUrl . '/driver/payments?payfast=return',
            'cancel_url' => $frontendUrl . '/driver/payments?payfast=cancel',
            'notify_url' => $backendUrl . '/api/payments/payfast/notify',
            'name_first' => $this->splitFirstName($user->name),
            'name_last' => $this->splitLastName($user->name),
            'email_address' => $user->email,
            'm_payment_id' => $payment->external_reference,
            'amount' => number_format($amount, 2, '.', ''),
            'item_name' => 'WaterDrops driver commission payment',
            'item_description' => 'Payment towards outstanding WaterDrops platform commission.',
            'custom_int1' => (string) $payment->id,
        ];

        $fields['signature'] = $this->generatePayfastSignature($fields);

        return response()->json([
            'action_url' => (bool) config('payfast.sandbox') ? config('payfast.sandbox_url') : config('payfast.live_url'),
            'fields' => $fields,
            'payment' => $payment,
            'message' => 'Redirecting to PayFast.',
        ], 201);
    }

    /**
     * Driver signals a payment, with optional proof file.
     */
    public function store(StoreDriverPaymentRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = $request->user();
        $balance = $this->driverBalance($user);
        $outstanding = $balance['outstanding'];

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
        $pendingAmount = $balance['pending_amount'];
        $remainingToSubmit = $balance['remaining_to_submit'];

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
            'payment_method'  => 'manual',
            'driver_note'     => $validated['driver_note'] ?? null,
            'proof_file'      => $proofPath,
            'proof_file_type' => $proofType,
        ]);

        return response()->json([
            'message' => 'Payment submitted. Admin will review it shortly.',
            'payment' => $payment,
        ], 201);
    }

    public function payfastNotify(Request $request): JsonResponse
    {
        $payload = $request->all();
        $reference = (string) ($payload['m_payment_id'] ?? '');
        $signature = (string) ($payload['signature'] ?? '');

        if ($reference === '' || $signature === '') {
            Log::warning('PayFast ITN missing reference or signature.', ['payload' => $payload]);
            return response()->json(['message' => 'Invalid notification.'], 400);
        }

        if (!$this->payfastSignatureMatches($payload, $signature)) {
            Log::warning('PayFast ITN signature mismatch.', ['reference' => $reference]);
            return response()->json(['message' => 'Invalid signature.'], 400);
        }

        $payment = DriverPayment::where('external_reference', $reference)
            ->where('payment_method', 'payfast')
            ->first();

        if (!$payment) {
            Log::warning('PayFast ITN payment not found.', ['reference' => $reference]);
            return response()->json(['message' => 'Payment not found.'], 404);
        }

        $gross = round((float) ($payload['amount_gross'] ?? $payload['amount'] ?? 0), 2);
        if (abs($gross - (float) $payment->amount) > 0.01) {
            Log::warning('PayFast ITN amount mismatch.', [
                'reference' => $reference,
                'expected' => $payment->amount,
                'received' => $gross,
            ]);
            return response()->json(['message' => 'Amount mismatch.'], 400);
        }

        $paymentStatus = strtoupper((string) ($payload['payment_status'] ?? ''));

        DB::transaction(function () use ($payment, $payload, $paymentStatus) {
            if ($paymentStatus === 'COMPLETE' && $payment->status !== 'confirmed') {
                $payment->update([
                    'status' => 'confirmed',
                    'provider_reference' => $payload['pf_payment_id'] ?? null,
                    'provider_payload' => $payload,
                    'admin_note' => 'Automatically confirmed by PayFast.',
                    'reviewed_at' => Carbon::now(),
                    'paid_at' => Carbon::now(),
                ]);

                $payment->loadMissing('driver');
                if ($payment->driver) {
                    $this->driverPolicy->recomputeDriverState($payment->driver);
                }
            } else {
                $payment->update([
                    'provider_reference' => $payload['pf_payment_id'] ?? $payment->provider_reference,
                    'provider_payload' => $payload,
                ]);
            }
        });

        return response()->json(['message' => 'OK']);
    }

    /**
     * Driver's own payment history.
     */
    public function myPayments(Request $request): JsonResponse
    {
        $payments = DriverPayment::where('driver_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', (int) $request->query('page', 1));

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
        $pendingAmount  = $this->pendingSubmittedAmount($user->id);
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
        $threshold = $this->driverPolicy->getMinimumPaymentThreshold($user);
        $thresholdPercent = $threshold > 0 ? min(100, round(($outstanding / $threshold) * 100)) : 0;
        $paymentWarning = $this->paymentWarning($outstanding, $threshold);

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
            'payment_threshold'      => $threshold,
            'threshold_percent'      => $thresholdPercent,
            'payment_warning_level'  => $paymentWarning['level'],
            'payment_warning_message'=> $paymentWarning['message'],
            'is_payment_blocked'     => $outstanding >= $threshold,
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

        $payments = $query->paginate(6, ['*'], 'page', (int) $request->query('page', 1));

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
    public function confirm(ConfirmDriverPaymentRequest $request, DriverPayment $payment): JsonResponse
    {
        $validated = $request->validated();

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

        $freshPayment = $payment->fresh('driver');
        $paymentLabel = $freshPayment->payment_method === 'manual'
            ? 'EFT Payment #' . $freshPayment->id
            : 'Payment #' . $freshPayment->id;

        $this->auditLog->record(
            $request->user(),
            'payment.approved',
            $this->auditLog->actorLabel($request->user()) . ' approved ' . $paymentLabel,
            $freshPayment,
            $paymentLabel,
            [
                'payment_id' => $freshPayment->id,
                'payment_method' => $freshPayment->payment_method,
                'amount' => $freshPayment->amount,
                'driver_id' => $freshPayment->driver_id,
                'driver_name' => $freshPayment->driver?->name,
            ],
        );

        return response()->json([
            'message' => 'Payment confirmed.',
            'payment' => $freshPayment,
        ]);
    }

    /**
     * Admin rejects a payment (e.g. invalid proof).
     */
    public function reject(RejectDriverPaymentRequest $request, DriverPayment $payment): JsonResponse
    {
        $validated = $request->validated();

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

    /**
     * @return array{total_owed: float, confirmed_paid: float, pending_amount: float, outstanding: float, remaining_to_submit: float}
     */
    private function driverBalance(User $user): array
    {
        $deliveredOrders = $user->ordersAsDriver()
            ->where('status', 'delivered')
            ->get(['id', 'platform_fee', 'updated_at']);

        $totalOwed = (float) $deliveredOrders->sum(
            fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
        );

        $confirmedPaid = (float) DriverPayment::where('driver_id', $user->id)
            ->where('status', 'confirmed')
            ->sum('amount');

        $pendingAmount = $this->pendingSubmittedAmount($user->id);

        $outstanding = max(0.0, round($totalOwed - $confirmedPaid, 2));

        return [
            'total_owed' => $totalOwed,
            'confirmed_paid' => $confirmedPaid,
            'pending_amount' => $pendingAmount,
            'outstanding' => $outstanding,
            'remaining_to_submit' => max(0.0, round($outstanding - $pendingAmount, 2)),
        ];
    }

    private function payfastIsConfigured(): bool
    {
        return trim((string) config('payfast.merchant_id')) !== ''
            && trim((string) config('payfast.merchant_key')) !== '';
    }

    private function pendingSubmittedAmount(int $driverId): float
    {
        return (float) DriverPayment::where('driver_id', $driverId)
            ->where('status', 'pending')
            ->where(function ($query) {
                $query->where('payment_method', 'manual')
                    ->orWhereNotNull('provider_reference');
            })
            ->sum('amount');
    }

    /**
     * PayFast signs non-empty fields in the exact payload order. The optional
     * passphrase is appended only server-side and is never returned by the API.
     *
     * @param array<string, mixed> $data
     */
    private function generatePayfastSignature(array $data): string
    {
        unset($data['signature']);

        $pairs = [];
        foreach ($data as $key => $value) {
            if ($value === null || $value === '') {
                continue;
            }
            $pairs[] = $key . '=' . urlencode(trim((string) $value));
        }

        $passphrase = trim((string) config('payfast.passphrase'));
        if ($passphrase !== '') {
            $pairs[] = 'passphrase=' . urlencode($passphrase);
        }

        return md5(implode('&', $pairs));
    }

    /**
     * @param array<string, mixed> $payload
     */
    private function payfastSignatureMatches(array $payload, string $providedSignature): bool
    {
        return hash_equals($this->generatePayfastSignature($payload), $providedSignature);
    }

    private function splitFirstName(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        return $parts[0] ?? 'Driver';
    }

    private function splitLastName(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        return count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : 'WaterDrops';
    }

    private function newPaymentReference(User $user): string
    {
        do {
            $reference = 'WD-' . $user->id . '-' . Str::upper(Str::random(12));
        } while (DriverPayment::where('external_reference', $reference)->exists());

        return $reference;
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
