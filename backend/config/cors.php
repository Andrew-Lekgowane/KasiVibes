<?php

$configuredOrigins = array_merge(
    [env('FRONTEND_URL')],
    explode(',', (string) env('FRONTEND_URLS', '')),
);

$allowedOrigins = array_values(array_unique(array_filter(array_map(
    static fn (?string $origin): ?string => $origin !== null ? rtrim(trim($origin), '/') : null,
    array_merge($configuredOrigins, [
        'http://localhost:3000',
        'http://localhost:3004',
        'http://127.0.0.1:3000',
        'http://127.0.0.1:3004',
        'https://kasivibes.co.za',
        'https://www.kasivibes.co.za',
        'https://waterdrops.co.za',
        'https://www.waterdrops.co.za',
        'https://water-drop.vercel.app',
    ]),
))));

return [
    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    'allowed_origins' => $allowedOrigins,

    'allowed_origins_patterns' => [
        '#^https://kasivibes(?:-[a-z0-9-]+)?\.vercel\.app$#',
        '#^https://water-drop(?:-[a-z0-9-]+)?\.vercel\.app$#',
    ],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,
];
