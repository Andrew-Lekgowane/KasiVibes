<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreAdminTypeRequest;
use App\Http\Requests\StoreAdminUserRequest;
use App\Http\Requests\UpdateAdminTypeRequest;
use App\Http\Requests\UpdateAdminUserTypeRequest;
use App\Models\User;
use App\Services\AuditLogService;
use App\Support\AdminPermissions;
use App\Support\PhoneNumber;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class AdminAccessController extends Controller
{
    public function __construct(private readonly AuditLogService $auditLog) {}

    public function snapshot(): JsonResponse
    {
        return response()->json([
            'permissions' => $this->permissions(),
            'admin_types' => $this->adminTypes(),
            'admins' => $this->admins(),
        ]);
    }

    public function storeAdmin(StoreAdminUserRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $role = $this->findAdminType((int) $validated['admin_type_id']);

        $admin = DB::transaction(function () use ($validated, $role): User {
            $admin = User::create([
                'name' => $validated['name'],
                'email' => strtolower(trim($validated['email'])),
                'phone' => $this->normaliseAdminPhone($validated['phone'] ?? null),
                'password' => Hash::make($validated['password']),
                'role' => User::ROLE_ADMIN,
            ]);

            $admin->syncRoles([$role->name]);

            return $admin->fresh(['roles.permissions']);
        });

        $this->auditLog->record(
            $request->user(),
            'admin.created',
            $this->auditLog->actorLabel($request->user()) . ' created ' . $this->auditLog->adminUserLabel($admin),
            $admin,
            $this->auditLog->adminUserLabel($admin),
            [
                'admin_id' => $admin->id,
                'admin_type' => $role->name,
            ],
        );

        return response()->json([
            'message' => 'Admin created.',
            'admin' => $this->formatAdmin($admin),
        ], 201);
    }

    public function updateAdminType(UpdateAdminUserTypeRequest $request, User $user): JsonResponse
    {
        if (!$user->isAdmin()) {
            throw ValidationException::withMessages([
                'admin' => ['Only admin accounts can have an admin type.'],
            ]);
        }

        $validated = $request->validated();
        $role = $this->findAdminType((int) $validated['admin_type_id']);
        $oldType = $user->admin_type;

        if ($user->hasRole(AdminPermissions::ROLE_SUPER_ADMIN) && $role->name !== AdminPermissions::ROLE_SUPER_ADMIN) {
            $this->assertAnotherSuperAdminExists($user);
        }

        $user->syncRoles([$role->name]);
        $updatedUser = $user->fresh(['roles.permissions']);

        $this->auditLog->record(
            $request->user(),
            'admin.type_changed',
            $this->auditLog->actorLabel($request->user()) . ' changed ' . $updatedUser->name . ' from ' . ($oldType ?? 'No Type') . ' to ' . $role->name,
            $updatedUser,
            $this->auditLog->adminUserLabel($updatedUser),
            [
                'admin_id' => $updatedUser->id,
                'old_admin_type' => $oldType,
                'new_admin_type' => $role->name,
            ],
        );

        return response()->json([
            'message' => 'Admin type updated.',
            'admin' => $this->formatAdmin($updatedUser),
        ]);
    }

    public function storeType(StoreAdminTypeRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $role = Role::create([
            'name' => trim($validated['name']),
            'guard_name' => 'web',
        ]);
        $role->syncPermissions($validated['permissions']);
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json([
            'message' => 'Admin type created.',
            'admin_type' => $this->formatAdminType($role->fresh('permissions')),
        ], 201);
    }

    public function updateType(UpdateAdminTypeRequest $request, Role $adminType): JsonResponse
    {
        $validated = $request->validated();

        if ($adminType->guard_name !== 'web') {
            abort(404);
        }

        if ($adminType->name === AdminPermissions::ROLE_SUPER_ADMIN) {
            if (isset($validated['name']) && $validated['name'] !== AdminPermissions::ROLE_SUPER_ADMIN) {
                throw ValidationException::withMessages([
                    'name' => ['The Super Admin type cannot be renamed.'],
                ]);
            }

            $adminType->syncPermissions(AdminPermissions::names());
            app(PermissionRegistrar::class)->forgetCachedPermissions();

            return response()->json([
                'message' => 'Super Admin always keeps all permissions.',
                'admin_type' => $this->formatAdminType($adminType->fresh('permissions')),
            ]);
        }

        if (array_key_exists('name', $validated)) {
            $adminType->update(['name' => trim($validated['name'])]);
        }

        if (array_key_exists('permissions', $validated)) {
            $adminType->syncPermissions($validated['permissions']);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json([
            'message' => 'Admin type updated.',
            'admin_type' => $this->formatAdminType($adminType->fresh('permissions')),
        ]);
    }

    public function destroyType(Role $adminType): JsonResponse
    {
        if ($adminType->guard_name !== 'web') {
            abort(404);
        }

        if ($adminType->name === AdminPermissions::ROLE_SUPER_ADMIN) {
            throw ValidationException::withMessages([
                'admin_type' => ['The Super Admin type cannot be deleted.'],
            ]);
        }

        if ($adminType->users()->exists()) {
            throw ValidationException::withMessages([
                'admin_type' => ['Move admins to another type before deleting this admin type.'],
            ]);
        }

        $adminType->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        return response()->json(['message' => 'Admin type deleted.']);
    }

    /**
     * @return array<int, array{name: string, label: string, group: string}>
     */
    private function permissions(): array
    {
        return collect(AdminPermissions::catalogue())
            ->map(fn (array $meta, string $name): array => [
                'name' => $name,
                'label' => $meta['label'],
                'group' => $meta['group'],
            ])
            ->values()
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function adminTypes(): array
    {
        return Role::with('permissions')
            ->where('guard_name', 'web')
            ->orderByRaw('CASE WHEN name = ? THEN 0 ELSE 1 END', [AdminPermissions::ROLE_SUPER_ADMIN])
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role): array => $this->formatAdminType($role))
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function admins(): array
    {
        return User::with('roles.permissions')
            ->where('role', User::ROLE_ADMIN)
            ->orderBy('name')
            ->get()
            ->map(fn (User $user): array => $this->formatAdmin($user))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function formatAdminType(Role $role): array
    {
        $permissionNames = $role->permissions
            ->pluck('name')
            ->sort()
            ->values()
            ->all();

        return [
            'id' => $role->id,
            'name' => $role->name,
            'permissions' => $permissionNames,
            'permissions_count' => count($permissionNames),
            'is_super' => $role->name === AdminPermissions::ROLE_SUPER_ADMIN,
            'is_locked' => $role->name === AdminPermissions::ROLE_SUPER_ADMIN,
            'admins_count' => User::where('role', User::ROLE_ADMIN)
                ->whereHas('roles', fn ($query) => $query->where('roles.id', $role->id))
                ->count(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function formatAdmin(User $user): array
    {
        $role = $user->roles->first();

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'admin_type' => $role?->name,
            'admin_type_id' => $role?->id,
            'permissions' => $user->getAllPermissions()->pluck('name')->sort()->values()->all(),
            'created_at' => $user->created_at,
        ];
    }

    private function findAdminType(int $id): Role
    {
        return Role::query()
            ->where('guard_name', 'web')
            ->whereKey($id)
            ->firstOrFail();
    }

    private function normaliseAdminPhone(?string $phone): ?string
    {
        if ($phone === null || trim($phone) === '') {
            return null;
        }

        return PhoneNumber::normalize($phone);
    }

    private function assertAnotherSuperAdminExists(User $target): void
    {
        $remaining = User::where('role', User::ROLE_ADMIN)
            ->where('id', '!=', $target->id)
            ->whereHas('roles', fn ($query) => $query->where('name', AdminPermissions::ROLE_SUPER_ADMIN))
            ->count();

        if ($remaining === 0) {
            throw ValidationException::withMessages([
                'admin_type' => ['You cannot remove the last Super Admin.'],
            ]);
        }
    }
}
