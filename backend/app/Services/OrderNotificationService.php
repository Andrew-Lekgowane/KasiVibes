<?php

namespace App\Services;

use App\Models\Order;
use App\Notifications\NewOrderCreatedNotification;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrderNotificationService
{
    public function __construct(
        private readonly NotificationAudienceService $audiences,
        private readonly NotificationDispatchService $dispatcher,
    ) {}

    public function orderCreated(Order $order): void
    {
        try {
            $adminTypes = config('notifications.order_created.admin_types', []);
            $this->logStage('order_created.started', [
                'order_id' => $order->id,
                'admin_types' => $adminTypes,
            ]);

            $recipients = $this->audiences->adminsWithTypes($adminTypes);
            $this->logStage('order_created.recipients_resolved', [
                'order_id' => $order->id,
                'recipient_ids' => $recipients->pluck('id')->all(),
                'recipient_count' => $recipients->count(),
            ]);

            $this->dispatcher->send(
                $recipients,
                new NewOrderCreatedNotification($order),
            );
            $this->logStage('order_created.completed', [
                'order_id' => $order->id,
            ]);
        } catch (Throwable $e) {
            Log::error('Failed to dispatch order-created notifications.', [
                'order_id' => $order->id,
                'exception' => $e,
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function logStage(string $stage, array $context = []): void
    {
        if (!config('notifications.logging.enabled')) {
            return;
        }

        Log::info('Notifications: ' . $stage, $context);
    }
}
