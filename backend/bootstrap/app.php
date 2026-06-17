<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        api: __DIR__ . '/../routes/api.php',
        apiPrefix: 'api',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // Register the role middleware alias
        $middleware->alias([
            'role' => \App\Http\Middleware\RoleMiddleware::class,
            'approved_driver' => \App\Http\Middleware\ApprovedDriverMiddleware::class,
        ]);

        // Pure token-based API — exclude all API routes from CSRF
        $middleware->validateCsrfTokens(except: ['api/*']);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // Return JSON errors for API requests
        $exceptions->shouldRenderJsonWhen(fn($request) => $request->is('api/*'));
    })
    ->create();
