<?php

use App\Support\AdminPermissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('permissions') || !Schema::hasTable('roles')) {
            return;
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permission = Permission::findOrCreate(AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS, 'web');

        foreach ([AdminPermissions::ROLE_SUPER_ADMIN, 'Operations Admin'] as $roleName) {
            $role = Role::where('guard_name', 'web')->where('name', $roleName)->first();
            $role?->givePermissionTo($permission);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (!Schema::hasTable('permissions') || !Schema::hasTable('roles')) {
            return;
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permission = Permission::where('guard_name', 'web')
            ->where('name', AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS)
            ->first();

        if ($permission) {
            Role::where('guard_name', 'web')->get()->each(
                fn (Role $role) => $role->revokePermissionTo($permission)
            );
            $permission->delete();
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
