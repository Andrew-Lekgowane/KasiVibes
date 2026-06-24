<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateOrderRequest;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Services\OrderService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function __construct(private readonly OrderService $orderService) {}

    public function store(CreateOrderRequest $request): JsonResponse
    {
        $order = $this->orderService->create($request->user(), $request->validated());

        return response()->json($order, 201);
    }

    public function myOrders(Request $request): JsonResponse
    {
        $orders = $this->orderService->getCustomerOrders(
            $request->user(),
            (int) $request->query('page', 1)
        );

        return response()->json($orders);
    }

    public function show(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->orderService->findForUser($order, $request->user());

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        }
    }

    public function cancel(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->orderService->cancelOrder($request->user(), $order);

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function confirmDelivery(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->orderService->confirmDelivery($request->user(), $order);

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    /**
     * Current global price list so the customer can see what they'd pay
     * before placing an order. Available to any visitor.
     */
    public function pricing(): JsonResponse
    {
        return response()
            ->json($this->orderService->getPublicPricing())
            ->header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    }

    public function initiatePayfast(Request $request, Order $order): JsonResponse
    {
        if ($order->customer_id !== $request->user()->id) {
            return response()->json(['message' => 'You do not have access to this order.'], 403);
        }

        if (!Schema::hasColumns('orders', ['payment_method', 'payment_status', 'payment_reference'])) {
            return response()->json([
                'message' => 'Order online payments are not installed yet. Please run the latest database migrations, then try again.',
            ], 422);
        }

        if (!PlatformSetting::isCustomerPayfastEnabled()) {
            return response()->json(['message' => PlatformSetting::getCustomerPayfastDisabledMessage()], 423);
        }

        if (!$this->payfastIsConfigured()) {
            return response()->json([
                'message' => 'Online payments are not fully configured yet. Please choose pay on delivery.',
            ], 503);
        }

        if ($order->payment_status === Order::PAYMENT_STATUS_PAID) {
            return response()->json(['message' => 'This order has already been paid.'], 422);
        }

        $reference = $order->payment_reference ?: $this->newOrderPaymentReference($order);
        $order->update([
            'payment_method' => Order::PAYMENT_METHOD_PAYFAST,
            'payment_status' => Order::PAYMENT_STATUS_PENDING,
            'payment_reference' => $reference,
        ]);

        $frontendUrl = rtrim((string) config('payfast.frontend_url'), '/');
        $backendUrl = rtrim((string) config('payfast.backend_url'), '/');
        $amount = number_format((float) $order->price, 2, '.', '');
        $user = $request->user();

        $fields = [
            'merchant_id' => (string) config('payfast.merchant_id'),
            'merchant_key' => (string) config('payfast.merchant_key'),
            'return_url' => $frontendUrl . '/customer/orders/' . $order->id . '?payment=return',
            'cancel_url' => $frontendUrl . '/customer/orders/' . $order->id . '?payment=cancel',
            'notify_url' => $backendUrl . '/api/orders/payfast/notify',
            'name_first' => $this->splitFirstName($user->name),
            'name_last' => $this->splitLastName($user->name),
            'email_address' => $user->email,
            'm_payment_id' => $reference,
            'amount' => $amount,
            'item_name' => 'WaterDrops order #' . $order->id,
            'item_description' => 'Water delivery order payment.',
            'custom_int1' => (string) $order->id,
        ];
        $fields['signature'] = $this->generatePayfastSignature($fields);

        return response()->json([
            'action_url' => (bool) config('payfast.sandbox') ? config('payfast.sandbox_url') : config('payfast.live_url'),
            'fields' => $fields,
            'order' => $order->fresh(),
            'message' => 'Redirecting to PayFast.',
        ]);
    }

    public function payfastNotify(Request $request): JsonResponse
    {
        $payload = $request->all();
        $reference = (string) ($payload['m_payment_id'] ?? '');
        $signature = (string) ($payload['signature'] ?? '');

        if ($reference === '' || $signature === '') {
            Log::warning('Customer PayFast ITN missing reference or signature.', ['payload' => $payload]);
            return response()->json(['message' => 'Invalid notification.'], 400);
        }

        if (!$this->payfastSignatureMatches($payload, $signature)) {
            Log::warning('Customer PayFast ITN signature mismatch.', ['reference' => $reference]);
            return response()->json(['message' => 'Invalid signature.'], 400);
        }

        $order = Order::where('payment_reference', $reference)->first();
        if (!$order) {
            Log::warning('Customer PayFast ITN order not found.', ['reference' => $reference]);
            return response()->json(['message' => 'Order not found.'], 404);
        }

        $gross = round((float) ($payload['amount_gross'] ?? $payload['amount'] ?? 0), 2);
        if (abs($gross - (float) $order->price) > 0.01) {
            Log::warning('Customer PayFast ITN amount mismatch.', [
                'reference' => $reference,
                'expected' => $order->price,
                'received' => $gross,
            ]);
            return response()->json(['message' => 'Amount mismatch.'], 400);
        }

        $paymentStatus = strtoupper((string) ($payload['payment_status'] ?? ''));

        DB::transaction(function () use ($order, $payload, $paymentStatus) {
            if ($paymentStatus === 'COMPLETE' && $order->payment_status !== Order::PAYMENT_STATUS_PAID) {
                $order->update([
                    'payment_status' => Order::PAYMENT_STATUS_PAID,
                    'payment_provider_reference' => $payload['pf_payment_id'] ?? null,
                    'payment_provider_payload' => $payload,
                    'paid_at' => Carbon::now(),
                ]);
            } else {
                $order->update([
                    'payment_provider_reference' => $payload['pf_payment_id'] ?? $order->payment_provider_reference,
                    'payment_provider_payload' => $payload,
                ]);
            }
        });

        return response()->json(['message' => 'OK']);
    }

    private function payfastIsConfigured(): bool
    {
        return trim((string) config('payfast.merchant_id')) !== ''
            && trim((string) config('payfast.merchant_key')) !== '';
    }

    /**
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

    private function newOrderPaymentReference(Order $order): string
    {
        do {
            $reference = 'WDO-' . $order->id . '-' . Str::upper(Str::random(12));
        } while (Order::where('payment_reference', $reference)->exists());

        return $reference;
    }

    private function splitFirstName(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        return $parts[0] ?? 'Customer';
    }

    private function splitLastName(string $name): string
    {
        $parts = preg_split('/\s+/', trim($name)) ?: [];
        return count($parts) > 1 ? implode(' ', array_slice($parts, 1)) : 'WaterDrops';
    }
}
