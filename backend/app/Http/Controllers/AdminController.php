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
     * Get the current global platform fee setting.
     */
    public function getSettings(): JsonResponse
    {
        return response()->json($this->adminService->getGlobalFee());
    }

    /**
     * Update the global platform fee.
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'platform_fee' => ['required', 'numeric', 'min:0', 'max:9999'],
        ]);

        try {
            $result = $this->adminService->updateGlobalFee((float) $validated['platform_fee']);
            return response()->json($result);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        }
    }

    /**
     * Set or clear a custom platform fee for a specific driver.
     * Send { "fee": null } to reset to global fee.
     */
    public function setDriverFee(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'fee' => ['nullable', 'numeric', 'min:0', 'max:9999'],
        ]);

        try {
            $fee    = isset($validated['fee']) ? (float) $validated['fee'] : null;
            $result = $this->adminService->setDriverCustomFee($user, $fee);
            return response()->json($result);
        } catch (ValidationException $e) {
            return response()->json(['message' => $e->getMessage(), 'errors' => $e->errors()], 422);
        }
    }
}
