<?php

use App\Http\Controllers\AdminAccessController;
use App\Http\Controllers\AdminAuditLogController;
use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DriverController;
use App\Http\Controllers\DriverLocationController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\Marketplace\CategoryController as MarketplaceCategoryController;
use App\Http\Controllers\Marketplace\MarketplaceCatalogController;
use App\Http\Controllers\Marketplace\MarketplaceOrderController;
use App\Http\Controllers\Marketplace\ProductController as MarketplaceProductController;
use App\Http\Controllers\Marketplace\ReviewController as MarketplaceReviewController;
use App\Http\Controllers\Marketplace\StoreController as MarketplaceStoreController;
use App\Http\Controllers\Marketplace\SupplierController as MarketplaceSupplierController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\OrderTrackingController;
use App\Http\Controllers\PaymentController;
use App\Http\Controllers\PurifiedWaterProductController;
use App\Http\Controllers\PurifiedWaterSupplierController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\SupportController;
use App\Support\AdminPermissions;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
*/

// Public routes
Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);
Route::post('/auth/recovery-account', [AuthController::class, 'recoveryAccount']);
Route::post('/auth/forgot-password', [AuthController::class, 'forgotPassword']);
Route::post('/auth/reset-password', [AuthController::class, 'resetPassword']);
Route::post('/payments/payfast/notify', [PaymentController::class, 'payfastNotify']);
Route::post('/orders/payfast/notify', [OrderController::class, 'payfastNotify']);
Route::get('/pricing', [OrderController::class, 'pricing'])
    ->middleware(['frontend_origin', 'throttle:public-pricing']);
Route::get('/purified-water-suppliers', [PurifiedWaterSupplierController::class, 'active'])
    ->middleware(['frontend_origin', 'throttle:public-pricing']);
Route::get('/purified-water-products', [PurifiedWaterProductController::class, 'active'])
    ->middleware(['frontend_origin', 'throttle:public-pricing']);

Route::prefix('marketplace')->group(function () {
    Route::get('/categories', [MarketplaceCatalogController::class, 'categories']);
    Route::get('/suppliers', [MarketplaceCatalogController::class, 'suppliers']);
    Route::get('/stores', [MarketplaceCatalogController::class, 'stores']);
    Route::get('/stores/{store:slug}', [MarketplaceCatalogController::class, 'showStore']);
    Route::get('/products', [MarketplaceCatalogController::class, 'products']);
    Route::get('/products/{product:slug}', [MarketplaceCatalogController::class, 'showProduct']);
    Route::get('/reviews/{target}/{targetId}', [MarketplaceReviewController::class, 'index'])
        ->whereIn('target', ['supplier', 'store', 'product', 'driver'])
        ->whereNumber('targetId');
});

