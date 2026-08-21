<?php

namespace App\Services;

use App\Models\PushSubscription;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use JsonException;
use Minishlink\WebPush\Subscription as WebPushSubscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class PushNotificationService
{
    /**
     * @param  Collection<int, mixed>  $users
     * @param  array<string, mixed>  $payload
     */
    public function sendToUsers(Collection $users, array $payload): void
    {
        $userIds = $users->pluck('id')->filter()->unique()->values();

        if ($userIds->isEmpty()) {
            $this->logStage('push.skipped_no_recipients');

            return;
        }

        $this->logStage('push.started', [
            'recipient_ids' => $userIds->all(),
            'payload_type' => $payload['type'] ?? null,
            'payload_url' => $payload['url'] ?? null,
        ]);

        if (! $this->isConfigured()) {
            Log::warning('Web Push delivery skipped because VAPID is not configured.', [
                'recipient_ids' => $userIds->all(),
                'has_public_key' => trim((string) config('notifications.web_push.public_key')) !== '',
                'has_private_key' => trim((string) config('notifications.web_push.private_key')) !== '',
                'has_subject' => trim((string) config('notifications.web_push.subject')) !== '',
            ]);

            return;
        }

        $subscriptions = PushSubscription::query()
            ->active()
            ->whereIn('user_id', $userIds->all())
            ->get();

        if ($subscriptions->isEmpty()) {
            $this->logStage('push.skipped_no_active_subscriptions', [
                'recipient_ids' => $userIds->all(),
            ]);

            return;
        }

        $this->logStage('push.subscriptions_loaded', [
            'recipient_ids' => $userIds->all(),
            'subscription_count' => $subscriptions->count(),
            'subscription_ids' => $subscriptions->pluck('id')->all(),
        ]);

        try {
            $payloadJson = json_encode($this->normalizePayload($payload), JSON_THROW_ON_ERROR);
            $this->logStage('push.payload_encoded', [
                'payload_bytes' => strlen($payloadJson),
            ]);
        } catch (JsonException $e) {
            Log::error('Failed to encode Web Push notification payload.', [
                'payload' => $payload,
                'exception' => $e,
            ]);

            return;
        }

        $webPush = new WebPush($this->auth());
        $options = [
            'TTL' => (int) config('notifications.web_push.default_ttl', 3600),
        ];

        foreach ($subscriptions as $subscription) {
            $this->sendToSubscription($webPush, $subscription, $payloadJson, $options);
        }
    }

    private function isConfigured(): bool
    {
        return trim((string) config('notifications.web_push.public_key')) !== ''
            && trim((string) config('notifications.web_push.private_key')) !== ''
            && trim((string) config('notifications.web_push.subject')) !== '';
    }

    /**
     * @return array<string, mixed>
     */
    private function auth(): array
    {
        return [
            'VAPID' => [
                'subject' => (string) config('notifications.web_push.subject'),
                'publicKey' => (string) config('notifications.web_push.public_key'),
                'privateKey' => (string) config('notifications.web_push.private_key'),
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    private function normalizePayload(array $payload): array
    {
        return [
            'title' => $payload['title'] ?? 'KasiVibes',
            'body' => $payload['body'] ?? 'You have a new notification.',
            'url' => $payload['url'] ?? '/',
            'icon' => $payload['icon'] ?? '/icon.svg',
            'badge' => $payload['badge'] ?? '/icon.svg',
            'tag' => $payload['tag'] ?? null,
            'vibrate' => $payload['vibrate'] ?? [120, 60, 120],
            'timestamp' => now()->getTimestampMs(),
        ] + $payload;
    }

    /**
     * @param  array<string, mixed>  $options
     */
    private function sendToSubscription(
        WebPush $webPush,
        PushSubscription $subscription,
        string $payloadJson,
        array $options,
    ): void {
        try {
            $this->logStage('push.subscription_send.started', [
                'subscription_id' => $subscription->id,
                'user_id' => $subscription->user_id,
                'endpoint_hash' => $subscription->endpoint_hash,
                'content_encoding' => $subscription->content_encoding,
            ]);

            $report = $webPush->sendOneNotification(
                WebPushSubscription::create([
                    'endpoint' => $subscription->endpoint,
                    'publicKey' => $subscription->public_key,
                    'authToken' => $subscription->auth_token,
                    'contentEncoding' => $subscription->content_encoding ?: 'aes128gcm',
                ]),
                $payloadJson,
                $options,
            );

            if ($report->isSuccess()) {
                $subscription->forceFill(['last_used_at' => now()])->save();
                $this->logStage('push.subscription_send.succeeded', [
                    'subscription_id' => $subscription->id,
                    'user_id' => $subscription->user_id,
                    'endpoint_hash' => $subscription->endpoint_hash,
                ]);

                return;
            }

            $response = method_exists($report, 'getResponse') ? $report->getResponse() : null;
            $statusCode = $response?->getStatusCode();
            $reason = method_exists($report, 'getReason') ? (string) $report->getReason() : null;
            $expired = method_exists($report, 'isSubscriptionExpired') && $report->isSubscriptionExpired();
            $credentialMismatch = $statusCode === 403 && Str::contains(Str::lower((string) $reason), [
                'vapid',
                'authorization',
                'credentials',
                'subscription',
            ]);

            if ($expired || $credentialMismatch || in_array($statusCode, [400, 404, 410], true)) {
                $subscription->revoke();
                $this->logStage('push.subscription_revoked', [
                    'subscription_id' => $subscription->id,
                    'user_id' => $subscription->user_id,
                    'status' => $statusCode,
                    'expired' => $expired,
                    'credential_mismatch' => $credentialMismatch,
                ]);
            }

            Log::warning('Web Push delivery failed.', [
                'subscription_id' => $subscription->id,
                'user_id' => $subscription->user_id,
                'status' => $statusCode,
                'reason' => $reason,
            ]);
        } catch (Throwable $e) {
            Log::warning('Web Push delivery threw an exception.', [
                'subscription_id' => $subscription->id,
                'user_id' => $subscription->user_id,
                'exception' => $e,
            ]);
        }
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function logStage(string $stage, array $context = []): void
    {
        if (! config('notifications.logging.enabled')) {
            return;
        }

        Log::info('Notifications: '.$stage, $context);
    }
}
