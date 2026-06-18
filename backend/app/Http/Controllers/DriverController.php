<?php

namespace App\Http\Controllers;

use App\Http\Requests\DriverUpdateOrderStatusRequest;
use App\Models\Order;
use App\Services\DriverService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class DriverController extends Controller
{
    public function __construct(private readonly DriverService $driverService) {}

    public function availableOrders(Request $request): JsonResponse
    {
        $orders = $this->driverService->getAvailableOrders(
            (int) $request->query('page', 1)
        );

        return response()->json($orders);
    }

    public function myOrders(Request $request): JsonResponse
    {
        $orders = $this->driverService->getDriverOrders(
            $request->user(),
            (int) $request->query('page', 1)
        );

        return response()->json($orders);
    }

    public function acceptOrder(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->driverService->accept($request->user(), $order);

            return response()->json($result);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => $e->errors(),
            ], 409);
        }
    }

    public function getEarnings(Request $request): JsonResponse
    {
        return response()->json($this->driverService->getEarnings($request->user()));
    }

    public function updateStatus(DriverUpdateOrderStatusRequest $request, Order $order): JsonResponse
    {
        $validated = $request->validated();

        try {
            $result = $this->driverService->updateStatus(
                $request->user(),
                $order,
                $validated['status'],
                $validated['note'] ?? null
            );

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => $e->errors(),
            ], 422);
        }
    }

    public function releaseOrder(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->driverService->releaseOrder($request->user(), $order);

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => $e->errors(),
            ], 422);
        }
    }

    public function confirmDelivery(Request $request, Order $order): JsonResponse
    {
        try {
            $result = $this->driverService->confirmDelivery($request->user(), $order);

            return response()->json($result);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors'  => $e->errors(),
            ], 422);
        }
    }
}