Route::get('/ping', function () {
    return response()->json([
        'status' => 'ok',
        'message' => 'system alive',
    ]);
});

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);
    Route::patch('/auth/locations', [AuthController::class, 'updateLocations']);

    // ─── Feedback (any authenticated role) ──────────────────────────────────
    Route::post('/feedback', [FeedbackController::class, 'store']);

    // ─── Support tickets (any authenticated role) ────────────────────────────
    Route::post('/support', [SupportController::class, 'store']);
    Route::get('/support/my', [SupportController::class, 'myTickets']);

    // Notifications and device push subscriptions
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::patch('/notifications/read-all', [NotificationController::class, 'markAllRead']);
    Route::patch('/notifications/{notificationId}/read', [NotificationController::class, 'markRead']);

    Route::get('/push/public-key', [PushSubscriptionController::class, 'publicKey']);
    Route::get('/push/diagnostics', [PushSubscriptionController::class, 'diagnostics']);
    Route::post('/push/subscriptions', [PushSubscriptionController::class, 'store']);
    Route::delete('/push/subscriptions', [PushSubscriptionController::class, 'destroy']);

    Route::get('/orders/{order}/tracking', [OrderTrackingController::class, 'show']);

    // ─── Customer ───────────────────────────────────────────────────────────
    Route::middleware('role:customer')->group(function () {
        Route::post('/orders', [OrderController::class, 'store']);
        Route::get('/orders/my', [OrderController::class, 'myOrders']);
        Route::get('/orders/{order}', [OrderController::class, 'show']);
        Route::post('/orders/{order}/payfast/initiate', [OrderController::class, 'initiatePayfast']);
        Route::post('/orders/{order}/cancel', [OrderController::class, 'cancel']);
        Route::post('/orders/{order}/confirm-delivery', [OrderController::class, 'confirmDelivery']);
        Route::post('/marketplace/orders', [MarketplaceOrderController::class, 'store']);
        Route::get('/marketplace/orders/my', [MarketplaceOrderController::class, 'customerIndex']);
        Route::post('/marketplace/reviews', [MarketplaceReviewController::class, 'store']);
    });

    Route::middleware('role:supplier')->prefix('supplier')->group(function () {
        Route::get('/profile', [MarketplaceSupplierController::class, 'mine']);
        Route::patch('/profile', [MarketplaceSupplierController::class, 'updateMine']);
        Route::patch('/store', [MarketplaceStoreController::class, 'updateMine']);
        Route::get('/products', [MarketplaceProductController::class, 'index']);
        Route::post('/products', [MarketplaceProductController::class, 'store']);
        Route::patch('/products/{product}', [MarketplaceProductController::class, 'update']);
        Route::delete('/products/{product}', [MarketplaceProductController::class, 'destroy']);
        Route::get('/orders', [MarketplaceOrderController::class, 'supplierIndex']);
        Route::patch('/orders/{order}/status', [MarketplaceOrderController::class, 'updateSupplierStatus']);
    });

    // ─── Driver ─────────────────────────────────────────────────────────────
    Route::middleware('role:driver')->group(function () {
        Route::middleware('approved_driver')->group(function () {
            Route::get('/driver/orders/available', [DriverController::class, 'availableOrders']);
            Route::get('/driver/orders/my', [DriverController::class, 'myOrders']);
            Route::post('/driver/orders/{order}/accept', [DriverController::class, 'acceptOrder']);
            Route::post('/driver/orders/{order}/release', [DriverController::class, 'releaseOrder']);
            Route::post('/driver/orders/{order}/confirm-delivery', [DriverController::class, 'confirmDelivery']);
            Route::patch('/driver/orders/{order}/status', [DriverController::class, 'updateStatus']);
            Route::post('/driver/location', [DriverLocationController::class, 'store']);

            // Earnings (pricing is global now — read via GET /pricing)
            Route::get('/driver/earnings', [DriverController::class, 'getEarnings']);

            // Payments — driver signals payment to admin
            Route::post('/driver/payments', [PaymentController::class, 'store']);
            Route::get('/driver/payments/payfast/status', [PaymentController::class, 'payfastStatus']);
            Route::post('/driver/payments/payfast/initiate', [PaymentController::class, 'initiatePayfast']);
            Route::get('/driver/payments', [PaymentController::class, 'myPayments']);
            Route::get('/driver/payments/stats', [PaymentController::class, 'myStats']);
        });
    });

    // ─── Admin ──────────────────────────────────────────────────────────────
    Route::middleware('role:admin')->prefix('admin')->group(function () {
        Route::get('/stats', [AdminController::class, 'stats'])
            ->middleware('can:'.AdminPermissions::VIEW_DASHBOARD);

        Route::get('/audit-logs', [AdminAuditLogController::class, 'index'])
            ->middleware('can:'.AdminPermissions::VIEW_AUDIT_LOGS);

        // Admin access control
        Route::middleware('can:'.AdminPermissions::MANAGE_ADMINS)->group(function () {
            Route::get('/access', [AdminAccessController::class, 'snapshot']);
            Route::post('/access/admins', [AdminAccessController::class, 'storeAdmin']);
            Route::patch('/access/admins/{user}/type', [AdminAccessController::class, 'updateAdminType']);
            Route::post('/access/types', [AdminAccessController::class, 'storeType']);
            Route::patch('/access/types/{adminType}', [AdminAccessController::class, 'updateType']);
            Route::delete('/access/types/{adminType}', [AdminAccessController::class, 'destroyType']);
        });

        // Users
        Route::get('/users', [AdminController::class, 'users'])
            ->middleware('can:'.AdminPermissions::VIEW_USERS);
        Route::post('/users', [AdminController::class, 'createUser'])
            ->middleware('can:'.AdminPermissions::MANAGE_USERS);
        Route::get('/users/{user}', [AdminController::class, 'showUser'])
            ->middleware('can:'.AdminPermissions::VIEW_USERS);
        Route::patch('/users/{user}', [AdminController::class, 'updateUser'])
            ->middleware('can:'.AdminPermissions::MANAGE_USERS);
        Route::delete('/users/{user}', [AdminController::class, 'deleteUser'])
            ->middleware('can:'.AdminPermissions::MANAGE_USERS);

        // Orders
        Route::get('/orders', [AdminController::class, 'orders'])
            ->middleware('can:'.AdminPermissions::VIEW_ORDERS);
        Route::get('/orders/{order}', [AdminController::class, 'showOrder'])
            ->middleware('can:'.AdminPermissions::VIEW_ORDERS);
        Route::patch('/orders/{order}/status', [AdminController::class, 'updateOrderStatus'])
            ->middleware('can:'.AdminPermissions::MANAGE_ORDERS);
        Route::post('/orders/{order}/assign', [AdminController::class, 'assignDriver'])
            ->middleware('can:'.AdminPermissions::MANAGE_ORDERS);

        // Drivers
        Route::get('/drivers/pending', [AdminController::class, 'pendingDrivers'])
            ->middleware('can:'.AdminPermissions::MANAGE_DRIVERS);
        Route::get('/drivers/approved', [AdminController::class, 'approvedDrivers'])
            ->middleware('can:'.AdminPermissions::MANAGE_DRIVERS);
        Route::patch('/drivers/{user}/approve', [AdminController::class, 'approveDriver'])
            ->middleware('can:'.AdminPermissions::MANAGE_DRIVERS);
        Route::patch('/drivers/{user}/reject', [AdminController::class, 'rejectDriver'])
            ->middleware('can:'.AdminPermissions::MANAGE_DRIVERS);

        // Driver commission totals (per-driver custom fees removed — pricing is global)
        Route::get('/drivers/fees', [AdminController::class, 'driverFees'])
            ->middleware('can:'.AdminPermissions::VIEW_FEES);

        // Platform settings (global delivery prices + commission percent)
        Route::get('/settings', [AdminController::class, 'getSettings'])
            ->middleware('can:'.AdminPermissions::MANAGE_SETTINGS);
        Route::patch('/settings', [AdminController::class, 'updateSettings'])
            ->middleware('can:'.AdminPermissions::MANAGE_SETTINGS);

        Route::middleware('can:'.AdminPermissions::MANAGE_MARKETPLACE)
            ->prefix('marketplace')
            ->group(function () {
                Route::get('/categories', [MarketplaceCategoryController::class, 'index']);
                Route::post('/categories', [MarketplaceCategoryController::class, 'store']);
                Route::patch('/categories/{category}', [MarketplaceCategoryController::class, 'update']);
                Route::delete('/categories/{category}', [MarketplaceCategoryController::class, 'destroy']);

                Route::get('/suppliers', [MarketplaceSupplierController::class, 'index']);
                Route::post('/suppliers', [MarketplaceSupplierController::class, 'store']);
                Route::get('/suppliers/{supplier}', [MarketplaceSupplierController::class, 'show']);
                Route::patch('/suppliers/{supplier}', [MarketplaceSupplierController::class, 'update']);
                Route::delete('/suppliers/{supplier}', [MarketplaceSupplierController::class, 'destroy']);
                Route::patch('/stores/{store}', [MarketplaceStoreController::class, 'update']);

                Route::get('/products', [MarketplaceProductController::class, 'index']);
                Route::post('/products', [MarketplaceProductController::class, 'store']);
                Route::patch('/products/{product}', [MarketplaceProductController::class, 'update']);
                Route::delete('/products/{product}', [MarketplaceProductController::class, 'destroy']);
            });

        Route::delete('/marketplace/reviews/{review}', [MarketplaceReviewController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MODERATE_REVIEWS);

        // Purified water marketplace catalogue
        Route::get('/purified-water-suppliers', [PurifiedWaterSupplierController::class, 'index'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::post('/purified-water-suppliers', [PurifiedWaterSupplierController::class, 'store'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::get('/purified-water-suppliers/{purifiedWaterSupplier}', [PurifiedWaterSupplierController::class, 'show'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::patch('/purified-water-suppliers/{purifiedWaterSupplier}', [PurifiedWaterSupplierController::class, 'update'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::post('/purified-water-suppliers/{purifiedWaterSupplier}', [PurifiedWaterSupplierController::class, 'update'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::delete('/purified-water-suppliers/{purifiedWaterSupplier}', [PurifiedWaterSupplierController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);

        Route::get('/purified-water-products', [PurifiedWaterProductController::class, 'index'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::post('/purified-water-products', [PurifiedWaterProductController::class, 'store'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::get('/purified-water-products/{purifiedWaterProduct}', [PurifiedWaterProductController::class, 'show'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::patch('/purified-water-products/{purifiedWaterProduct}', [PurifiedWaterProductController::class, 'update'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::post('/purified-water-products/{purifiedWaterProduct}', [PurifiedWaterProductController::class, 'update'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);
        Route::delete('/purified-water-products/{purifiedWaterProduct}', [PurifiedWaterProductController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MANAGE_PURIFIED_WATER_PRODUCTS);

        // Feedback inbox
        Route::get('/feedback', [FeedbackController::class, 'index'])
            ->middleware('can:'.AdminPermissions::MANAGE_FEEDBACK);
        Route::get('/feedback/unread-count', [FeedbackController::class, 'unreadCount'])
            ->middleware('can:'.AdminPermissions::MANAGE_FEEDBACK);
        Route::patch('/feedback/{feedback}/read', [FeedbackController::class, 'markRead'])
            ->middleware('can:'.AdminPermissions::MANAGE_FEEDBACK);
        Route::delete('/feedback/{feedback}', [FeedbackController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MANAGE_FEEDBACK);

        // Support tickets inbox
        Route::get('/support', [SupportController::class, 'index'])
            ->middleware('can:'.AdminPermissions::MANAGE_SUPPORT);

        // Driver payment submissions
        Route::get('/payments', [PaymentController::class, 'index'])
            ->middleware('can:'.AdminPermissions::MANAGE_PAYMENTS);
        Route::get('/payments/pending-count', [PaymentController::class, 'pendingCount'])
            ->middleware('can:'.AdminPermissions::MANAGE_PAYMENTS);
        Route::patch('/payments/{payment}/confirm', [PaymentController::class, 'confirm'])
            ->middleware('can:'.AdminPermissions::MANAGE_PAYMENTS);
        Route::patch('/payments/{payment}/reject', [PaymentController::class, 'reject'])
            ->middleware('can:'.AdminPermissions::MANAGE_PAYMENTS);
        Route::delete('/payments/{payment}', [PaymentController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MANAGE_PAYMENTS);

        Route::get('/support/open-count', [SupportController::class, 'openCount'])
            ->middleware('can:'.AdminPermissions::MANAGE_SUPPORT);
        Route::post('/support/{ticket}/reply', [SupportController::class, 'reply'])
            ->middleware('can:'.AdminPermissions::MANAGE_SUPPORT);
        Route::patch('/support/{ticket}/status', [SupportController::class, 'updateStatus'])
            ->middleware('can:'.AdminPermissions::MANAGE_SUPPORT);
        Route::delete('/support/{ticket}', [SupportController::class, 'destroy'])
            ->middleware('can:'.AdminPermissions::MANAGE_SUPPORT);
    });
});
