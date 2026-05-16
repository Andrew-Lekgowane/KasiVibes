<?php

namespace App\Http\Controllers;

use App\Http\Requests\CreateOrderRequest;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

    /**
     * Current global price list so the customer can see what they'd pay
     * before placing an order. Available to any authenticated user.
     */
    public function pricing(): JsonResponse
    {
        return response()->json($this->orderService->getPublicPricing());
    }
}
