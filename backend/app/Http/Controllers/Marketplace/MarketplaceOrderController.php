<?php

namespace App\Http\Controllers\Marketplace;

use App\Http\Controllers\Controller;
use App\Http\Requests\Marketplace\CreateMarketplaceOrderRequest;
use App\Http\Requests\Marketplace\UpdateSupplierOrderStatusRequest;
use App\Http\Resources\MarketplaceOrderResource;
use App\Models\Order;
use App\Services\MarketplaceOrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MarketplaceOrderController extends Controller
{
    public function __construct(private readonly MarketplaceOrderService $orders) {}

    public function store(CreateMarketplaceOrderRequest $request): JsonResponse
    {
        $checkout = $this->orders->create($request->user(), $request->validated());

        return response()->json([
            'data' => [
                'checkout_reference' => $checkout['checkout_reference'],
                'order_count' => $checkout['orders']->count(),
                'supplier_count' => $checkout['orders']->pluck('supplier_id')->unique()->count(),
                'subtotal' => $checkout['subtotal'],
                'total' => $checkout['total'],
                'orders' => $checkout['orders']
                    ->map(fn (Order $order) => (new MarketplaceOrderResource($order))->resolve($request))
                    ->values(),
            ],
        ], 201);
    }

    public function customerIndex(Request $request): AnonymousResourceCollection
    {
        return MarketplaceOrderResource::collection(
            $this->orders->customerOrders($request->user(), (int) $request->query('per_page', 15)),
        );
    }

    public function supplierIndex(Request $request): AnonymousResourceCollection
    {
        return MarketplaceOrderResource::collection(
            $this->orders->supplierOrders($request->user(), (int) $request->query('per_page', 15)),
        );
    }

    public function updateSupplierStatus(
        UpdateSupplierOrderStatusRequest $request,
        Order $order,
    ): MarketplaceOrderResource {
        $validated = $request->validated();

        return new MarketplaceOrderResource($this->orders->updateSupplierStatus(
            $request->user(),
            $order,
            $validated['status'],
            $validated['note'] ?? null,
        ));
    }
}
