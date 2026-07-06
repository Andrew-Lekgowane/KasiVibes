<?php

$orderCreatedAdminTypes = array_values(array_filter(array_map(
    static fn (string $value): string => trim($value),
    explode(',', env('ORDER_CREATED_NOTIFICATION_ADMIN_TYPES', 'Super Admin,Operations Admin')),
)));

return [
    'logging' => [
        'enabled' => (bool) env('NOTIFICATION_DEBUG_LOGGING', env('APP_DEBUG', false)),
    ],

    'web_push' => [
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
        'subject' => env('VAPID_SUBJECT', env('APP_URL')),
        'default_ttl' => (int) env('VAPID_TTL', 3600),
    ],

    'order_created' => [
        'admin_types' => $orderCreatedAdminTypes,
    ],
];
