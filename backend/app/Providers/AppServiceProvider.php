<?php

namespace App\Providers;

use App\Support\AdminPermissions;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        RateLimiter::for('public-pricing', function (Request $request) {
            return Limit::perMinute(30)
                ->by($request->ip() ?: 'unknown')
                ->response(function (Request $request, array $headers) {
                    return response()->json([
                        'message' => 'Too many pricing requests. Please wait a moment and try again.',
                    ], 429, $headers);
                });
        });

        Gate::before(function ($user, string $ability): ?bool {
            return $user->hasRole(AdminPermissions::ROLE_SUPER_ADMIN) ? true : null;
        });
    }
}
