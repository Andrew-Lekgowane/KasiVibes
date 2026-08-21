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
        if (! Schema::hasTable('permissions') || ! Schema::hasTable('roles')) {
            return;
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $permissions = collect([
            AdminPermissions::MANAGE_MARKETPLACE,
            AdminPermissions::MODERATE_REVIEWS,
        ])->map(fn (string $name) => Permission::findOrCreate($name, 'web'));

        foreach ([AdminPermissions::ROLE_SUPER_ADMIN, 'Operations Admin'] as $roleName) {
            $role = Role::where('guard_name', 'web')->where('name', $roleName)->first();
            if ($role) {
                $role->givePermissionTo($permissions);
            }
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        if (! Schema::hasTable('permissions') || ! Schema::hasTable('roles')) {
            return;
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Permission::where('guard_name', 'web')
            ->whereIn('name', [
                AdminPermissions::MANAGE_MARKETPLACE,
                AdminPermissions::MODERATE_REVIEWS,
            ])
            ->get()
            ->each(function (Permission $permission): void {
                Role::where('guard_name', 'web')->get()->each(
                    fn (Role $role) => $role->revokePermissionTo($permission),
                );
                $permission->delete();
            });

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
};
