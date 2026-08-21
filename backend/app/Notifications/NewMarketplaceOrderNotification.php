<?php

namespace App\Notifications;

use App\Models\Order;
use App\Notifications\Contracts\SendsPushNotification;
use Illuminate\Notifications\Notification;

class NewMarketplaceOrderNotification extends Notification implements SendsPushNotification
{
    public function __construct(private readonly Order $order) {}

    /** @return string[] */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /** @return array<string, mixed> */
    public function toDatabase(object $notifiable): array
    {
        return $this->payload();
    }

    /** @return array<string, mixed> */
    public function toPushPayload(): array
    {
        return $this->payload() + [
            'icon' => '/icon.svg',
            'badge' => '/icon.svg',
            'tag' => 'marketplace-order-'.$this->order->id,
            'vibrate' => [120, 60, 120],
        ];
    }

    /** @return array<string, mixed> */
    private function payload(): array
    {
        return [
            'type' => 'marketplace.order.created',
            'title' => 'New KasiVibes order',
            'body' => sprintf('Order #%d has been placed with your store.', $this->order->id),
            'url' => '/supplier/orders?order='.$this->order->id,
            'order_id' => $this->order->id,
            'store_id' => $this->order->store_id,
            'created_at' => $this->order->created_at?->toIso8601String(),
        ];
    }
}
