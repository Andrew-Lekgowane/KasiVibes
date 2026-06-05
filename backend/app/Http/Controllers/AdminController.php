<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\User;
use App\Services\AdminService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AdminController extends Controller
{
    public function __construct(private readonly AdminService $adminService) {}

    public function stats(): JsonResponse
    {
        return response()->json($this->adminService->getStats());
    }

    public function users(Request $request): JsonResponse
    {
        $users = $this->adminService->listUsers([
            'role'   => $request->query('role', ''),
            'search' => $request->query('search', ''),
            'page'   => (int) $request->query('page', 1),
        ]);

        return response()->json($users);
    }

    public function orders(Request $request): JsonResponse
    {
        $orders = $this->adminService->listOrders([
            'status' => $request->query('status', ''),
            'search' => $request->query('search', ''),
            'page'   => (int) $request->query('page', 1),
        ]);

        return response()->json($orders);
    }

    public function pendingDrivers(Request $request): JsonResponse
    {
        $drivers = $this->adminService->listPendingDrivers(
            (int) $request->query('page', 1)
        );

        return response()->json($drivers);
    }

    public function approveDriver(User $user): JsonResponse
    {
        try {
            $this->adminService->approveDriver($user);

            return response()->json(['message' => 'Driver approved successfully.']);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function rejectDriver(User $user): JsonResponse
    {
        try {
            $this->adminService->rejectDriver($user);

            return response()->json(['message' => 'Driver rejected and access revoked.']);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function updateOrderStatus(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in([
                Order::STATUS_PENDING,
                Order::STATUS_ACCEPTED,
                Order::STATUS_IN_PROGRESS,
                Order::STATUS_DELIVERED,
                Order::STATUS_CANCELLED,
            ])],
            'note' => ['nullable', 'string', 'max:500'],
        ]);

        $result = $this->adminService->overrideOrderStatus(
            $request->user(),
            $order,
            $validated['status'],
            $validated['note'] ?? null
        );

        return response()->json($result);
    }

    public function showUser(User $user): JsonResponse
    {
        return response()->json($this->adminService->showUser($user));
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'name'  => ['sometimes', 'string', 'max:255'],
            'phone' => ['sometimes', 'string', 'max:20'],
        ]);

        return response()->json($this->adminService->updateUser($user, $validated));
    }

    public function deleteUser(Request $request, User $user): JsonResponse
    {
        try {
            $this->adminService->deleteUser($user, $request->user());

            return response()->json(['message' => 'User deleted successfully.']);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function showOrder(Order $order): JsonResponse
    {
        return response()->json($this->adminService->showOrder($order));
    }

    public function assignDriver(Request $request, Order $order): JsonResponse
    {
        $validated = $request->validate([
            'driver_id' => ['required', 'integer', 'exists:users,id'],
        ]);

        try {
            $driver = User::findOrFail($validated['driver_id']);
            $result = $this->adminService->assignDriver($order, $driver);

            return response()->json($result);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function approvedDrivers(): JsonResponse
    {
        return response()->json($this->adminService->listApprovedDrivers());
    }

    /**
     * All approved drivers with their delivery counts and platform fees owed.
     */
    public function driverFees(): JsonResponse
    {
        return response()->json($this->adminService->getDriverFees());
    }

    /**
     * Current global platform settings: delivery prices + commission percent.
     */
    public function getSettings(): JsonResponse
    {
        return response()->json($this->adminService->getPlatformSettings());
    }

    /**
     * Update global settings. Accepts either delivery_prices, commission_percent,
     * or both in one call.
     *
     * Payload shape:
     *   {
     *     "delivery_prices": {"500": 50, "1000": 90, ...},   // optional
     *     "commission_percent": 12.5,                          // optional
     *     "payfast_enabled": true,                             // optional
     *     "payfast_disabled_message": "Maintenance message",    // optional
     *     "customer_payfast_enabled": true,                     // optional
     *     "customer_payfast_disabled_message": "Message"        // optional
     *   }
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'delivery_prices'    => ['sometimes', 'array'],
            'delivery_prices.*'  => ['numeric', 'min:0', 'max:999999'],
            'commission_percent' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'payfast_enabled'    => ['sometimes', 'boolean'],
            'payfast_disabled_message' => ['sometimes', 'nullable', 'string', 'max:255'],
            'customer_payfast_enabled' => ['sometimes', 'boolean'],
            'customer_payfast_disabled_message' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        try {
            $response = [];

            if (array_key_exists('delivery_prices', $validated)) {
                $response += $this->adminService->updateDeliveryPrices($validated['delivery_prices']);
            }

            if (array_key_exists('commission_percent', $validated)) {
                $response += $this->adminService->updateCommissionPercent(
                    (float) $validated['commission_percent']
                );
            }

            if (array_key_exists('payfast_enabled', $validated) || array_key_exists('payfast_disabled_message', $validated)) {
                $response += $this->adminService->updatePayfastAvailability(
                    (bool) ($validated['payfast_enabled'] ?? $this->adminService->getPlatformSettings()['payfast_enabled']),
                    $validated['payfast_disabled_message'] ?? null
                );
            }

            if (array_key_exists('customer_payfast_enabled', $validated) || array_key_exists('customer_payfast_disabled_message', $validated)) {
                $response += $this->adminService->updateCustomerPayfastAvailability(
                    (bool) ($validated['customer_payfast_enabled'] ?? $this->adminService->getPlatformSettings()['customer_payfast_enabled']),
                    $validated['customer_payfast_disabled_message'] ?? null
                );
            }

            if ($response === []) {
                return response()->json([
                    'message' => 'Nothing to update. Provide delivery_prices, commission_percent, or PayFast settings.',
                ], 422);
            }

            // Always return the full current settings so the admin UI stays in sync.
            $response['settings'] = $this->adminService->getPlatformSettings();

            return response()->json($response);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        }
    }
}
