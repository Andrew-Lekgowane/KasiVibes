<?php

namespace App\Services;

use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class AuthService
{
    private const PASSWORD_RESET_EXPIRY_MINUTES = 60;

    public function __construct(private readonly MarketplaceCatalogService $catalog) {}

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

        return DB::transaction(function () use ($data, $phone, $email): array {
            $user = User::create([
                'name' => $data['name'],
                'email' => strtolower($email),
                'password' => Hash::make($data['password']),
                'phone' => $phone,
                'default_location_name' => $data['role'] === User::ROLE_CUSTOMER
                    ? ($data['default_location_name'] ?? null)
                    : null,
                'role' => $data['role'],
            ]);

            $this->ensureCustomerNumber($user);

            if ($user->isDriver()) {
                $driverProfile = [
                    'user_id' => $user->id,
                    'vehicle_plate' => $data['vehicle_plate'],
                    'vehicle_capacity_liters' => $data['vehicle_capacity_liters'],
                    'is_approved' => false,
                ];

                if (Schema::hasColumn('driver_profiles', 'driver_number')) {
                    $driverProfile['driver_number'] = $this->driverNumberFor($user);
                }

                DriverProfile::create($driverProfile);
            }

            if ($user->isSupplier()) {
                $this->catalog->createSupplier([
                    'user_id' => $user->id,
                    'business_name' => $data['business_name'],
                    'description' => $data['business_description'] ?? null,
                    'email' => $data['email'] ?? null,
                    'phone' => $phone,
                    'address' => $data['business_address'],
                    'status' => 'pending',
                    'store' => [
                        'name' => $data['store_name'] ?? $data['business_name'].' Store',
                        'address' => $data['business_address'],
                    ],
                ]);
            }

            $token = $user->createToken('auth_token')->plainTextToken;

            return [
                'user' => $this->formatUser($user),
                'token' => $token,
            ];
        });
    }

    /**
     * Authenticate a user and return a fresh token.
     * Throws ValidationException if credentials are invalid.
     *
     * @return array{ user: array<string, mixed>, token: string }
     *
     * @throws ValidationException
     */
    public function login(string $identifier, string $password): array
    {
        $isAdminEmail = str_contains($identifier, '@');
        $field = 'identifier';

        if ($isAdminEmail) {
            $user = User::query()
                ->whereIn('role', [User::ROLE_ADMIN, User::ROLE_SUPPLIER])
                ->where('email', strtolower(trim($identifier)))
                ->first();
        } else {
            $normalizedPhone = PhoneNumber::normalize($identifier);
            $user = User::query()
                ->whereIn('role', [User::ROLE_CUSTOMER, User::ROLE_DRIVER, User::ROLE_SUPPLIER])
                ->where('phone', $normalizedPhone)
                ->first();

            if (! $user) {
                $user = User::query()
                    ->whereIn('role', [User::ROLE_CUSTOMER, User::ROLE_DRIVER, User::ROLE_SUPPLIER])
                    ->whereNotNull('phone')
                    ->get()
                    ->first(fn (User $candidate): bool => PhoneNumber::normalize($candidate->phone) === $normalizedPhone);
            }
        }

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                $field => ['The provided credentials are incorrect.'],
            ]);
        }

        // Revoke all previous tokens and issue a fresh one
        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return [
            'user' => $this->formatUser($user),
            'token' => $token,
        ];
    }

    /**
     * Identify the public password-recovery path from a generated account
     * number. This intentionally ignores administrator accounts.
     *
     * @return array{account_type: 'customer'|'driver', message: string}
     *
     * @throws ValidationException
     */
    public function passwordRecoveryAccount(string $identifier): array
    {
        $user = $this->findPublicRecoveryUser($identifier);

        if (! $user) {
            throw ValidationException::withMessages([
                'identifier' => ['No customer or driver account was found for that number.'],
            ]);
        }

        return [
            'account_type' => $user->isDriver() ? 'driver' : 'customer',
            'message' => $user->isDriver()
                ? 'Driver account found. Verify the latest order details to continue.'
                : 'Customer account found. Continue to reset the password.',
        ];
    }

    /**
     * Create a password reset token for an account matched by the same
     * identifier style the login form uses: customer/driver phone or admin
     * email. The response stays generic to avoid leaking account existence.
     *
     * @param array{
     *   identifier: string,
     *   last_order_amount?: float|int|string|null,
     *   last_order_date?: string|null,
     *   last_order_liters?: int|string|null
     * } $data
     * @return array{message: string, reset_url?: string}
     *
     * @throws ValidationException
     */
    public function requestPasswordReset(array $data): array
    {
        $response = [
            'message' => 'If an account matches those details, a password reset link has been sent or prepared.',
        ];

        $identifier = $data['identifier'];
        $user = $this->findUserForPasswordReset($identifier);
        if (! $user) {
            return $response;
        }

        $this->verifyPasswordResetOrderAnswers($user, $data);

        $token = Str::random(64);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($token),
                'created_at' => now(),
            ]
        );

        $resetUrl = $this->passwordResetUrl($identifier, $token);
        $this->sendPasswordResetEmail($user, $resetUrl);

        Log::info('Password reset link generated.', [
            'user_id' => $user->id,
            'identifier' => $this->maskedIdentifier($identifier),
            'has_deliverable_email' => ! $this->isSyntheticEmail($user->email),
        ]);

        if (! app()->environment('production') || ! $user->isAdmin()) {
            $response['reset_url'] = $resetUrl;
        }

        return $response;
    }

    /**
     * Reset a user's password using a valid token and revoke existing API
     * tokens so old sessions cannot continue after recovery.
     *
     * @param  array{identifier: string, token: string, password: string}  $data
     * @return array{message: string}
     *
     * @throws ValidationException
     */
    public function resetPassword(array $data): array
    {
        $user = $this->findUserForPasswordReset($data['identifier']);
        if (! $user) {
            throw $this->invalidPasswordReset();
        }

        $record = DB::table('password_reset_tokens')->where('email', $user->email)->first();

        if (
            ! $record
            || ! Hash::check((string) $data['token'], (string) $record->token)
            || $this->passwordResetExpired($record->created_at)
        ) {
            throw $this->invalidPasswordReset();
        }

        $user->forceFill([
            'password' => Hash::make($data['password']),
        ])->save();

        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();

        return [
            'message' => 'Password reset successfully. You can sign in with your new password.',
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
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     *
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
            $driverProfile = [
                'vehicle_plate' => $data['vehicle_plate'],
                'vehicle_capacity_liters' => $data['vehicle_capacity_liters'],
            ];

            if (! $user->driverProfile && Schema::hasColumn('driver_profiles', 'driver_number')) {
                $driverProfile['driver_number'] = $this->driverNumberFor($user);
            }

            $user->driverProfile()->updateOrCreate(['user_id' => $user->id], $driverProfile);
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

        if (Schema::hasTable('suppliers')) {
            $user->loadMissing('supplier.store');
        }

        $data = [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'customer_number' => $user->customer_number,
            'default_location_name' => $user->default_location_name,
            'role' => $user->role,
            'default_latitude' => $user->default_latitude,
            'default_longitude' => $user->default_longitude,
            'saved_locations' => $user->saved_locations ?? [],
        ];

        if ($user->isDriver()) {
            $data['driver_profile'] = $user->driverProfile;
        }

        if ($user->isSupplier()) {
            $data['supplier'] = $user->supplier;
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
        if (! Schema::hasTable('permissions') || ! Schema::hasTable('roles')) {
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

    private function findUserForPasswordReset(string $identifier): ?User
    {
        if (str_contains($identifier, '@')) {
            return User::query()
                ->whereIn('role', [User::ROLE_ADMIN, User::ROLE_SUPPLIER])
                ->where('email', strtolower(trim($identifier)))
                ->first();
        }

        return $this->findPublicRecoveryUser($identifier);
    }

    private function findPublicRecoveryUser(string $identifier): ?User
    {
        $accountNumber = strtoupper(trim($identifier));

        $customer = Schema::hasColumn('users', 'customer_number')
            ? User::query()
                ->where('role', User::ROLE_CUSTOMER)
                ->where('customer_number', $accountNumber)
                ->first()
            : null;

        if ($customer) {
            return $customer;
        }

        if (! Schema::hasColumn('driver_profiles', 'driver_number')) {
            return null;
        }

        return User::query()
            ->where('role', User::ROLE_DRIVER)
            ->whereHas('driverProfile', fn ($query) => $query->where('driver_number', $accountNumber))
            ->first();
    }

    /**
     * @param array{
     *   last_order_amount?: float|int|string|null,
     *   last_order_date?: string|null,
     *   last_order_liters?: int|string|null
     * } $data
     *
     * @throws ValidationException
     */
    private function verifyPasswordResetOrderAnswers(User $user, array $data): void
    {
        if ($user->isAdmin() || $user->isSupplier()) {
            return;
        }

        if ($user->isCustomer()) {
            return;
        }

        $requiredFields = [
            'last_order_amount' => 'Last order amount is required.',
            'last_order_date' => 'Last order date is required.',
            'last_order_liters' => 'Amount of litres is required.',
        ];

        $errors = [];
        foreach ($requiredFields as $field => $message) {
            if (! array_key_exists($field, $data) || $data[$field] === null || $data[$field] === '') {
                $errors[$field] = [$message];
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages($errors);
        }

        $order = $this->lastOrderForPasswordReset($user);
        if (! $order) {
            throw ValidationException::withMessages([
                'identifier' => ['No previous order was found for this account. Please contact support to recover the password.'],
            ]);
        }

        $amountMatches = abs(round((float) $order->price, 2) - round((float) $data['last_order_amount'], 2)) <= 0.01;
        $dateMatches = Carbon::parse((string) $data['last_order_date'])->toDateString() === $order->created_at?->toDateString();
        $litresMatches = (int) $data['last_order_liters'] === (int) $order->quantity_liters;

        if (! $amountMatches || ! $dateMatches || ! $litresMatches) {
            throw ValidationException::withMessages([
                'identifier' => ['We could not verify those last order details. Check the amount, date, and litres, then try again.'],
            ]);
        }
    }

    private function lastOrderForPasswordReset(User $user): ?Order
    {
        if ($user->isCustomer()) {
            return Order::query()
                ->where('customer_id', $user->id)
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->first();
        }

        if ($user->isDriver()) {
            return Order::query()
                ->where('driver_id', $user->id)
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->first();
        }

        return null;
    }

    private function passwordResetUrl(string $identifier, string $token): string
    {
        $frontendUrl = rtrim((string) config('app.frontend_url', config('payfast.frontend_url', 'http://localhost:3000')), '/');

        return $frontendUrl.'/reset-password?'.http_build_query([
            'identifier' => $identifier,
            'token' => $token,
        ]);
    }

    private function sendPasswordResetEmail(User $user, string $resetUrl): void
    {
        if ($this->isSyntheticEmail($user->email)) {
            return;
        }

        try {
            Mail::raw(
                "Hello {$user->name},\n\nUse this link to reset your KasiVibes password:\n{$resetUrl}\n\nThis link expires in "
                .self::PASSWORD_RESET_EXPIRY_MINUTES
                ." minutes.\n\nIf you did not request this, you can ignore this message.",
                function ($message) use ($user): void {
                    $message
                        ->to($user->email, $user->name)
                        ->subject('Reset your KasiVibes password');
                }
            );
        } catch (Throwable $e) {
            Log::warning('Password reset email could not be sent.', [
                'user_id' => $user->id,
                'email' => $user->email,
                'error' => $e->getMessage(),
            ]);
        }
    }

    private function isSyntheticEmail(string $email): bool
    {
        return str_ends_with(strtolower($email), '@phone.waterdrops.local');
    }

    private function passwordResetExpired(mixed $createdAt): bool
    {
        if (! $createdAt) {
            return true;
        }

        return Carbon::parse($createdAt)
            ->addMinutes(self::PASSWORD_RESET_EXPIRY_MINUTES)
            ->isPast();
    }

    private function invalidPasswordReset(): ValidationException
    {
        return ValidationException::withMessages([
            'token' => ['The reset link is invalid or has expired.'],
        ]);
    }

    private function maskedIdentifier(string $identifier): string
    {
        if (str_contains($identifier, '@')) {
            [$name, $domain] = array_pad(explode('@', $identifier, 2), 2, '');

            return substr($name, 0, 2).'***@'.$domain;
        }

        return substr($identifier, 0, 4).'***'.substr($identifier, -2);
    }

    private function ensureCustomerNumber(User $user): void
    {
        if (! $user->isCustomer() || ! Schema::hasColumn('users', 'customer_number') || $user->customer_number) {
            return;
        }

        $user->forceFill([
            'customer_number' => $this->customerNumberFor($user),
        ])->save();
    }

    private function customerNumberFor(User $user): string
    {
        return sprintf('KV-C-%06d', $user->id);
    }

    private function driverNumberFor(User $user): string
    {
        return sprintf('KV-D-%06d', $user->id);
    }
}
