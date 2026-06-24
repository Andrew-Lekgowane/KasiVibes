<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Cross-Origin Resource Sharing (CORS) Configuration
    |--------------------------------------------------------------------------
    */

    'paths' => ['api/*', 'sanctum/csrf-cookie'],

    'allowed_methods' => ['*'],

    // 'allowed_origins' => array_values(array_unique(array_filter([
    //     env('FRONTEND_URL', 'http://localhost:3000'),
    //     'http://localhost:3000',
    //     'http://localhost:3004',
    //     'http://127.0.0.1:3000',
    //     'http://127.0.0.1:3004',
    // ]))),
'allowed_origins' => array_values(array_unique(array_filter([
    env('FRONTEND_URL', 'http://localhost:3000'),

    'http://localhost:3000',
    'http://localhost:3004',
    'http://127.0.0.1:3000',
    'http://127.0.0.1:3004',

    'https://waterdrops.co.za',
    'https://www.waterdrops.co.za',
    'https://your-vercel-app.vercel.app',
]))),
    'allowed_origins_patterns' => [],

    'allowed_headers' => ['*'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => true,
];
