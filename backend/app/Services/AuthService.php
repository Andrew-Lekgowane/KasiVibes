<?php

namespace App\Services;

use App\Models\DriverProfile;
use App\Models\User;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthService
{
    /**
     * Register a new user. Creates a driver profile when role is 'driver'.
     *
     * @param  array{
     *   name: string,
     *   email: string,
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
        $user = User::create([
            'name'     => $data['name'],
            'email'    => $data['email'],
            'password' => Hash::make($data['password']),
            'phone'    => $data['phone'],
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
     * Throws AuthenticationException if driver is not yet approved.
     *
     * @return array{ user: array<string, mixed>, token: string }
     * @throws ValidationException
     * @throws AuthenticationException
     */
    public function login(string $email, string $password): array
    {
        if (!Auth::attempt(['email' => $email, 'password' => $password])) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        /** @var User $user */
        $user = Auth::user();

        if ($user->isDriver()) {
            $profile = $user->driverProfile;
            if (!$profile || !$profile->is_approved) {
                Auth::logout();
                throw new AuthenticationException(
                    'Your driver account is pending admin approval.'
                );
            }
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
     * Return a consistent user representation for API responses.
     *
     * @return array<string, mixed>
     */
    public function formatUser(User $user): array
    {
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

        return $data;
    }
}
