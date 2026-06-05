<?php

return [
    'sandbox'     => env('PAYFAST_SANDBOX', true),
    'merchant_id' => env('PAYFAST_MERCHANT_ID', ''),
    'merchant_key'=> env('PAYFAST_MERCHANT_KEY', ''),
    'passphrase'  => env('PAYFAST_PASSPHRASE', ''),

    'sandbox_url' => 'https://sandbox.payfast.co.za/eng/process',
    'live_url'    => 'https://www.payfast.co.za/eng/process',

    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'backend_url'  => env('APP_URL', 'http://localhost:8000'),
];
