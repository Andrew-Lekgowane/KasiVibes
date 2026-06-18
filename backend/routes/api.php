<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\DriverController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\SupportController;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// Public routes
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login',    [AuthController::class, 'login']);
Route::post('/payments/payfast/notify', [PaymentController::class, 'payfastNotify']);
Route::post('/orders/payfast/notify', [OrderController::class, 'payfastNotify']);

Route::get('/ping', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'system alive'
    ]);
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me',      [AuthController::class, 'me']);
    Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::patch('/auth/locations', [AuthController::class, 'updateLocations']);

    // ─── Feedback (any authenticated role) ──────────────────────────────────
    Route::post('/feedback', [FeedbackController::class, 'store']);

    // ─── Support tickets (any authenticated role) ────────────────────────────
    Route::post('/support',      [SupportController::class, 'store']);
    Route::get('/support/my',    [SupportController::class, 'myTickets']);

    // ─── Global pricing (any authenticated role) ────────────────────────────
    // Customer sees what they'll pay; driver sees the same prices for context.
    Route::get('/pricing', [OrderController::class, 'pricing']);

    // ─── Customer ───────────────────────────────────────────────────────────
    Route::middleware('role:customer')->group(function () {
        Route::post('/orders',          [OrderController::class, 'store']);
        Route::get('/orders/my',        [OrderController::class, 'myOrders']);
        Route::get('/orders/{order}',   [OrderController::class, 'show']);
        Route::post('/orders/{order}/payfast/initiate', [OrderController::class, 'initiatePayfast']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
        Route::post('/orders/{order}/confirm-delivery', [OrderController::class, 'confirmDelivery']);
    });

    // ─── Driver ─────────────────────────────────────────────────────────────
    Route::middleware('role:driver')->group(function () {
        Route::middleware('approved_driver')->group(function () {
            Route::get('/driver/orders/available',          [DriverController::class, 'availableOrders']);
            Route::get('/driver/orders/my',                 [DriverController::class, 'myOrders']);
            Route::post('/driver/orders/{order}/accept',    [DriverController::class, 'acceptOrder']);
            Route::post('/driver/orders/{order}/release',   [DriverController::class, 'releaseOrder']);
            Route::post('/driver/orders/{order}/confirm-delivery', [DriverController::class, 'confirmDelivery']);
            Route::patch('/driver/orders/{order}/status',   [DriverController::class, 'updateStatus']);

            // Earnings (pricing is global now — read via GET /pricing)
            Route::get('/driver/earnings',                  [DriverController::class, 'getEarnings']);

            // Payments — driver signals payment to admin
            Route::post('/driver/payments',                 [PaymentController::class, 'store']);
            Route::get('/driver/payments/payfast/status',   [PaymentController::class, 'payfastStatus']);
            Route::post('/driver/payments/payfast/initiate',[PaymentController::class, 'initiatePayfast']);
            Route::get('/driver/payments',                  [PaymentController::class, 'myPayments']);
            Route::get('/driver/payments/stats',            [PaymentController::class, 'myStats']);
        });
    });

    // ─── Admin ──────────────────────────────────────────────────────────────
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/stats',                        [AdminController::class, 'stats']);

        // Users
        Route::get('/users',                        [AdminController::class, 'users']);
        Route::post('/users',                       [AdminController::class, 'createUser']);
        Route::get('/users/{user}',                 [AdminController::class, 'showUser']);
        Route::patch('/users/{user}',               [AdminController::class, 'updateUser']);
        Route::delete('/users/{user}',              [AdminController::class, 'deleteUser']);

        // Orders
        Route::get('/orders',                       [AdminController::class, 'orders']);
        Route::get('/orders/{order}',               [AdminController::class, 'showOrder']);
        Route::patch('/orders/{order}/status',      [AdminController::class, 'updateOrderStatus']);
        Route::post('/orders/{order}/assign',       [AdminController::class, 'assignDriver']);

        // Drivers
        Route::get('/drivers/pending',              [AdminController::class, 'pendingDrivers']);
        Route::get('/drivers/approved',             [AdminController::class, 'approvedDrivers']);
        Route::patch('/drivers/{user}/approve',     [AdminController::class, 'approveDriver']);
        Route::patch('/drivers/{user}/reject',      [AdminController::class, 'rejectDriver']);

        // Driver commission totals (per-driver custom fees removed — pricing is global)
        Route::get('/drivers/fees',                 [AdminController::class, 'driverFees']);

        // Platform settings (global delivery prices + commission percent)
        Route::get('/settings',                     [AdminController::class, 'getSettings']);
        Route::patch('/settings',                   [AdminController::class, 'updateSettings']);

        // Feedback inbox
        Route::get('/feedback',                     [FeedbackController::class, 'index']);
        Route::get('/feedback/unread-count',        [FeedbackController::class, 'unreadCount']);
        Route::patch('/feedback/{feedback}/read',   [FeedbackController::class, 'markRead']);
        Route::delete('/feedback/{feedback}',       [FeedbackController::class, 'destroy']);

        // Support tickets inbox
        Route::get('/support',                          [SupportController::class, 'index']);

        // Driver payment submissions
        Route::get('/payments',                         [PaymentController::class, 'index']);
        Route::get('/payments/pending-count',           [PaymentController::class, 'pendingCount']);
        Route::patch('/payments/{payment}/confirm',     [PaymentController::class, 'confirm']);
        Route::patch('/payments/{payment}/reject',      [PaymentController::class, 'reject']);
        Route::delete('/payments/{payment}',            [PaymentController::class, 'destroy']);

        Route::get('/support/open-count',               [SupportController::class, 'openCount']);
        Route::post('/support/{ticket}/reply',          [SupportController::class, 'reply']);
        Route::patch('/support/{ticket}/status',        [SupportController::class, 'updateStatus']);
        Route::delete('/support/{ticket}',              [SupportController::class, 'destroy']);
    });
});
