<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\PlatformSetting;
use App\Models\PriceListCategory;
use App\Models\PurifiedWaterProduct;
use App\Models\PurifiedWaterSupplier;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class OrderService
{
    public function __construct(
        private readonly DriverPolicyService $driverPolicy,
        private readonly OrderNotificationService $orderNotifications,
        private readonly DriverTrackingService $tracking,
        private readonly MarketplaceInventoryService $marketplaceInventory,
    ) {}

    /**
     * Create a new order for the given customer and log the initial status.
     *
     * Supports multiple clean-water tanks via `items`, or multiple purified
     * water products via `purified_items`. Each item's price is looked up and
     * snapshotted. The order-level `quantity_liters` and `price` hold totals.
     *
     * @param  array{
     *   water_type?: string|null,
     *   price_list_category_id?: int,
     *   items?: array<array{price_id: int}>,
     *   purified_items?: array<array{purified_water_product_id: int, quantity: int}>,
     *   delivery_type: string,
     *   scheduled_at?: string|null,
     *   address: string,
     *   lat?: float|null,
     *   lng?: float|null,
     *   save_location?: bool|null,
     *   notes?: string|null
     *   payment_method?: string|null
     * } $data
     */
    public function create(User $customer, array $data): Order
    {
        $waterType = $data['water_type'] ?? Order::WATER_TYPE_CLEAN_DRINKABLE;
        $orderPayload = $waterType === Order::WATER_TYPE_PURIFIED
            ? $this->buildPurifiedWaterPayload($data)
            : $this->buildCleanDrinkableWaterPayload($data);

        $paymentMethod = $data['payment_method'] ?? Order::PAYMENT_METHOD_DELIVERY;
        if (! in_array($paymentMethod, [Order::PAYMENT_METHOD_DELIVERY, Order::PAYMENT_METHOD_PAYFAST], true)) {
            $paymentMethod = Order::PAYMENT_METHOD_DELIVERY;
        }

        if ($paymentMethod === Order::PAYMENT_METHOD_PAYFAST && ! PlatformSetting::isCustomerPayfastEnabled()) {
            throw ValidationException::withMessages([
                'payment_method' => [PlatformSetting::getCustomerPayfastDisabledMessage()],
            ]);
        }

        $paymentPayload = [];
        if (Schema::hasColumns('orders', ['payment_method', 'payment_status'])) {
            $paymentPayload = [
                'payment_method' => $paymentMethod,
                'payment_status' => $paymentMethod === Order::PAYMENT_METHOD_PAYFAST
                    ? Order::PAYMENT_STATUS_PENDING
                    : Order::PAYMENT_STATUS_UNPAID,
            ];
        }

        $order = Order::create([
            'customer_id' => $customer->id,
            'water_type' => $waterType,
            'delivery_type' => $data['delivery_type'],
            'scheduled_at' => $data['scheduled_at'] ?? null,
            'status' => Order::STATUS_PENDING,
            'address' => $data['address'] ?? null,
            'lat' => $data['lat'] ?? null,
            'lng' => $data['lng'] ?? null,
            'notes' => $data['notes'] ?? null,
        ] + $orderPayload + $paymentPayload);

        if (! empty($data['save_location']) && isset($data['lat'], $data['lng'])) {
            $customer->update([
                'default_latitude' => $data['lat'],
                'default_longitude' => $data['lng'],
            ]);
        }

        $this->logStatus($order, Order::STATUS_PENDING, $customer->id, 'Order created');

        $order->load(['customer', 'statusLogs.changedBy']);

        DB::afterCommit(function () use ($order): void {
            $this->logNotificationStage('order.after_commit', [
                'order_id' => $order->id,
            ]);

            app()->terminating(function () use ($order): void {
                $freshOrder = $order->fresh(['customer']) ?? $order;
                $this->logNotificationStage('order.terminating_dispatch', [
                    'order_id' => $freshOrder->id,
                ]);
                $this->orderNotifications->orderCreated($freshOrder);
            });
        });

        return $order;
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function buildCleanDrinkableWaterPayload(array $data): array
    {
        $rawItems = $data['items'] ?? [];
        $category = PriceListCategory::with('prices')->findOrFail((int) $data['price_list_category_id']);
        $lineItems = [];
        $totalQty = 0;
        $totalPrice = 0.0;

        foreach ($rawItems as $i => $item) {
            $priceEntry = $category->prices->firstWhere('id', (int) $item['price_id']);

            if (! $priceEntry) {
                throw ValidationException::withMessages([
                    "items.{$i}.price_id" => ['The selected size does not belong to the selected price list.'],
                ]);
            }

            $qty = $priceEntry->quantity_liters !== null ? (int) $priceEntry->quantity_liters : 0;
            $price = (float) $priceEntry->price;

            $lineItems[] = [
                'item_type' => Order::WATER_TYPE_CLEAN_DRINKABLE,
                'price_id' => $priceEntry->id,
                'price_list_category_id' => $category->id,
                'price_list_category_name' => $category->name,
                'quantity_label' => $priceEntry->quantity,
                'quantity_liters' => $priceEntry->quantity_liters,
                'price' => $price,
            ];
            $totalQty += $qty;
            $totalPrice += $price;
        }

        return [
            'price_list_category_id' => $category->id,
            'price_list_category_name' => $category->name,
            'quantity_liters' => $totalQty,
            'price' => round($totalPrice, 2),
            'items' => $lineItems,
        ];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function buildPurifiedWaterPayload(array $data): array
    {
        $rawItems = $data['purified_items'] ?? [];
        $productIds = collect($rawItems)
            ->pluck('purified_water_product_id')
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->values();
        $products = PurifiedWaterProduct::with('supplier')
            ->whereIn('id', $productIds)
            ->get()
            ->keyBy('id');

        $lineItems = [];
        $selectedSupplierIds = [];
        $totalQty = 0;
        $totalPrice = 0.0;

        foreach ($rawItems as $i => $item) {
            $productId = (int) $item['purified_water_product_id'];
            /** @var PurifiedWaterProduct|null $product */
            $product = $products->get($productId);

            $supplier = $product?->supplier;

            if (! $product || ! $product->is_active || ! $supplier || ! $supplier->is_active) {
                throw ValidationException::withMessages([
                    "purified_items.{$i}.purified_water_product_id" => ['The selected purified water product is no longer available.'],
                ]);
            }

            $selectedSupplierIds[$supplier->id] = true;
            if (count($selectedSupplierIds) > 1) {
                throw ValidationException::withMessages([
                    'purified_items' => ['Please choose purified water products from one supplier per order.'],
                ]);
            }

            $quantity = (int) $item['quantity'];
            $unitPrice = (float) $product->selling_price;
            $lineTotal = round($unitPrice * $quantity, 2);
            $unitLitres = $this->litresFromWaterSize($product->water_size);
            $lineLitres = $unitLitres !== null ? $unitLitres * $quantity : null;
            $supplierName = $supplier->supplier_name;
            $productName = $product->product_name ?: $product->brand_name;

            $lineItems[] = [
                'item_type' => Order::WATER_TYPE_PURIFIED,
                'purified_water_product_id' => $product->id,
                'supplier_id' => $supplier->id,
                'supplier_name' => $supplierName,
                'brand_name' => $supplierName,
                'product_name' => $productName,
                'water_size' => $product->water_size,
                'quantity_label' => trim($supplierName.' '.$productName.' '.$product->water_size),
                'quantity' => $quantity,
                'unit_price' => $unitPrice,
                'quantity_liters' => $lineLitres,
                'price' => $lineTotal,
            ];

            $totalQty += $lineLitres ?? 0;
            $totalPrice += $lineTotal;
        }

        return [
            'price_list_category_id' => null,
            'price_list_category_name' => 'Purified Water',
            'quantity_liters' => $totalQty,
            'price' => round($totalPrice, 2),
            'items' => $lineItems,
        ];
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function logNotificationStage(string $stage, array $context = []): void
    {
        if (! config('notifications.logging.enabled')) {
            return;
        }

        Log::info('Notifications: '.$stage, $context);
    }

    /**
     * Current global price list for the customer-facing "how much will I pay"
     * view. Safe for any authenticated role.
     *
     * @return array{
     *   prices: array<string,float>,
     *   tiers: int[],
     *   price_list_categories: array<int,array>,
     *   purified_water_suppliers: array<int,array>,
     *   purified_water_products: array<int,array>,
     *   commission_percent: float,
     *   customer_payfast_enabled: bool,
     *   customer_payfast_disabled_message: string
     * }
     */
    public function getPublicPricing(): array
    {
        return Cache::remember(
            PlatformSetting::PUBLIC_PRICING_CACHE_KEY,
            now()->addMinutes(10),
            function (): array {
                $settings = PlatformSetting::getSnapshot();

                return [
                    'prices' => $settings['delivery_prices'],
                    'tiers' => $settings['volume_tiers'],
                    'price_list_categories' => $settings['price_list_categories'],
                    'purified_water_suppliers' => $this->getActivePurifiedWaterSuppliers(),
                    'purified_water_products' => $this->getActivePurifiedWaterProducts(),
                    'commission_percent' => $settings['commission_percent'],
                    'customer_payfast_enabled' => $settings['customer_payfast_enabled'],
                    'customer_payfast_disabled_message' => $settings['customer_payfast_disabled_message'],
                ];
            }
        );
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function getActivePurifiedWaterProducts(): array
    {
        if (! Schema::hasTable('purified_water_products')
            || ! Schema::hasTable('purified_water_suppliers')
            || ! Schema::hasColumn('purified_water_products', 'supplier_id')) {
            return [];
        }

        return PurifiedWaterProduct::query()
            ->with('supplier')
            ->availableToCustomers()
            ->orderByRaw('display_order IS NULL')
            ->orderBy('display_order')
            ->orderBy('product_name')
            ->orderBy('water_size')
            ->get()
            ->map(static function (PurifiedWaterProduct $product): array {
                $supplier = $product->supplier;
                $supplierName = $supplier?->supplier_name ?? $product->brand_name;
                $productName = $product->product_name ?: $product->brand_name;

                return [
                    'id' => $product->id,
                    'supplier_id' => $product->supplier_id,
                    'supplier' => $supplier ? [
                        'id' => $supplier->id,
                        'supplier_name' => $supplier->supplier_name,
                        'logo_url' => $supplier->logo_url,
                        'is_active' => $supplier->is_active,
                    ] : null,
                    'supplier_name' => $supplierName,
                    'brand_name' => $supplierName,
                    'product_name' => $productName,
                    'water_size' => $product->water_size,
                    'selling_price' => (float) $product->selling_price,
                    'image_url' => $product->image_url,
                    'is_active' => $product->is_active,
                    'display_order' => $product->display_order,
                    'created_at' => $product->created_at,
                    'updated_at' => $product->updated_at,
                ];
            })
            ->values()
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function getActivePurifiedWaterSuppliers(): array
    {
        if (! Schema::hasTable('purified_water_suppliers')) {
            return [];
        }

        $query = PurifiedWaterSupplier::query()
            ->active()
            ->orderBy('supplier_name');

        if (Schema::hasTable('purified_water_products')
            && Schema::hasColumn('purified_water_products', 'supplier_id')) {
            $query->withCount([
                'products as active_products_count' => static fn ($products) => $products->active(),
            ]);
        }

        return $query
            ->get()
            ->map(static fn (PurifiedWaterSupplier $supplier): array => [
                'id' => $supplier->id,
                'supplier_name' => $supplier->supplier_name,
                'logo_url' => $supplier->logo_url,
                'description' => $supplier->description,
                'contact_number' => $supplier->contact_number,
                'email' => $supplier->email,
                'physical_address' => $supplier->physical_address,
                'is_active' => $supplier->is_active,
                'active_products_count' => $supplier->active_products_count ?? null,
                'created_at' => $supplier->created_at,
                'updated_at' => $supplier->updated_at,
            ])
            ->values()
            ->all();
    }

    private function litresFromWaterSize(string $waterSize): ?int
    {
        if (preg_match('/^\s*(\d+)\s*l\s*$/i', $waterSize, $matches)) {
            return (int) $matches[1];
        }

        return null;
    }

    /**
     * Paginated list of a customer's own orders.
     */
    public function getCustomerOrders(User $customer, int $page = 1): LengthAwarePaginator
    {
        $orders = Order::with([
            'driver.driverProfile', 'supplier', 'store', 'orderItems.product.images', 'statusLogs',
        ])
            ->where('customer_id', $customer->id)
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);

        return $this->hideCompletedDriverContact($orders);
    }

    /**
     * Find a single order, enforcing that the requesting user is the customer,
     * the assigned driver, or an admin.
     *
     * @throws AuthorizationException
     */
    public function findForUser(Order $order, User $requestingUser): Order
    {
        $canView = $requestingUser->id === $order->customer_id
            || $requestingUser->id === $order->driver_id
            || $requestingUser->isAdmin();

        if (! $canView) {
            throw new AuthorizationException('You do not have access to this order.');
        }

        $order->load([
            'customer', 'driver.driverProfile', 'supplier', 'store',
            'orderItems.product.images', 'statusLogs.changedBy',
        ]);

        if ($requestingUser->isCustomer()) {
            $this->hideCompletedDriverContactForOrder($order);
        }

        return $order;
    }

    /**
     * Append a status transition record to order_status_logs.
     */
    public function logStatus(Order $order, string $status, int $changedById, ?string $note = null): void
    {
        OrderStatusLog::create([
            'order_id' => $order->id,
            'status' => $status,
            'changed_by' => $changedById,
            'note' => $note,
        ]);
    }

    /**
     * Assign an order to a driver, enforcing the progressive payment policy.
     *
     * This is the canonical "how to call DriverPolicyService" example:
     * any flow that hands an order to a driver (driver accepts / admin
     * re-assigns / auto-dispatch) should go through this method so the
     * payment-threshold check lives in exactly one place.
     *
     * @throws ValidationException If the order can't be assigned or the
     *                             driver is blocked by the payment policy.
     */
    public function assignToDriver(Order $order, User $driver, ?string $note = null): Order
    {
        // ── Policy gate: delegate to DriverPolicyService. ──────────────
        // Keeps OrderService free of threshold numbers and balance logic.
        $this->driverPolicy->assertCanReceiveOrder($driver);

        if (in_array($order->status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED], true)) {
            throw ValidationException::withMessages([
                'order' => ['Cannot assign a driver to a completed or cancelled order.'],
            ]);
        }

        $price = $order->price !== null ? (float) $order->price : 0.0;
        $commission = PlatformSetting::commissionFor($price);

        $updates = [
            'driver_id' => $driver->id,
            'status' => Order::STATUS_ACCEPTED,
        ];
        // Only snapshot the commission the first time so reassignments don't
        // silently rewrite the fee the driver agreed to when taking the job.
        if ($order->platform_fee === null) {
            $updates['platform_fee'] = $commission;
        }

        $order->update($updates);

        $this->logStatus(
            $order,
            Order::STATUS_ACCEPTED,
            $driver->id,
            $note ?? 'Order assigned to driver'
        );

        $order->load(['customer', 'driver', 'statusLogs.changedBy']);
        $this->hideCompletedDriverContactForOrder($order);

        return $order;
    }

    /**
     * Non-throwing variant — useful for "Show available orders" screens
     * where we want to filter, not blow up.
     */
    public function driverCanBeAssigned(User $driver): bool
    {
        return $this->driverPolicy->canReceiveOrder($driver);
    }

    public function cancelOrder(User $customer, Order $order, ?string $note = null): Order
    {
        if ($order->customer_id !== $customer->id) {
            throw new AuthorizationException('You do not have permission to cancel this order.');
        }

        $order = DB::transaction(function () use ($customer, $order, $note): Order {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->status === Order::STATUS_IN_PROGRESS || $lockedOrder->driver_id !== null) {
                throw ValidationException::withMessages([
                    'order' => ['This order cannot be cancelled because delivery has already started.'],
                ]);
            }

            if (in_array($lockedOrder->status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED], true)) {
                throw ValidationException::withMessages([
                    'order' => ['This order cannot be cancelled.'],
                ]);
            }

            $this->marketplaceInventory->restoreForCancellation($lockedOrder);
            $lockedOrder->update(['status' => Order::STATUS_CANCELLED]);

            $this->logStatus(
                $lockedOrder,
                Order::STATUS_CANCELLED,
                $customer->id,
                $note ?? 'Cancelled by customer'
            );

            return $lockedOrder;
        });

        $this->tracking->stopTrackingOrder($order);

        return $order->load(['customer', 'driver', 'supplier', 'store', 'orderItems.product', 'statusLogs.changedBy']);
    }

    public function confirmDelivery(User $customer, Order $order): Order
    {
        if ($order->customer_id !== $customer->id) {
            throw new AuthorizationException('You do not have permission to confirm this delivery.');
        }

        if (! in_array($order->status, [Order::STATUS_IN_PROGRESS, Order::STATUS_DELIVERED], true)) {
            throw ValidationException::withMessages([
                'order' => ['You can only confirm delivery after the driver has started the delivery.'],
            ]);
        }

        if ($order->customer_delivery_confirmed_at === null) {
            $order->update(['customer_delivery_confirmed_at' => now()]);

            $this->logStatus(
                $order,
                $order->status,
                $customer->id,
                'Delivery confirmed by customer'
            );
        }

        $order->load(['customer', 'driver.driverProfile', 'statusLogs.changedBy']);
        $this->hideCompletedDriverContactForOrder($order);

        return $order;
    }

    private function hideCompletedDriverContact(LengthAwarePaginator $orders): LengthAwarePaginator
    {
        $orders->getCollection()->transform(function (Order $order): Order {
            $this->hideCompletedDriverContactForOrder($order);

            return $order;
        });

        return $orders;
    }

    private function hideCompletedDriverContactForOrder(Order $order): void
    {
        if (! in_array($order->status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED], true)) {
            return;
        }

        if ($order->relationLoaded('driver') && $order->driver) {
            $order->driver->makeHidden(['phone']);
        }

        if (! $order->relationLoaded('statusLogs')) {
            return;
        }

        $order->statusLogs->each(function ($log): void {
            if ($log->relationLoaded('changedBy') && $log->changedBy?->isDriver()) {
                $log->changedBy->makeHidden(['phone']);
            }
        });
    }
}
