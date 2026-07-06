<?php

return [
    'osrm' => [
        'base_url' => env('OSRM_BASE_URL', 'https://router.project-osrm.org'),
        'timeout_seconds' => (int) env('OSRM_TIMEOUT_SECONDS', 4),
    ],

    'location' => [
        'stale_after_minutes' => (int) env('DRIVER_LOCATION_STALE_AFTER_MINUTES', 2),
        'update_interval_seconds' => (int) env('DRIVER_LOCATION_UPDATE_INTERVAL_SECONDS', 15),
    ],

    'fallback' => [
        'average_speed_kmh' => (float) env('TRACKING_FALLBACK_SPEED_KMH', 35),
    ],
];
