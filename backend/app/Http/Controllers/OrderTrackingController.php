<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\DriverTrackingService;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OrderTrackingController extends Controller
{
    public function __construct(
        private readonly DriverTrackingService $tracking,
    ) {}

    public function show(Request $request, Order $order): JsonResponse
    {
        try {
            return response()->json(
                $this->tracking->trackingForViewer($order, $request->user()),
            );
        } catch (AuthorizationException $e) {
            return response()->json(['message' => $e->getMessage()], 403);
        }
    }
}
