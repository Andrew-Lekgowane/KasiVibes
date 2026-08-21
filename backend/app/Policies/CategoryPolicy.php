<?php

namespace App\Policies;

use App\Models\Category;
use App\Models\User;
use App\Support\AdminPermissions;

class CategoryPolicy
{
    public function create(User $user): bool
    {
        return $this->canManage($user);
    }

    public function update(User $user, Category $category): bool
    {
        return $this->canManage($user);
    }

    public function delete(User $user, Category $category): bool
    {
        return $this->canManage($user);
    }

    private function canManage(User $user): bool
    {
        return $user->isAdmin() && $user->can(AdminPermissions::MANAGE_MARKETPLACE);
    }
}
