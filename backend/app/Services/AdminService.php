<?php

namespace App\Services;

use App\Enums\FulfillmentMethod;
use App\Models\DriverPayment;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\PlatformSetting;
use App\Models\PriceListCategory;
use App\Models\Product;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class AdminService
{
    public function __construct(
        private readonly OrderService $orderService,
        private readonly DriverPolicyService $driverPolicy,
        private readonly DriverTrackingService $tracking,
        private readonly MarketplaceInventoryService $marketplaceInventory,
    ) {}

    /**
     * Platform-wide snapshot statistics for the admin dashboard.
     *
     * @return array{
     *   total_orders: int,
     *   pending_orders: int,
     *   active_orders: int,
     *   delivered_orders: int,
     *   total_customers: int,
     *   total_drivers: int,
     *   pending_drivers: int
     * }
     */
    public function getStats(): array
    {
        return [
            'total_orders' => Order::count(),
            'pending_orders' => Order::where('status', Order::STATUS_PENDING)->count(),
            'active_orders' => Order::whereIn('status', [
                Order::STATUS_ACCEPTED,
                Order::STATUS_PREPARING,
                Order::STATUS_READY,
                Order::STATUS_IN_PROGRESS,
            ])->count(),
            'delivered_orders' => Order::where('status', Order::STATUS_DELIVERED)->count(),
            'cancelled_orders' => Order::where('status', Order::STATUS_CANCELLED)->count(),
            'total_customers' => User::where('role', User::ROLE_CUSTOMER)->count(),
            'total_drivers' => User::where('role', User::ROLE_DRIVER)->count(),
            'pending_drivers' => User::where('role', User::ROLE_DRIVER)
                ->whereHas('driverProfile', fn ($q) => $q->where('is_approved', false))
                ->count(),
            'total_suppliers' => Supplier::count(),
            'active_suppliers' => Supplier::active()->count(),
            'total_stores' => Store::count(),
            'total_products' => Product::count(),
            'active_products' => Product::active()->count(),
        ];
    }

    /**
     * Paginated, filterable list of users.
     *
     * @param  array{ role?: string, search?: string, page?: int }  $filters
     */
    public function listUsers(array $filters = []): LengthAwarePaginator
    {
        $role = $filters['role'] ?? '';
        $search = $filters['search'] ?? '';
        $page = (int) ($filters['page'] ?? 1);

        return User::with(['driverProfile', 'roles'])
            ->when($role, fn ($q) => $q->where('role', $role))
            ->when($search, fn ($q) => $q->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");

                if (Schema::hasColumn('users', 'customer_number')) {
                    $q->orWhere('customer_number', 'like', "%{$search}%");
                }

                if (Schema::hasColumn('driver_profiles', 'driver_number')) {
                    $q->orWhereHas('driverProfile', fn ($profile) => $profile->where('driver_number', 'like', "%{$search}%"));
                }
            }))
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);
    }

    /**
     * Admin-created accounts are limited to customers and drivers.
     *
     * @param  array{
     *   name: string,
     *   phone: string,
     *   password: string,
     *   role: string,
     *   default_location_name?: string|null,
     *   vehicle_plate?: string|null,
     *   vehicle_capacity_liters?: int|null,
     *   is_approved?: bool|null
     * } $data
     */
    public function createUser(array $data): User
    {
        if (! in_array($data['role'], [User::ROLE_CUSTOMER, User::ROLE_DRIVER], true)) {
            throw ValidationException::withMessages([
                'role' => ['Admins cannot create admin accounts here. Use the seeded admin account.'],
            ]);
        }

        $phone = PhoneNumber::normalize($data['phone']);

        if ($this->phoneExists($phone)) {
            throw ValidationException::withMessages([
                'phone' => ['An account already exists for this cell number.'],
            ]);
        }

        $user = User::create([
            'name' => $data['name'],
            'email' => PhoneNumber::syntheticEmail($data['role'], $phone),
            'password' => Hash::make($data['password']),
            'phone' => $phone,
            'role' => $data['role'],
            'default_location_name' => $data['role'] === User::ROLE_CUSTOMER
                ? ($data['default_location_name'] ?? null)
                : null,
        ]);

        $this->ensureCustomerNumber($user);

        if ($user->isDriver()) {
            $driverProfile = [
                'user_id' => $user->id,
                'vehicle_plate' => $data['vehicle_plate'],
                'vehicle_capacity_liters' => $data['vehicle_capacity_liters'],
                'is_approved' => (bool) ($data['is_approved'] ?? true),
            ];

            if (Schema::hasColumn('driver_profiles', 'driver_number')) {
                $driverProfile['driver_number'] = $this->driverNumberFor($user);
            }

            DriverProfile::create($driverProfile);
        }

        return $user->fresh('driverProfile');
    }

    /**
     * Paginated list of drivers pending approval.
     */
    public function listPendingDrivers(int $page = 1): LengthAwarePaginator
    {
        return User::with('driverProfile')
            ->where('role', User::ROLE_DRIVER)
            ->whereHas('driverProfile', fn ($q) => $q->where('is_approved', false))
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);
    }

    /**
     * Paginated, filterable list of orders.
     *
     * @param  array{ status?: string, search?: string, page?: int }  $filters
     */
    public function listOrders(array $filters = []): LengthAwarePaginator
    {
        $status = $filters['status'] ?? '';
        $search = $filters['search'] ?? '';
        $page = (int) ($filters['page'] ?? 1);

        return Order::with(['customer', 'driver', 'supplier', 'store', 'orderItems.product'])
            ->when($status, fn ($q) => $q->where('status', $status))
            ->when($search, fn ($q) => $q->where(function ($q) use ($search) {
                $q->where('id', 'like', "%{$search}%")
                    ->orWhere('address', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn ($q2) => $q2->where('name', 'like', "%{$search}%"));
            }))
            ->orderBy('created_at', 'desc')
            ->paginate(6, ['*'], 'page', $page);
    }

    /**
     * Grant a driver account access to the platform.
     *
     * @throws ValidationException
     */
    public function approveDriver(User $user): void
    {
        $this->assertIsDriver($user);
        $user->driverProfile()->update(['is_approved' => true]);
    }

    /**
     * Revoke a driver's platform access and invalidate all tokens.
     *
     * @throws ValidationException
     */
    public function rejectDriver(User $user): void
    {
        $this->assertIsDriver($user);
        $user->driverProfile()->update(['is_approved' => false]);
        $user->tokens()->delete();
    }

    /**
     * Admin override to set any order status directly.
     */
    public function overrideOrderStatus(User $admin, Order $order, string $status, ?string $note = null): Order
    {
        $order = DB::transaction(function () use ($admin, $order, $status, $note): Order {
            $lockedOrder = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if ($lockedOrder->store_id !== null && $lockedOrder->status === Order::STATUS_CANCELLED && $status !== Order::STATUS_CANCELLED) {
                throw ValidationException::withMessages([
                    'status' => ['A cancelled marketplace order cannot be reopened because its stock has been returned.'],
                ]);
            }

            if ($status === Order::STATUS_CANCELLED && $lockedOrder->status !== Order::STATUS_CANCELLED) {
                $this->marketplaceInventory->restoreForCancellation($lockedOrder);
            }

            $lockedOrder->update(['status' => $status]);
            $this->orderService->logStatus($lockedOrder, $status, $admin->id, $note ?? 'Admin override');

            return $lockedOrder;
        });

        if (in_array($status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED, Order::STATUS_PENDING], true)) {
            $this->tracking->stopTrackingOrder($order);
        }

        return $order->load(['customer', 'driver', 'statusLogs.changedBy']);
    }

    /**
     * Single user with their associated orders.
     */
    public function showUser(User $user): User
    {
        if ($user->isCustomer()) {
            $user->load(['ordersAsCustomer' => fn ($q) => $q->with('driver')->orderBy('created_at', 'desc')->limit(50)]);
        } elseif ($user->isDriver()) {
            $user->load(['driverProfile', 'ordersAsDriver' => fn ($q) => $q->with('customer')->orderBy('created_at', 'desc')->limit(50)]);
        }

        return $user;
    }

    /**
     * Update a user's editable fields.
     *
     * @param  array{ name?: string, phone?: string }  $data
     */
    public function updateUser(User $user, array $data): User
    {
        if (array_key_exists('phone', $data)) {
            $phone = PhoneNumber::normalize($data['phone']);

            if ($this->phoneExists($phone, $user->id)) {
                throw ValidationException::withMessages([
                    'phone' => ['An account already exists for this cell number.'],
                ]);
            }

            $data['phone'] = $phone;
        }

        $user->update(array_filter([
            'name' => $data['name'] ?? null,
            'phone' => $data['phone'] ?? null,
        ], fn ($v) => $v !== null));

        return $user->fresh('driverProfile');
    }

    /**
     * Delete a user account safely.
     * - Unassigns driver from any active orders.
     * - Cancels customer's pending orders.
     * - Revokes all tokens.
     * - Cannot delete yourself or the last admin.
     *
     * @throws ValidationException
     */
    public function deleteUser(User $user, User $admin): void
    {
        if ($user->id === $admin->id) {
            throw ValidationException::withMessages(['user' => ['You cannot delete your own account.']]);
        }

        if ($user->isAdmin()) {
            $remaining = User::where('role', User::ROLE_ADMIN)->where('id', '!=', $user->id)->count();
            if ($remaining === 0) {
                throw ValidationException::withMessages(['user' => ['Cannot delete the last admin account.']]);
            }
        }

        if ($user->isDriver()) {
            // Unassign from active orders
            Order::where('driver_id', $user->id)
                ->whereIn('status', [Order::STATUS_ACCEPTED, Order::STATUS_READY])
                ->get()
                ->each(function (Order $order): void {
                    $order->update([
                        'driver_id' => null,
                        'status' => $order->store_id !== null ? Order::STATUS_READY : Order::STATUS_PENDING,
                    ]);
                });
        }

        if ($user->isCustomer()) {
            // Return reserved marketplace inventory before removing the customer.
            Order::where('customer_id', $user->id)
                ->whereIn('status', [
                    Order::STATUS_PENDING,
                    Order::STATUS_ACCEPTED,
                    Order::STATUS_PREPARING,
                    Order::STATUS_READY,
                ])
                ->get()
                ->each(function (Order $order): void {
                    DB::transaction(function () use ($order): void {
                        $this->marketplaceInventory->restoreForCancellation($order);
                        $order->update(['status' => Order::STATUS_CANCELLED]);
                    });
                });
        }

        $user->tokens()->delete();
        $user->delete();
    }

    /**
     * Single order with full detail including status logs.
     */
    public function showOrder(Order $order): Order
    {
        return $order->load([
            'customer', 'driver.driverProfile', 'supplier', 'store',
            'orderItems.product.images', 'statusLogs.changedBy',
        ]);
    }

    /**
     * Assign (or reassign) an approved driver to an order.
     *
     * @throws ValidationException
     */
    public function assignDriver(Order $order, User $driver): Order
    {
        $this->assertIsDriver($driver);

        if (! $driver->driverProfile?->is_approved) {
            throw ValidationException::withMessages(['driver' => ['This driver has not been approved yet.']]);
        }

        if (in_array($order->status, [Order::STATUS_DELIVERED, Order::STATUS_CANCELLED])) {
            throw ValidationException::withMessages(['order' => ['Cannot assign a driver to a completed or cancelled order.']]);
        }

        $isMarketplaceDriverOrder = $order->store_id !== null
            && $order->fulfillment_method === FulfillmentMethod::RequestDriver->value;
        if ($isMarketplaceDriverOrder && $order->status !== Order::STATUS_READY) {
            throw ValidationException::withMessages([
                'order' => ['This marketplace order must be marked ready by the supplier before assigning a driver.'],
            ]);
        }

        // Progressive payment-policy gate — admins cannot bypass a blocked
        // driver's payment threshold. If they need to force an assignment
        // they must first clear the driver's balance (or toggle is_blocked
        // on the profile).
        $this->driverPolicy->assertCanReceiveOrder($driver);

        // Calculate the admin commission for this order using the price that
        // was snapshotted when the customer placed it. Only set it if not
        // already locked in — reassignment won't silently bump the fee.
        $price = $order->price !== null ? (float) $order->price : 0.0;
        $commission = PlatformSetting::commissionFor($price);

        $updates = [
            'driver_id' => $driver->id,
            'status' => $isMarketplaceDriverOrder ? Order::STATUS_READY : Order::STATUS_ACCEPTED,
        ];
        if ($order->platform_fee === null) {
            $updates['platform_fee'] = $commission;
        }

        $order->update($updates);

        $this->orderService->logStatus($order, $updates['status'], $driver->id, 'Assigned by admin');
        $this->tracking->stopTrackingOrder($order);

        return $order->load(['customer', 'driver', 'statusLogs.changedBy']);
    }

    /**
     * List all approved drivers (for assignment dropdowns).
     */
    public function listApprovedDrivers(): Collection
    {
        return User::with('driverProfile')
            ->where('role', User::ROLE_DRIVER)
            ->whereHas('driverProfile', fn ($q) => $q->where('is_approved', true))
            ->orderBy('name')
            ->get();
    }

    /**
     * Full platform settings snapshot: global prices + commission percent.
     * This is what the admin "Settings" / "Pricing" screen reads.
     */
    public function getPlatformSettings(): array
    {
        return PlatformSetting::getSnapshot();
    }

    /**
     * Update the global delivery price list. Keys must be positive litre quantities.
     *
     * @param  array<int|string, float|int|string>  $prices
     *
     * @throws ValidationException
     */
    public function updateDeliveryPrices(array $prices): array
    {
        if ($prices === []) {
            throw ValidationException::withMessages([
                'delivery_prices' => ['Add at least one litre tier.'],
            ]);
        }

        foreach ($prices as $k => $v) {
            if (! is_numeric($k) || (int) $k <= 0) {
                throw ValidationException::withMessages([
                    'delivery_prices' => ['Each litre tier must be a positive number.'],
                ]);
            }

            if (! is_numeric($v) || (float) $v < 0) {
                throw ValidationException::withMessages([
                    'delivery_prices' => ["Price for {$k} litres must be a non-negative number."],
                ]);
            }
        }

        PlatformSetting::setDeliveryPrices($prices);

        return [
            'message' => 'Global delivery prices updated.',
            'delivery_prices' => PlatformSetting::getDeliveryPrices(),
            'volume_tiers' => PlatformSetting::getVolumeTiers(),
        ];
    }

    /**
     * Replace the grouped customer-facing price list catalogue.
     *
     * @param  array<int, array{id?: int|string|null, name?: string|null, prices?: array<int, array{quantity?: string|null, price?: float|int|string|null}>}>  $categories
     *
     * @throws ValidationException
     */
    public function updatePriceListCategories(array $categories): array
    {
        if ($categories === []) {
            throw ValidationException::withMessages([
                'price_list_categories' => ['Add at least one price list category.'],
            ]);
        }

        $cleanCategories = [];
        $seenNames = [];

        foreach ($categories as $categoryIndex => $category) {
            $name = trim((string) ($category['name'] ?? ''));
            if ($name === '') {
                throw ValidationException::withMessages([
                    "price_list_categories.{$categoryIndex}.name" => ['Every price list category needs a name.'],
                ]);
            }

            $nameKey = strtolower($name);
            if (isset($seenNames[$nameKey])) {
                throw ValidationException::withMessages([
                    "price_list_categories.{$categoryIndex}.name" => ["The price list category \"{$name}\" is duplicated."],
                ]);
            }
            $seenNames[$nameKey] = true;

            $prices = $category['prices'] ?? [];
            if (! is_array($prices) || $prices === []) {
                throw ValidationException::withMessages([
                    "price_list_categories.{$categoryIndex}.prices" => ["Add at least one price under {$name}."],
                ]);
            }

            $cleanPrices = [];
            $seenQuantities = [];
            foreach ($prices as $priceIndex => $row) {
                $quantity = trim((string) ($row['quantity'] ?? ''));
                if ($quantity === '') {
                    throw ValidationException::withMessages([
                        "price_list_categories.{$categoryIndex}.prices.{$priceIndex}.quantity" => ['Every price row needs a quantity label.'],
                    ]);
                }

                $quantityKey = strtolower($quantity);
                if (isset($seenQuantities[$quantityKey])) {
                    throw ValidationException::withMessages([
                        "price_list_categories.{$categoryIndex}.prices.{$priceIndex}.quantity" => ["{$quantity} is duplicated under {$name}."],
                    ]);
                }
                $seenQuantities[$quantityKey] = true;

                if (! array_key_exists('price', $row) || ! is_numeric($row['price']) || (float) $row['price'] < 0) {
                    throw ValidationException::withMessages([
                        "price_list_categories.{$categoryIndex}.prices.{$priceIndex}.price" => ["Enter a valid non-negative price for {$quantity}."],
                    ]);
                }

                $cleanPrices[] = [
                    'quantity' => $quantity,
                    'quantity_liters' => $this->litresFromQuantity($quantity),
                    'price' => (float) $row['price'],
                ];
            }

            $cleanCategories[] = [
                'id' => isset($category['id']) && is_numeric($category['id']) ? (int) $category['id'] : null,
                'name' => $name,
                'prices' => $cleanPrices,
            ];
        }

        DB::transaction(function () use ($cleanCategories): void {
            $keepCategoryIds = [];

            foreach ($cleanCategories as $categoryPayload) {
                $category = $categoryPayload['id']
                    ? PriceListCategory::query()->find($categoryPayload['id'])
                    : null;

                if ($category) {
                    $category->update(['name' => $categoryPayload['name']]);
                } else {
                    $category = PriceListCategory::query()->create(['name' => $categoryPayload['name']]);
                }

                $keepCategoryIds[] = $category->id;
                $category->prices()->delete();

                foreach ($categoryPayload['prices'] as $pricePayload) {
                    $category->prices()->create($pricePayload);
                }
            }

            PriceListCategory::query()
                ->whereNotIn('id', $keepCategoryIds)
                ->delete();
        });

        PlatformSetting::clearPublicPricingCache();

        return [
            'message' => 'Price list categories updated.',
            'price_list_categories' => PlatformSetting::getPriceListCategories(),
            'delivery_prices' => PlatformSetting::getDeliveryPrices(),
            'volume_tiers' => PlatformSetting::getVolumeTiers(),
        ];
    }

    /**
     * Update the admin commission percent.
     *
     * @throws ValidationException
     */
    public function updateCommissionPercent(float $percent): array
    {
        if ($percent < 0 || $percent > 100) {
            throw ValidationException::withMessages([
                'commission_percent' => ['Commission percent must be between 0 and 100.'],
            ]);
        }
        PlatformSetting::setCommissionPercent($percent);

        return [
            'commission_percent' => $percent,
            'message' => 'Admin commission percent updated.',
        ];
    }

    public function updatePayfastAvailability(bool $enabled, ?string $message = null): array
    {
        if (! Schema::hasColumns('platform_settings', ['payfast_enabled', 'payfast_disabled_message'])) {
            throw ValidationException::withMessages([
                'payfast' => ['PayFast settings are not installed yet. Please run the latest database migrations, then try again.'],
            ]);
        }

        PlatformSetting::setPayfastAvailability($enabled, $message);

        return [
            'payfast_enabled' => PlatformSetting::isPayfastEnabled(),
            'payfast_disabled_message' => PlatformSetting::getPayfastDisabledMessage(),
            'message' => $enabled ? 'PayFast payments enabled.' : 'PayFast payments disabled.',
        ];
    }

    public function updateCustomerPayfastAvailability(bool $enabled, ?string $message = null): array
    {
        if (! Schema::hasColumns('platform_settings', ['customer_payfast_enabled', 'customer_payfast_disabled_message'])) {
            throw ValidationException::withMessages([
                'customer_payfast' => ['Customer payment settings are not installed yet. Please run the latest database migrations, then try again.'],
            ]);
        }

        PlatformSetting::setCustomerPayfastAvailability($enabled, $message);

        return [
            'customer_payfast_enabled' => PlatformSetting::isCustomerPayfastEnabled(),
            'customer_payfast_disabled_message' => PlatformSetting::getCustomerPayfastDisabledMessage(),
            'message' => $enabled ? 'Customer PayFast payments enabled.' : 'Customer PayFast payments disabled.',
        ];
    }

    private function litresFromQuantity(string $quantity): ?int
    {
        if (preg_match('/^\s*(\d+)\s*l?\s*$/i', $quantity, $matches)) {
            return (int) $matches[1];
        }

        return null;
    }

    /**
     * All approved drivers with their delivery counts and platform commission
     * owed. Commission owed per order is always the snapshot that was locked
     * in at acceptance time — changes to prices or the commission percent
     * never rewrite history.
     */
    public function getDriverFees(): array
    {
        $drivers = User::with('driverProfile')
            ->where('role', User::ROLE_DRIVER)
            ->whereHas('driverProfile', fn ($q) => $q->where('is_approved', true))
            ->orderBy('name')
            ->get();

        $rows = $drivers->map(function (User $driver) {
            $deliveredOrders = Order::where('driver_id', $driver->id)
                ->where('status', Order::STATUS_DELIVERED)
                ->get(['id', 'platform_fee', 'price']);

            $deliveries = $deliveredOrders->count();
            $totalFeeOwed = (float) $deliveredOrders->sum(
                fn ($o) => $o->platform_fee !== null ? (float) $o->platform_fee : 0.0
            );
            $totalGross = (float) $deliveredOrders->sum(
                fn ($o) => $o->price !== null ? (float) $o->price : 0.0
            );
            $totalPaid = (float) DriverPayment::where('driver_id', $driver->id)
                ->where('status', 'confirmed')
                ->sum('amount');
            $totalPending = (float) DriverPayment::where('driver_id', $driver->id)
                ->where('status', 'pending')
                ->where(function ($query) {
                    $query->where('payment_method', 'manual')
                        ->orWhereNotNull('provider_reference');
                })
                ->sum('amount');
            $outstanding = max(0.0, round($totalFeeOwed - $totalPaid, 2));
            $threshold = $this->driverPolicy->getMinimumPaymentThreshold($driver);

            return [
                'driver_id' => $driver->id,
                'name' => $driver->name,
                'email' => $driver->email,
                'phone' => $driver->phone,
                'vehicle_plate' => $driver->driverProfile?->vehicle_plate,
                'total_deliveries' => $deliveries,
                'total_gross' => $totalGross,
                'total_fee_owed' => $totalFeeOwed,
                'total_fee_paid' => $totalPaid,
                'total_fee_pending' => $totalPending,
                'total_fee_outstanding' => $outstanding,
                'payment_threshold' => $threshold,
                'threshold_percent' => $threshold > 0 ? min(100, round(($outstanding / $threshold) * 100)) : 0,
                'is_payment_blocked' => $outstanding >= $threshold,
            ];
        })->sortByDesc('total_fee_outstanding')->values();

        return [
            'drivers' => $rows,
            'commission_percent' => PlatformSetting::getCommissionPercent(),
            'total_owed' => $rows->sum('total_fee_owed'),
            'total_paid' => $rows->sum('total_fee_paid'),
            'total_pending' => $rows->sum('total_fee_pending'),
            'total_outstanding' => $rows->sum('total_fee_outstanding'),
        ];
    }

    /**
     * @throws ValidationException
     */
    private function assertIsDriver(User $user): void
    {
        if (! $user->isDriver()) {
            throw ValidationException::withMessages([
                'user' => ['The specified user is not a driver.'],
            ]);
        }
    }

    private function phoneExists(string $phone, ?int $ignoreUserId = null): bool
    {
        $query = User::where('phone', $phone);

        if ($ignoreUserId !== null) {
            $query->where('id', '!=', $ignoreUserId);
        }

        if ($query->exists()) {
            return true;
        }

        $fallbackQuery = User::query()
            ->whereNotNull('phone')
            ->when($ignoreUserId !== null, fn ($q) => $q->where('id', '!=', $ignoreUserId));

        return $fallbackQuery
            ->get(['id', 'phone'])
            ->contains(fn (User $user): bool => PhoneNumber::normalize($user->phone) === $phone);
    }

    private function ensureCustomerNumber(User $user): void
    {
        if (! $user->isCustomer() || ! Schema::hasColumn('users', 'customer_number') || $user->customer_number) {
            return;
        }

        $user->forceFill([
            'customer_number' => $this->customerNumberFor($user),
        ])->save();
    }

    private function customerNumberFor(User $user): string
    {
        return sprintf('WD-C-%06d', $user->id);
    }

    private function driverNumberFor(User $user): string
    {
        return sprintf('WD-D-%06d', $user->id);
    }
}
