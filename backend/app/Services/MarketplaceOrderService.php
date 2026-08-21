<?php

namespace App\Services;

use App\Enums\FulfillmentMethod;
use App\Enums\ListingStatus;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\Product;
use App\Models\User;
use App\Notifications\MarketplaceOrderStatusNotification;
use App\Notifications\NewMarketplaceOrderNotification;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MarketplaceOrderService
{
    public function __construct(
        private readonly OrderService $orders,
        private readonly MarketplaceInventoryService $inventory,
        private readonly OrderNotificationService $adminNotifications,
        private readonly NotificationDispatchService $notifications,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     * @return array{checkout_reference: string, orders: EloquentCollection<int, Order>, subtotal: float, total: float}
     */
    public function create(User $customer, array $data): array
    {
        $checkout = DB::transaction(function () use ($customer, $data): array {
            $requested = collect($data['items'])
                ->groupBy(fn (array $item) => (int) $item['product_id'])
                ->map(fn ($items, $productId) => [
                    'product_id' => (int) $productId,
                    'quantity' => $items->sum(fn (array $item) => (int) $item['quantity']),
                ])
                ->values();

            $products = Product::query()
                ->with(['supplier.user', 'store', 'category'])
                ->whereIn('id', $requested->pluck('product_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            if ($products->count() !== $requested->count()) {
                throw ValidationException::withMessages(['items' => ['One or more products are no longer available.']]);
            }

            foreach ($requested as $index => $requestedItem) {
                /** @var Product $product */
                $product = $products->get($requestedItem['product_id']);
                $quantity = (int) $requestedItem['quantity'];

                if (
                    $product->status !== ListingStatus::Active
                    || $product->supplier?->status !== ListingStatus::Active
                    || $product->store?->status !== ListingStatus::Active
                    || ! $product->category?->is_active
                ) {
                    throw ValidationException::withMessages([
                        "items.{$index}.product_id" => ["{$product->name} is not currently available."],
                    ]);
                }

                if ($product->stock < $quantity) {
                    throw ValidationException::withMessages([
                        "items.{$index}.quantity" => ["Only {$product->stock} units of {$product->name} are available."],
                    ]);
                }
            }

            $paymentMethod = $data['payment_method'] ?? Order::PAYMENT_METHOD_DELIVERY;
            if ($paymentMethod === Order::PAYMENT_METHOD_PAYFAST && ! PlatformSetting::isCustomerPayfastEnabled()) {
                throw ValidationException::withMessages([
                    'payment_method' => [PlatformSetting::getCustomerPayfastDisabledMessage()],
                ]);
            }

            $checkoutReference = $this->newCheckoutReference();
            $createdOrders = new EloquentCollection;

            $requested
                ->groupBy(fn (array $item) => (int) $products->get($item['product_id'])->store_id)
                ->each(function ($storeItems) use ($customer, $data, $paymentMethod, $products, $checkoutReference, $createdOrders): void {
                    $lineItems = [];
                    $subtotal = 0.0;

                    foreach ($storeItems as $requestedItem) {
                        /** @var Product $product */
                        $product = $products->get($requestedItem['product_id']);
                        $quantity = (int) $requestedItem['quantity'];
                        $unitPrice = round((float) $product->price, 2);
                        $lineSubtotal = round($unitPrice * $quantity, 2);
                        $lineItems[] = [
                            'product_id' => $product->id,
                            'product_name' => $product->name,
                            'sku' => $product->sku,
                            'quantity' => $quantity,
                            'unit_price' => $unitPrice,
                            'subtotal' => $lineSubtotal,
                            'metadata' => [
                                'unit' => $product->unit,
                                'category' => $product->category->name,
                                'image_url' => $product->image_url,
                            ],
                        ];
                        $subtotal += $lineSubtotal;
                    }

                    /** @var Product $firstProduct */
                    $firstProduct = $products->get($storeItems->first()['product_id']);
                    $deliveryFee = 0.0;
                    $taxTotal = 0.0;
                    $discountTotal = 0.0;
                    $total = round($subtotal + $deliveryFee + $taxTotal - $discountTotal, 2);

                    $order = Order::create([
                        'customer_id' => $customer->id,
                        'supplier_id' => $firstProduct->supplier_id,
                        'store_id' => $firstProduct->store_id,
                        'checkout_reference' => $checkoutReference,
                        'driver_id' => null,
                        'water_type' => Order::ORDER_TYPE_MARKETPLACE,
                        'quantity_liters' => 0,
                        'delivery_type' => $data['delivery_type'],
                        'fulfillment_method' => $data['fulfillment_method'],
                        'scheduled_at' => $data['scheduled_at'] ?? null,
                        'status' => Order::STATUS_PENDING,
                        'address' => $data['address'],
                        'lat' => $data['lat'],
                        'lng' => $data['lng'],
                        'notes' => $data['notes'] ?? null,
                        'platform_fee' => PlatformSetting::commissionFor($subtotal),
                        'subtotal' => $subtotal,
                        'delivery_fee' => $deliveryFee,
                        'tax_total' => $taxTotal,
                        'discount_total' => $discountTotal,
                        'total' => $total,
                        'price' => $total,
                        'items' => $lineItems,
                        'payment_method' => $paymentMethod,
                        'payment_status' => $paymentMethod === Order::PAYMENT_METHOD_PAYFAST
                            ? Order::PAYMENT_STATUS_PENDING
                            : Order::PAYMENT_STATUS_UNPAID,
                    ]);

                    $order->orderItems()->createMany($lineItems);
                    foreach ($storeItems as $requestedItem) {
                        $products->get($requestedItem['product_id'])->decrement('stock', (int) $requestedItem['quantity']);
                    }
                    $this->orders->logStatus($order, Order::STATUS_PENDING, $customer->id, 'Marketplace checkout created');

                    $createdOrders->push($order->load(['orderItems.product.images', 'supplier', 'store', 'driver']));
                });

            return [
                'checkout_reference' => $checkoutReference,
                'orders' => $createdOrders,
                'subtotal' => round((float) $createdOrders->sum('subtotal'), 2),
                'total' => round((float) $createdOrders->sum('total'), 2),
            ];
        });

        foreach ($checkout['orders'] as $order) {
            $this->adminNotifications->orderCreated($order);

            $supplierUser = $order->supplier?->user;
            if ($supplierUser) {
                $this->notifications->send([$supplierUser], new NewMarketplaceOrderNotification($order));
            }
        }

        return $checkout;
    }

    public function customerOrders(User $customer, int $perPage = 15): LengthAwarePaginator
    {
        return Order::query()
            ->with(['orderItems.product.images', 'supplier', 'store', 'driver.driverProfile'])
            ->where('customer_id', $customer->id)
            ->whereNotNull('store_id')
            ->latest()
            ->paginate(min(50, max(1, $perPage)));
    }

    public function supplierOrders(User $user, int $perPage = 15): LengthAwarePaginator
    {
        $supplier = $user->supplier;
        if (! $supplier) {
            throw ValidationException::withMessages(['supplier' => ['No supplier profile is linked to this account.']]);
        }

        return Order::query()
            ->with(['orderItems.product.images', 'customer', 'driver.driverProfile'])
            ->where('supplier_id', $supplier->id)
            ->latest()
            ->paginate(min(50, max(1, $perPage)));
    }

    public function updateSupplierStatus(User $user, Order $order, string $status, ?string $note = null): Order
    {
        $supplier = $user->supplier;
        if (! $supplier || $order->supplier_id !== $supplier->id) {
            throw ValidationException::withMessages(['order' => ['You do not have access to this order.']]);
        }

        $freshOrder = DB::transaction(function () use ($order, $status, $user, $note, $supplier): Order {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();
            if ($lockedOrder->supplier_id !== $supplier->id) {
                throw ValidationException::withMessages(['order' => ['You do not have access to this order.']]);
            }

            $allowedTransitions = [
                Order::STATUS_PENDING => [Order::STATUS_ACCEPTED, Order::STATUS_CANCELLED],
                Order::STATUS_ACCEPTED => [Order::STATUS_PREPARING, Order::STATUS_CANCELLED],
                Order::STATUS_PREPARING => [Order::STATUS_READY, Order::STATUS_CANCELLED],
                Order::STATUS_READY => $lockedOrder->fulfillment_method === FulfillmentMethod::SupplierDelivery->value
                    ? [Order::STATUS_IN_PROGRESS, Order::STATUS_CANCELLED]
                    : ($lockedOrder->driver_id === null ? [Order::STATUS_CANCELLED] : []),
                Order::STATUS_IN_PROGRESS => $lockedOrder->fulfillment_method === FulfillmentMethod::SupplierDelivery->value
                    ? [Order::STATUS_DELIVERED]
                    : [],
            ];

            if (! in_array($status, $allowedTransitions[$lockedOrder->status] ?? [], true)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot transition this order from {$lockedOrder->status} to {$status}."],
                ]);
            }

            if ($status === Order::STATUS_CANCELLED) {
                $this->inventory->restoreForCancellation($lockedOrder);
            }

            $lockedOrder->update(['status' => $status]);
            $this->orders->logStatus(
                $lockedOrder,
                $status,
                $user->id,
                $note ?? 'Supplier updated marketplace order',
            );

            return $lockedOrder->fresh([
                'orderItems.product.images', 'customer', 'supplier', 'store', 'driver',
            ]) ?? $lockedOrder->load(['orderItems.product.images', 'customer', 'supplier', 'store', 'driver']);
        });

        $this->notifications->send([$freshOrder->customer], new MarketplaceOrderStatusNotification($freshOrder));

        return $freshOrder;
    }

    private function newCheckoutReference(): string
    {
        do {
            $reference = 'KV-'.now()->format('YmdHis').'-'.Str::upper(Str::random(6));
        } while (Order::query()->where('checkout_reference', $reference)->exists());

        return $reference;
    }
}
