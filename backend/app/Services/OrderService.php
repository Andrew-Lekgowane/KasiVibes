<?php

namespace App\Services;

use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\PlatformSetting;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Validation\ValidationException;

class OrderService
{
    /**
     * Create a new order for the given customer and log the initial status.
     *
     * @param  array{
     *   quantity_liters: int,
     *   delivery_type: string,
     *   scheduled_at?: string|null,
     *   address: string,
     *   lat: float,
     *   lng: float,
     *   notes?: string|null
     * } $data
     */
    public function create(User $customer, array $data): Order
    {
        // Look up the current global price for the requested volume and
        // snapshot it onto the order so later price changes don't rewrite
        // what this customer was quoted.
        $qty   = (int) $data['quantity_liters'];
        $price = PlatformSetting::getPriceFor($qty);

        if ($price === null) {
            $available = array_keys(PlatformSetting::getDeliveryPrices());
            throw ValidationException::withMessages([
                'quantity_liters' => [
                    "No price is configured for {$qty} litres. Available sizes: "
                        . implode(', ', $available) . ' litres.',
                ],
            ]);
        }

        $order = Order::create([
            'customer_id'     => $customer->id,
            'quantity_liters' => $qty,
            'delivery_type'   => $data['delivery_type'],
            'scheduled_at'    => $data['scheduled_at'] ?? null,
            'status'          => Order::STATUS_PENDING,
            'address'         => $data['address'],
            'lat'             => $data['lat'],
            'lng'             => $data['lng'],
            'notes'           => $data['notes'] ?? null,
            'price'           => $price,
        ]);

        $this->logStatus($order, Order::STATUS_PENDING, $customer->id, 'Order created');

        return $order->load(['customer', 'statusLogs.changedBy']);
    }

    /**
     * Current global price list for the customer-facing "how much will I pay"
     * view. Safe for any authenticated role.
     *
     * @return array{prices: array<string,float>, tiers: int[], commission_percent: float}
     */
    public function getPublicPricing(): array
    {
        return [
            'prices'             => PlatformSetting::getDeliveryPrices(),
            'tiers'              => PlatformSetting::VOLUME_TIERS,
            'commission_percent' => PlatformSetting::getCommissionPercent(),
        ];
    }

    /**
     * Paginated list of a customer's own orders.
     */
    public function getCustomerOrders(User $customer, int $page = 1): LengthAwarePaginator
    {
        return Order::with(['driver.driverProfile', 'statusLogs'])
            ->where('customer_id', $customer->id)
            ->orderBy('created_at', 'desc')
            ->paginate(10, ['*'], 'page', $page);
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

        if (!$canView) {
            throw new AuthorizationException('You do not have access to this order.');
        }

        return $order->load(['customer', 'driver.driverProfile', 'statusLogs.changedBy']);
    }

    /**
     * Append a status transition record to order_status_logs.
     */
    public function logStatus(Order $order, string $status, int $changedById, ?string $note = null): void
    {
        OrderStatusLog::create([
            'order_id'   => $order->id,
            'status'     => $status,
            'changed_by' => $changedById,
            'note'       => $note,
        ]);
    }
}
