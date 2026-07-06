<?php

namespace App\Http\Controllers;

use App\Http\Requests\StorePushSubscriptionRequest;
use App\Models\PushSubscription;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class PushSubscriptionController extends Controller
{
    public function publicKey(): JsonResponse
    {
        $publicKey = trim((string) config('notifications.web_push.public_key'));
        $this->logStage('push.public_key.requested', [
            'configured' => $publicKey !== '',
        ]);

        return response()->json([
            'configured' => $publicKey !== '',
            'public_key' => $publicKey !== '' ? $publicKey : null,
        ]);
    }

    public function diagnostics(Request $request): JsonResponse
    {
        $user = $request->user();
        $hasPublicKey = trim((string) config('notifications.web_push.public_key')) !== '';
        $hasPrivateKey = trim((string) config('notifications.web_push.private_key')) !== '';
        $hasSubject = trim((string) config('notifications.web_push.subject')) !== '';
        $hasPushTable = Schema::hasTable('push_subscriptions');
        $hasNotificationsTable = Schema::hasTable('notifications');

        $activeSubscriptions = $hasPushTable
            ? PushSubscription::query()->active()->where('user_id', $user->id)->count()
            : 0;

        $diagnostics = [
            'user_id' => $user->id,
            'user_role' => $user->role,
            'admin_type' => $user->admin_type,
            'tables' => [
                'notifications' => $hasNotificationsTable,
                'push_subscriptions' => $hasPushTable,
            ],
            'vapid' => [
                'configured' => $hasPublicKey && $hasPrivateKey && $hasSubject,
                'has_public_key' => $hasPublicKey,
                'has_private_key' => $hasPrivateKey,
                'has_subject' => $hasSubject,
                'subject' => config('notifications.web_push.subject'),
            ],
            'active_subscriptions' => $activeSubscriptions,
            'order_created_admin_types' => config('notifications.order_created.admin_types', []),
        ];

        $this->logStage('push.diagnostics.requested', $diagnostics);

        return response()->json($diagnostics);
    }

    public function store(StorePushSubscriptionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $endpoint = $validated['endpoint'];
        $endpointHash = PushSubscription::hashEndpoint($endpoint);

        $this->logStage('push.subscription.store.started', [
            'user_id' => $request->user()->id,
            'endpoint_hash' => $endpointHash,
            'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
            'user_agent' => Str::limit((string) $request->userAgent(), 250, ''),
        ]);

        $subscription = PushSubscription::updateOrCreate(
            ['endpoint_hash' => $endpointHash],
            [
                'user_id' => $request->user()->id,
                'endpoint' => $endpoint,
                'public_key' => $validated['keys']['p256dh'],
                'auth_token' => $validated['keys']['auth'],
                'content_encoding' => $validated['contentEncoding'] ?? 'aes128gcm',
                'user_agent' => Str::limit((string) $request->userAgent(), 1000, ''),
                'last_used_at' => now(),
                'revoked_at' => null,
            ],
        );

        $this->logStage('push.subscription.store.completed', [
            'user_id' => $request->user()->id,
            'subscription_id' => $subscription->id,
            'endpoint_hash' => $endpointHash,
            'created' => $subscription->wasRecentlyCreated,
        ]);

        return response()->json([
            'message' => 'Push subscription saved.',
            'subscription_id' => $subscription->id,
        ], $subscription->wasRecentlyCreated ? 201 : 200);
    }

    public function destroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string', 'max:4096'],
        ]);
        $endpointHash = PushSubscription::hashEndpoint($validated['endpoint']);

        $deleted = PushSubscription::query()
            ->where('user_id', $request->user()->id)
            ->where('endpoint_hash', $endpointHash)
            ->delete();

        $this->logStage('push.subscription.destroy.completed', [
            'user_id' => $request->user()->id,
            'endpoint_hash' => $endpointHash,
            'deleted' => $deleted,
        ]);

        return response()->json([
            'message' => $deleted > 0
                ? 'Push subscription removed.'
                : 'Push subscription was already removed.',
        ]);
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
