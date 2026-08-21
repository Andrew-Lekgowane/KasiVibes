<?php

namespace App\Policies;

use App\Models\Product;
use App\Models\User;
use App\Support\AdminPermissions;

class ProductPolicy
{
    public function create(User $user): bool
    {
        return $user->isSupplier() || $this->canManage($user);
    }

    public function update(User $user, Product $product): bool
    {
        return $this->owns($user, $product) || $this->canManage($user);
    }

    public function delete(User $user, Product $product): bool
    {
        return $this->owns($user, $product) || $this->canManage($user);
    }

    private function owns(User $user, Product $product): bool
    {
        return $user->isSupplier() && $product->supplier?->user_id === $user->id;
    }

    private function canManage(User $user): bool
    {
        return $user->isAdmin() && $user->can(AdminPermissions::MANAGE_MARKETPLACE);
    }
}
