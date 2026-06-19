<?php

namespace App\Services;

use App\Models\DriverProfile;
use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class AuthService
{
    /**
     * Register a new user. Creates a driver profile when role is 'driver'.
     *
     * @param  array{
     *   name: string,
     *   email?: string|null,
     *   password: string,
     *   phone: string,
     *   role: string,
     *   default_location_name?: string|null,
     *   vehicle_plate?: string,
     *   vehicle_capacity_liters?: int
     * } $data
     * @return array{ user: array<string, mixed>, token: string }
     */
    public function register(array $data): array
    {
        $phone = PhoneNumber::normalize($data['phone']);

        if ($this->phoneExists($phone)) {
            throw ValidationException::withMessages([
                'phone' => ['An account already exists for this cell number.'],
            ]);
        }

        $email = $data['email'] ?? null;
        if ($email === null || trim($email) === '') {
            $email = $this->generatedEmailForPhone($data['role'], $phone);
        }

        $user = User::create([
            'name'     => $data['name'],
            'email'    => strtolower($email),
            'password' => Hash::make($data['password']),
            'phone'    => $phone,
            'default_location_name' => $data['role'] === User::ROLE_CUSTOMER
                ? ($data['default_location_name'] ?? null)
                : null,
            'role'     => $data['role'],
        ]);

        if ($user->isDriver()) {
            DriverProfile::create([
                'user_id'                 => $user->id,
                'vehicle_plate'           => $data['vehicle_plate'],
                'vehicle_capacity_liters' => $data['vehicle_capacity_liters'],
                'is_approved'             => false,
            ]);
        }

        $token = $user->createToken('auth_token')->plainTextToken;

        return [
            'user'  => $this->formatUser($user),
            'token' => $token,
        ];
    }

    /**
     * Authenticate a user and return a fresh token.
     * Throws ValidationException if credentials are invalid.
     *
     * @return array{ user: array<string, mixed>, token: string }
     * @throws ValidationException
     */
    public function login(string $identifier, string $password): array
    {
        $isAdminEmail = str_contains($identifier, '@');
        $field = 'identifier';

        if ($isAdminEmail) {
            $user = User::query()
                ->where('role', User::ROLE_ADMIN)
                ->where('email', strtolower(trim($identifier)))
                ->first();
        } else {
            $normalizedPhone = PhoneNumber::normalize($identifier);
            $user = User::query()
                ->whereIn('role', [User::ROLE_CUSTOMER, User::ROLE_DRIVER])
                ->where('phone', $normalizedPhone)
                ->first();

            if (!$user) {
                $user = User::query()
                    ->whereIn('role', [User::ROLE_CUSTOMER, User::ROLE_DRIVER])
                    ->whereNotNull('phone')
                    ->get()
                    ->first(fn (User $candidate): bool => PhoneNumber::normalize($candidate->phone) === $normalizedPhone);
            }
        }

        if (!$user || !Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                $field => ['The provided credentials are incorrect.'],
            ]);
        }

        // Revoke all previous tokens and issue a fresh one
        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return [
            'user'  => $this->formatUser($user),
            'token' => $token,
        ];
    }

    /**
     * Revoke the current access token (logout).
     */
    public function logout(User $user): void
    {
        $user->currentAccessToken()->delete();
    }

    /**
     * Update the authenticated user's own profile.
     *
     * @param  array<string, mixed> $data
     * @return array<string, mixed>
     * @throws ValidationException
     */
    public function updateProfile(User $user, array $data): array
    {
        $updates = [
            'name' => $data['name'],
        ];

        if ($user->isAdmin()) {
            $updates['email'] = strtolower(trim((string) $data['email']));
            $updates['phone'] = $data['phone'] ?? null;
        } else {
            $phone = PhoneNumber::normalize($data['phone']);

            if ($this->phoneExists($phone, $user->id)) {
                throw ValidationException::withMessages([
                    'phone' => ['An account already exists for this cell number.'],
                ]);
            }

            $updates['phone'] = $phone;
            $updates['email'] = PhoneNumber::syntheticEmail($user->role, $phone);
        }

        if ($user->isCustomer()) {
            $updates['default_location_name'] = $data['default_location_name'];
        }

        $user->update($updates);

        if ($user->isDriver()) {
            $user->driverProfile()->updateOrCreate(
                ['user_id' => $user->id],
                [
                    'vehicle_plate' => $data['vehicle_plate'],
                    'vehicle_capacity_liters' => $data['vehicle_capacity_liters'],
                ]
            );
        }

        return $this->formatUser($user->refresh());
    }

    /**
     * Return a consistent user representation for API responses.
     *
     * @return array<string, mixed>
     */
    public function formatUser(User $user): array
    {
        $user->loadMissing(['driverProfile', 'roles.permissions']);

        $data = [
            'id'                  => $user->id,
            'name'                => $user->name,
            'email'               => $user->email,
            'phone'               => $user->phone,
            'default_location_name' => $user->default_location_name,
            'role'                => $user->role,
            'default_latitude'    => $user->default_latitude,
            'default_longitude'   => $user->default_longitude,
            'saved_locations'     => $user->saved_locations ?? [],
        ];

        if ($user->isDriver()) {
            $data['driver_profile'] = $user->driverProfile;
        }

        if ($user->isAdmin()) {
            $data['admin_type'] = $user->admin_type;
            $data['permissions'] = $this->adminPermissionNames($user);
        }

        return $data;
    }

    /**
     * @return string[]
     */
    private function adminPermissionNames(User $user): array
    {
        if (!Schema::hasTable('permissions') || !Schema::hasTable('roles')) {
            return [];
        }

        return $user->getAllPermissions()
            ->pluck('name')
            ->values()
            ->all();
    }

    private function generatedEmailForPhone(string $role, string $phone): string
    {
        return PhoneNumber::syntheticEmail($role, $phone);
    }

    private function phoneExists(string $phone, ?int $ignoreUserId = null): bool
    {
        $query = User::where('phone', $phone);

        if ($ignoreUserId !== null) {
            $query->where('id', '!=', $ignoreUserId);
        }

        if ($query->exists()) {
            return true;
        }

        $fallbackQuery = User::query()
            ->whereNotNull('phone')
            ->when($ignoreUserId !== null, fn ($q) => $q->where('id', '!=', $ignoreUserId));

        return $fallbackQuery
            ->get(['id', 'phone'])
            ->contains(fn (User $user): bool => PhoneNumber::normalize($user->phone) === $phone);
    }
}
