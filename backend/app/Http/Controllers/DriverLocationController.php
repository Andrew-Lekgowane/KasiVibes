<?php

namespace App\Http\Controllers;

use App\Http\Requests\UpdateDriverLocationRequest;
use App\Services\DriverTrackingService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class DriverLocationController extends Controller
{
    public function __construct(
        private readonly DriverTrackingService $tracking,
    ) {}

    public function store(UpdateDriverLocationRequest $request): JsonResponse
    {
        try {
            $payload = $this->tracking->updateDriverLocation(
                $request->user(),
                (int) $request->validated('order_id'),
                (float) $request->validated('latitude'),
                (float) $request->validated('longitude'),
            );

            return response()->json($payload);
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        }
    }
}
