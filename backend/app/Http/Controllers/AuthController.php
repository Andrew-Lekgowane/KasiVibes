<?php

namespace App\Http\Controllers;

use App\Http\Requests\ForgotPasswordRequest;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Requests\RecoveryAccountRequest;
use App\Http\Requests\ResetPasswordRequest;
use App\Http\Requests\UpdateCustomerLocationsRequest;
use App\Http\Requests\UpdateProfileRequest;
use App\Services\AuthService;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(private readonly AuthService $authService) {}

    public function register(RegisterRequest $request): JsonResponse
    {
        $result = $this->authService->register($request->validated());

        return response()->json($result, 201);
    }

    public function login(LoginRequest $request): JsonResponse
    {
        try {
            $result = $this->authService->login(
                $request->validated('identifier'),
                $request->validated('password')
            );

            return response()->json($result);
        } catch (AuthenticationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => 'Invalid credentials.',
                'errors'  => $e->errors(),
            ], 422);
        }
    }

    public function forgotPassword(ForgotPasswordRequest $request): JsonResponse
    {
        try {
            return response()->json(
                $this->authService->requestPasswordReset($request->validated())
            );
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function recoveryAccount(RecoveryAccountRequest $request): JsonResponse
    {
        try {
            return response()->json(
                $this->authService->passwordRecoveryAccount($request->validated('identifier'))
            );
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function resetPassword(ResetPasswordRequest $request): JsonResponse
    {
        try {
            return response()->json(
                $this->authService->resetPassword($request->validated())
            );
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function logout(Request $request): JsonResponse
    {
        $this->authService->logout($request->user());

        return response()->json(['message' => 'Logged out successfully.']);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(
            $this->authService->formatUser($request->user())
        );
    }

    public function updateProfile(UpdateProfileRequest $request): JsonResponse
    {
        try {
            return response()->json(
                $this->authService->updateProfile($request->user(), $request->validated())
            );
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        }
    }

    public function updateLocations(UpdateCustomerLocationsRequest $request): JsonResponse
    {
        if (!Schema::hasColumns('users', ['default_latitude', 'default_longitude', 'saved_locations'])) {
            return response()->json([
                'message' => 'Customer location storage is not installed yet. Please run the latest database migrations, then try again.',
            ], 422);
        }

        $validated = $request->validated();

        $user = $request->user();

        if (array_key_exists('default_latitude', $validated)) {
            $user->default_latitude = $validated['default_latitude'];
        }

        if (array_key_exists('default_longitude', $validated)) {
            $user->default_longitude = $validated['default_longitude'];
        }

        if (array_key_exists('saved_locations', $validated)) {
            $user->saved_locations = array_values($validated['saved_locations']);
        }

        $user->save();

        return response()->json(
            $this->authService->formatUser($user->refresh())
        );
    }
}
