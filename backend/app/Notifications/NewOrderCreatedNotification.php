<?php

namespace App\Notifications;

use App\Models\Order;
use App\Notifications\Contracts\SendsPushNotification;
use Illuminate\Notifications\Notification;

class NewOrderCreatedNotification extends Notification implements SendsPushNotification
{
    public function __construct(
        private readonly Order $order,
    ) {}

    /**
     * @return string[]
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        return $this->payload();
    }

    /**
     * @return array<string, mixed>
     */
    public function toPushPayload(): array
    {
        return $this->payload() + [
            'icon' => '/icon.svg',
            'badge' => '/icon.svg',
            'tag' => 'order-created-' . $this->order->id,
            'vibrate' => [120, 60, 120],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(): array
    {
        return [
            'type' => 'order.created',
            'title' => 'New WaterDrops Order',
            'body' => 'A new customer has placed an order. Tap to view it.',
            'url' => '/admin/orders?order=' . $this->order->id,
            'order_id' => $this->order->id,
            'customer_id' => $this->order->customer_id,
            'created_at' => $this->order->created_at?->toIso8601String(),
        ];
    }
}
