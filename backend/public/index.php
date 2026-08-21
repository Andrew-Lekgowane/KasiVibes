<?php

use Illuminate\Contracts\Http\Kernel;
use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

if (parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH) === '/api/pricing'
    && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'OPTIONS') {
    $clientHeader = $_SERVER['HTTP_X_WATERDROPS_CLIENT'] ?? '';
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

    if ($clientHeader !== 'waterdrops-web' || $origin === '') {
        http_response_code(403);
        header('Content-Type: application/json');
        header('Cache-Control: no-store, max-age=0');
        echo '{"message":"Pricing is available from the KasiVibes website."}';
        exit;
    }
}

// Determine if the application is in maintenance mode...
$maintenance = __DIR__.'/../storage/framework/maintenance.php';
if (file_exists($maintenance)) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$kernel = $app->make(Kernel::class);

$response = $kernel->handle(
    $request = Request::capture()
)->send();

$kernel->terminate($request, $response);
