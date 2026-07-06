<?php

namespace App\Services;

use App\Models\User;
use App\Notifications\Contracts\SendsPushNotification;
use Illuminate\Notifications\Notification;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification as NotificationFacade;
use Throwable;

class NotificationDispatchService
{
    public function __construct(
        private readonly PushNotificationService $pushNotifications,
    ) {}

    /**
     * @param  iterable<int, User>  $recipients
     */
    public function send(iterable $recipients, Notification $notification): void
    {
        $recipientCollection = $recipients instanceof Collection
            ? $recipients
            : collect($recipients);

        if ($recipientCollection->isEmpty()) {
            $this->logStage('dispatch.skipped_no_recipients', [
                'notification' => $notification::class,
            ]);
            return;
        }

        $recipientIds = $recipientCollection->pluck('id')->all();
        $this->logStage('dispatch.started', [
            'notification' => $notification::class,
            'recipient_ids' => $recipientIds,
        ]);

        try {
            NotificationFacade::send($recipientCollection, $notification);
            $this->logStage('dispatch.database_stored', [
                'notification' => $notification::class,
                'recipient_ids' => $recipientIds,
            ]);
        } catch (Throwable $e) {
            Log::error('Failed to store database notification.', [
                'notification' => $notification::class,
                'recipient_ids' => $recipientIds,
                'exception' => $e,
            ]);
        }

        if ($notification instanceof SendsPushNotification) {
            $this->logStage('dispatch.push_delegated', [
                'notification' => $notification::class,
                'recipient_ids' => $recipientIds,
            ]);

            $this->pushNotifications->sendToUsers(
                $recipientCollection,
                $notification->toPushPayload(),
            );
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
