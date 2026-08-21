<?php

namespace App\Policies;

use App\Models\Supplier;
use App\Models\User;
use App\Support\AdminPermissions;

class SupplierPolicy
{
    public function view(User $user, Supplier $supplier): bool
    {
        return $this->owns($user, $supplier) || $this->canManage($user);
    }

    public function create(User $user): bool
    {
        return $this->canManage($user);
    }

    public function update(User $user, Supplier $supplier): bool
    {
        return $this->owns($user, $supplier) || $this->canManage($user);
    }

    public function delete(User $user, Supplier $supplier): bool
    {
        return $this->canManage($user);
    }

    private function owns(User $user, Supplier $supplier): bool
    {
        return $user->isSupplier() && $supplier->user_id === $user->id;
    }

    private function canManage(User $user): bool
    {
        return $user->isAdmin() && $user->can(AdminPermissions::MANAGE_MARKETPLACE);
    }
}
