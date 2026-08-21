<?php

namespace App\Policies;

use App\Models\Store;
use App\Models\User;
use App\Support\AdminPermissions;

class StorePolicy
{
    public function view(User $user, Store $store): bool
    {
        return $this->owns($user, $store) || $this->canManage($user);
    }

    public function update(User $user, Store $store): bool
    {
        return $this->owns($user, $store) || $this->canManage($user);
    }

    private function owns(User $user, Store $store): bool
    {
        return $user->isSupplier() && $store->supplier?->user_id === $user->id;
    }

    private function canManage(User $user): bool
    {
        return $user->isAdmin() && $user->can(AdminPermissions::MANAGE_MARKETPLACE);
    }
}
