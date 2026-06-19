<?php

namespace App\Providers;

use App\Support\AdminPermissions;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::before(function ($user, string $ability): ?bool {
            return $user->hasRole(AdminPermissions::ROLE_SUPER_ADMIN) ? true : null;
        });
    }
}
