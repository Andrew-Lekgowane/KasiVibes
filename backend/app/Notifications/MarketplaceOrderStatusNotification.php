<?php

namespace App\Notifications;

use App\Models\Order;
use App\Notifications\Contracts\SendsPushNotification;
use Illuminate\Notifications\Notification;

class MarketplaceOrderStatusNotification extends Notification implements SendsPushNotification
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
            'tag' => 'marketplace-order-status-'.$this->order->id,
        ];
    }

    /** @return array<string, mixed> */
    private function payload(): array
    {
        $status = str_replace('_', ' ', $this->order->status);

        return [
            'type' => 'marketplace.order.status_updated',
            'title' => 'Order update',
            'body' => sprintf('KasiVibes order #%d is now %s.', $this->order->id, $status),
            'url' => '/customer/orders?order='.$this->order->id,
            'order_id' => $this->order->id,
            'status' => $this->order->status,
            'created_at' => now()->toIso8601String(),
        ];
    }
}
