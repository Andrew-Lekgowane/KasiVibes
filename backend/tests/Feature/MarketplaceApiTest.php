<?php

namespace Tests\Feature;

use App\Enums\ListingStatus;
use App\Models\Category;
use App\Models\Order;
use App\Models\Product;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use Database\Seeders\AdminAccessSeeder;
use Database\Seeders\MarketplaceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class MarketplaceApiTest extends TestCase
{
    use RefreshDatabase;

    public function test_marketplace_seed_assigns_category_specific_images_to_catalog_entities(): void
    {
        $this->seed(AdminAccessSeeder::class);
        $this->seed(MarketplaceSeeder::class);

        $this->getJson('/api/marketplace/categories')
            ->assertOk()
            ->assertJsonPath('data.5.slug', 'food')
            ->assertJsonPath('data.5.image_url', url('/images/categories/food.png'));

        $this->getJson('/api/marketplace/products?category=food&per_page=1')
            ->assertOk()
            ->assertJsonPath('data.0.image_url', url('/images/categories/food.png'))
            ->assertJsonPath('data.0.store.banner_url', url('/images/categories/food.png'))
            ->assertJsonPath('data.0.store.supplier.banner_url', url('/images/categories/food.png'));

        $this->getJson('/api/marketplace/suppliers?category=food&per_page=1')
            ->assertOk()
            ->assertJsonPath('data.0.banner_url', url('/images/categories/food.png'));

        $this->assertFileExists(public_path('images/categories/food.png'));
    }

    public function test_duplicate_phone_registration_returns_validation_instead_of_a_database_error(): void
    {
        $this->user(User::ROLE_CUSTOMER, '+27715677242', 'existing@example.test');

        $this->postJson('/api/auth/register', [
            'name' => 'Existing User Check',
            'phone' => '+27715677242',
            'password' => 'TemporaryPass123!',
            'password_confirmation' => 'TemporaryPass123!',
            'role' => User::ROLE_CUSTOMER,
            'default_location_name' => 'Soweto',
        ])->assertUnprocessable()
            ->assertJsonValidationErrors('phone')
            ->assertJsonMissing(['exception' => true]);
    }

    public function test_customer_registration_creates_an_authenticated_marketplace_customer(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Lindiwe Maseko',
            'phone' => '072 555 0101',
            'password' => 'TemporaryPass123!',
            'password_confirmation' => 'TemporaryPass123!',
            'role' => User::ROLE_CUSTOMER,
            'default_location_name' => 'Pimville',
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.role', User::ROLE_CUSTOMER)
            ->assertJsonPath('user.default_location_name', 'Pimville');

        $this->assertNotEmpty($response->json('token'));
        $this->assertNotEmpty($response->json('user.customer_number'));
        $this->assertDatabaseHas('users', [
            'phone' => '+27725550101',
            'role' => User::ROLE_CUSTOMER,
            'default_location_name' => 'Pimville',
        ]);
    }

    public function test_supplier_registration_creates_a_pending_supplier_and_store(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Zanele Dube',
            'email' => 'zanele@kasi.test',
            'phone' => '+27825550123',
            'password' => 'TemporaryPass123!',
            'password_confirmation' => 'TemporaryPass123!',
            'role' => User::ROLE_SUPPLIER,
            'business_name' => 'Zanele Kasi Foods',
            'business_description' => 'Fresh meals made locally.',
            'business_address' => 'Orlando East, Soweto',
            'store_name' => 'Zanele Kasi Kitchen',
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.role', User::ROLE_SUPPLIER)
            ->assertJsonPath('user.supplier.business_name', 'Zanele Kasi Foods')
            ->assertJsonPath('user.supplier.status', ListingStatus::Pending->value);

        $this->assertNotEmpty($response->json('token'));
        $this->assertDatabaseHas('suppliers', [
            'business_name' => 'Zanele Kasi Foods',
            'status' => ListingStatus::Pending->value,
        ]);
        $this->assertDatabaseHas('stores', [
            'name' => 'Zanele Kasi Kitchen',
            'status' => ListingStatus::Pending->value,
        ]);
    }

    public function test_driver_registration_creates_a_pending_driver_application(): void
    {
        $response = $this->postJson('/api/auth/register', [
            'name' => 'Mandla Khumalo',
            'phone' => '+27825550129',
            'password' => 'TemporaryPass123!',
            'password_confirmation' => 'TemporaryPass123!',
            'role' => User::ROLE_DRIVER,
            'vehicle_plate' => 'KV 101 GP',
            'vehicle_capacity_liters' => 750,
        ]);

        $response->assertCreated()
            ->assertJsonPath('user.role', User::ROLE_DRIVER)
            ->assertJsonPath('user.driver_profile.vehicle_plate', 'KV 101 GP')
            ->assertJsonPath('user.driver_profile.vehicle_capacity_liters', 750)
            ->assertJsonPath('user.driver_profile.is_approved', false);

        $this->assertNotEmpty($response->json('token'));
        $this->assertDatabaseHas('driver_profiles', [
            'vehicle_plate' => 'KV 101 GP',
            'vehicle_capacity_liters' => 750,
            'is_approved' => false,
        ]);
    }

    public function test_customer_can_place_and_review_a_marketplace_order(): void
    {
        $customer = $this->user(User::ROLE_CUSTOMER, '+27825550124', 'customer@example.test');
        $supplierUser = $this->user(User::ROLE_SUPPLIER, '+27825550125', 'supplier@example.test');
        $category = Category::create([
            'name' => 'Food',
            'slug' => 'food',
            'is_active' => true,
        ]);
        $supplier = Supplier::create([
            'user_id' => $supplierUser->id,
            'business_name' => 'Kasi Kitchen',
            'slug' => 'kasi-kitchen',
            'status' => ListingStatus::Active,
        ]);
        $store = Store::create([
            'supplier_id' => $supplier->id,
            'name' => 'Kasi Kitchen Soweto',
            'slug' => 'kasi-kitchen-soweto',
            'status' => ListingStatus::Active,
        ]);
        $product = Product::create([
            'supplier_id' => $supplier->id,
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => 'Kota Meal',
            'slug' => 'kota-meal',
            'price' => 55,
            'stock' => 8,
            'unit' => 'meal',
            'status' => ListingStatus::Active,
        ]);

        Sanctum::actingAs($customer);

        $orderResponse = $this->postJson('/api/marketplace/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'request_driver',
            'address' => 'Orlando West, Soweto',
            'lat' => -26.2380,
            'lng' => 27.9089,
            'payment_method' => 'pay_on_delivery',
        ]);

        $orderResponse->assertCreated()
            ->assertJsonPath('data.order_count', 1)
            ->assertJsonPath('data.supplier_count', 1)
            ->assertJsonPath('data.total', 110)
            ->assertJsonCount(1, 'data.orders')
            ->assertJsonCount(1, 'data.orders.0.items');

        $orderId = (int) $orderResponse->json('data.orders.0.id');
        $this->assertDatabaseHas('order_items', [
            'order_id' => $orderId,
            'product_id' => $product->id,
            'quantity' => 2,
            'subtotal' => 110,
        ]);
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 6]);

        $customer->ordersAsCustomer()->whereKey($orderId)->update(['status' => 'delivered']);

        $this->postJson('/api/marketplace/reviews', [
            'order_id' => $orderId,
            'reviewable_type' => 'product',
            'reviewable_id' => $product->id,
            'rating' => 5,
            'comment' => 'Fresh and on time.',
        ])->assertCreated()->assertJsonPath('data.rating', 5);

        $this->assertDatabaseHas('products', [
            'id' => $product->id,
            'rating_average' => 5,
            'rating_count' => 1,
        ]);
    }

    public function test_customer_can_checkout_products_from_multiple_suppliers_at_once(): void
    {
        $customer = $this->user(User::ROLE_CUSTOMER, '+27825550130', 'mixed-customer@example.test');
        $category = Category::create(['name' => 'Groceries', 'slug' => 'groceries', 'is_active' => true]);
        $products = collect();

        foreach ([
            ['Ubuntu Grocers', '+27825550131', 'ubuntu@example.test', 65],
            ['Corner Basket', '+27825550132', 'corner@example.test', 85],
        ] as $index => [$businessName, $phone, $email, $price]) {
            $supplierUser = $this->user(User::ROLE_SUPPLIER, $phone, $email);
            $slug = str($businessName)->slug()->toString();
            $supplier = Supplier::create([
                'user_id' => $supplierUser->id,
                'business_name' => $businessName,
                'slug' => $slug,
                'status' => ListingStatus::Active,
            ]);
            $store = Store::create([
                'supplier_id' => $supplier->id,
                'name' => $businessName,
                'slug' => $slug.'-store',
                'status' => ListingStatus::Active,
            ]);
            $products->push(Product::create([
                'supplier_id' => $supplier->id,
                'store_id' => $store->id,
                'category_id' => $category->id,
                'name' => $businessName.' Hamper',
                'slug' => $slug.'-hamper',
                'price' => $price,
                'stock' => 10,
                'unit' => 'hamper',
                'status' => ListingStatus::Active,
            ]));
        }

        Sanctum::actingAs($customer);
        $response = $this->postJson('/api/marketplace/orders', [
            'items' => [
                ['product_id' => $products[0]->id, 'quantity' => 2],
                ['product_id' => $products[1]->id, 'quantity' => 1],
            ],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'request_driver',
            'address' => 'Orlando West, Soweto',
            'lat' => -26.2380,
            'lng' => 27.9089,
            'payment_method' => 'pay_on_delivery',
        ]);

        $response->assertCreated()
            ->assertJsonPath('data.order_count', 2)
            ->assertJsonPath('data.supplier_count', 2)
            ->assertJsonPath('data.subtotal', 215)
            ->assertJsonPath('data.total', 215)
            ->assertJsonCount(2, 'data.orders');

        $checkoutReference = $response->json('data.checkout_reference');
        $this->assertNotEmpty($checkoutReference);
        $this->assertDatabaseCount('orders', 2);
        $this->assertDatabaseHas('orders', ['checkout_reference' => $checkoutReference, 'subtotal' => 130]);
        $this->assertDatabaseHas('orders', ['checkout_reference' => $checkoutReference, 'subtotal' => 85]);
        $this->assertDatabaseHas('products', ['id' => $products[0]->id, 'stock' => 8]);
        $this->assertDatabaseHas('products', ['id' => $products[1]->id, 'stock' => 9]);
    }

    public function test_supplier_can_progress_an_order_it_is_delivering(): void
    {
        $customer = $this->user(User::ROLE_CUSTOMER, '+27825550126', 'delivery-customer@example.test');
        $supplierUser = $this->user(User::ROLE_SUPPLIER, '+27825550127', 'delivery-supplier@example.test');
        $category = Category::create(['name' => 'Gas', 'slug' => 'gas', 'is_active' => true]);
        $supplier = Supplier::create([
            'user_id' => $supplierUser->id,
            'business_name' => 'Quick Gas',
            'slug' => 'quick-gas',
            'status' => ListingStatus::Active,
        ]);
        $store = Store::create([
            'supplier_id' => $supplier->id,
            'name' => 'Quick Gas Store',
            'slug' => 'quick-gas-store',
            'status' => ListingStatus::Active,
        ]);
        $product = Product::create([
            'supplier_id' => $supplier->id,
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => '9kg Gas Refill',
            'slug' => '9kg-gas-refill',
            'price' => 320,
            'stock' => 4,
            'unit' => '9kg',
            'status' => ListingStatus::Active,
        ]);

        Sanctum::actingAs($customer);
        $orderId = (int) $this->postJson('/api/marketplace/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'supplier_delivery',
            'address' => 'Pimville, Soweto',
            'lat' => -26.2680,
            'lng' => 27.8960,
        ])->assertCreated()->json('data.orders.0.id');

        Sanctum::actingAs($supplierUser);
        $this->patchJson("/api/supplier/orders/{$orderId}/status", [
            'status' => 'accepted',
        ])->assertOk()->assertJsonPath('data.status', 'accepted');

        $this->assertDatabaseHas('orders', ['id' => $orderId, 'status' => 'accepted']);
        $this->assertDatabaseHas('notifications', [
            'notifiable_id' => $customer->id,
            'notifiable_type' => User::class,
        ]);
    }

    public function test_supplier_can_manage_store_products_and_zero_stock_visibility(): void
    {
        [$supplierUser, $supplier, $store, $category] = $this->marketplaceFixture('inventory');
        Sanctum::actingAs($supplierUser);

        $this->patchJson('/api/supplier/store', [
            'name' => 'Inventory Store Updated',
            'status' => ListingStatus::Inactive->value,
            'delivery_radius_km' => 18,
        ])->assertOk()
            ->assertJsonPath('data.name', 'Inventory Store Updated')
            ->assertJsonPath('data.status', ListingStatus::Inactive->value);

        $this->patchJson('/api/supplier/store', [
            'status' => ListingStatus::Active->value,
        ])->assertOk()->assertJsonPath('data.status', ListingStatus::Active->value);

        $productResponse = $this->postJson('/api/supplier/products', [
            'category_id' => $category->id,
            'name' => 'Supplier Stock Item',
            'description' => 'Managed from the supplier workspace.',
            'price' => 79.95,
            'stock' => 4,
            'unit' => 'each',
            'sku' => 'SUPPLIER-STOCK-1',
            'status' => ListingStatus::Active->value,
        ])->assertCreated()
            ->assertJsonPath('data.stock', 4)
            ->assertJsonPath('data.store_id', $store->id);

        $productId = (int) $productResponse->json('data.id');
        $this->patchJson("/api/supplier/products/{$productId}", ['stock' => 0])
            ->assertOk()
            ->assertJsonPath('data.stock', 0);

        $this->getJson("/api/marketplace/products?supplier_id={$supplier->id}")
            ->assertOk()
            ->assertJsonFragment(['id' => $productId, 'stock' => 0]);

        $this->deleteJson("/api/supplier/products/{$productId}")
            ->assertOk();
        $this->assertDatabaseMissing('products', ['id' => $productId]);
    }

    public function test_marketplace_cancellations_restore_stock_exactly_once(): void
    {
        [$supplierUser, , , $category, $product] = $this->marketplaceFixture('restock', 5);
        $customer = $this->user(User::ROLE_CUSTOMER, '+27825550201', 'restock-customer@example.test');

        Sanctum::actingAs($customer);
        $supplierOrderId = (int) $this->postJson('/api/marketplace/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 2]],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'supplier_delivery',
            'address' => 'Orlando West, Soweto',
            'lat' => -26.2380,
            'lng' => 27.9089,
        ])->assertCreated()->json('data.orders.0.id');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 3]);

        Sanctum::actingAs($supplierUser);
        $this->patchJson("/api/supplier/orders/{$supplierOrderId}/status", ['status' => 'cancelled'])
            ->assertOk()
            ->assertJsonPath('data.status', 'cancelled');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
        $this->assertNotNull(Order::find($supplierOrderId)?->stock_restored_at);

        $this->patchJson("/api/supplier/orders/{$supplierOrderId}/status", ['status' => 'cancelled'])
            ->assertUnprocessable();
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);

        Sanctum::actingAs($customer);
        $customerOrderId = (int) $this->postJson('/api/marketplace/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'request_driver',
            'address' => 'Pimville, Soweto',
            'lat' => -26.2680,
            'lng' => 27.8960,
        ])->assertCreated()->json('data.orders.0.id');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 4]);

        $this->postJson("/api/orders/{$customerOrderId}/cancel")
            ->assertOk()
            ->assertJsonPath('status', 'cancelled');
        $this->assertDatabaseHas('products', ['id' => $product->id, 'stock' => 5]);
        $this->assertNotNull(Order::find($customerOrderId)?->stock_restored_at);
    }

    public function test_supplier_prepares_driver_order_before_driver_can_collect_it(): void
    {
        [$supplierUser, , , , $product] = $this->marketplaceFixture('handoff', 6);
        $customer = $this->user(User::ROLE_CUSTOMER, '+27825550211', 'handoff-customer@example.test');
        $driver = $this->user(User::ROLE_DRIVER, '+27825550212', 'handoff-driver@example.test');
        $driver->driverProfile()->create([
            'vehicle_plate' => 'KV 202 GP',
            'vehicle_capacity_liters' => 800,
            'is_approved' => true,
        ]);

        Sanctum::actingAs($customer);
        $orderId = (int) $this->postJson('/api/marketplace/orders', [
            'items' => [['product_id' => $product->id, 'quantity' => 1]],
            'delivery_type' => 'asap',
            'fulfillment_method' => 'request_driver',
            'address' => 'Dube, Soweto',
            'lat' => -26.2410,
            'lng' => 27.9040,
        ])->assertCreated()->json('data.orders.0.id');

        Sanctum::actingAs($driver);
        $this->getJson('/api/driver/orders/available')->assertOk()->assertJsonCount(0, 'data');

        Sanctum::actingAs($supplierUser);
        foreach (['accepted', 'preparing', 'ready'] as $status) {
            $this->patchJson("/api/supplier/orders/{$orderId}/status", ['status' => $status])
                ->assertOk()
                ->assertJsonPath('data.status', $status);
        }

        Sanctum::actingAs($driver);
        $this->getJson('/api/driver/orders/available')
            ->assertOk()
            ->assertJsonPath('data.0.id', $orderId)
            ->assertJsonPath('data.0.status', 'ready');
        $this->postJson("/api/driver/orders/{$orderId}/accept")
            ->assertOk()
            ->assertJsonPath('status', 'ready')
            ->assertJsonPath('driver_id', $driver->id);
        $this->getJson('/api/driver/orders/my')
            ->assertOk()
            ->assertJsonPath('data.0.id', $orderId);
        $this->patchJson("/api/driver/orders/{$orderId}/status", ['status' => 'in_progress'])
            ->assertOk()
            ->assertJsonPath('status', 'in_progress');

        Http::fake([
            'router.project-osrm.org/*' => Http::response([
                'routes' => [[
                    'distance' => 3150.0,
                    'duration' => 540.0,
                ]],
            ]),
        ]);

        $this->postJson('/api/driver/location', [
            'order_id' => $orderId,
            'latitude' => -26.2200,
            'longitude' => 27.9200,
        ])->assertOk()
            ->assertJsonPath('tracking.order_id', $orderId)
            ->assertJsonPath('tracking.is_tracking_active', true)
            ->assertJsonPath('tracking.driver.id', $driver->id)
            ->assertJsonPath('tracking.driver_location.latitude', -26.22)
            ->assertJsonPath('tracking.eta.minutes', 9)
            ->assertJsonPath('tracking.distance.kilometers', 3.15);

        $this->assertDatabaseHas('active_driver_locations', [
            'driver_id' => $driver->id,
            'order_id' => $orderId,
            'latitude' => -26.2200,
            'longitude' => 27.9200,
        ]);
        $this->assertDatabaseHas('driver_profiles', [
            'user_id' => $driver->id,
            'current_lat' => -26.2200,
            'current_lng' => 27.9200,
        ]);

        Sanctum::actingAs($customer);
        $this->getJson("/api/orders/{$orderId}/tracking")
            ->assertOk()
            ->assertJsonPath('is_tracking_active', true)
            ->assertJsonPath('driver_location.longitude', 27.92)
            ->assertJsonPath('customer_location.latitude', -26.241)
            ->assertJsonPath('customer_location.longitude', 27.904);

        Sanctum::actingAs($driver);
        $this->postJson("/api/driver/orders/{$orderId}/confirm-delivery")
            ->assertOk()
            ->assertJsonPath('status', 'delivered');

        $this->assertDatabaseMissing('active_driver_locations', ['order_id' => $orderId]);

        Sanctum::actingAs($customer);
        $this->getJson("/api/orders/{$orderId}/tracking")
            ->assertOk()
            ->assertJsonPath('is_tracking_active', false)
            ->assertJsonPath('driver_location', null);
    }

    /** @return array{User, Supplier, Store, Category, Product} */
    private function marketplaceFixture(string $slug, int $stock = 10): array
    {
        $supplierUser = $this->user(User::ROLE_SUPPLIER, '+27825550999', "{$slug}-supplier@example.test");
        $category = Category::create(['name' => 'Category '.ucfirst($slug), 'slug' => "category-{$slug}", 'is_active' => true]);
        $supplier = Supplier::create([
            'user_id' => $supplierUser->id,
            'business_name' => ucfirst($slug).' Supplier',
            'slug' => "{$slug}-supplier",
            'status' => ListingStatus::Active,
        ]);
        $store = Store::create([
            'supplier_id' => $supplier->id,
            'name' => ucfirst($slug).' Store',
            'slug' => "{$slug}-store",
            'status' => ListingStatus::Active,
        ]);
        $product = Product::create([
            'supplier_id' => $supplier->id,
            'store_id' => $store->id,
            'category_id' => $category->id,
            'name' => ucfirst($slug).' Item',
            'slug' => "{$slug}-item",
            'price' => 50,
            'stock' => $stock,
            'unit' => 'each',
            'status' => ListingStatus::Active,
        ]);

        return [$supplierUser, $supplier, $store, $category, $product];
    }

    private function user(string $role, string $phone, string $email): User
    {
        return User::create([
            'name' => 'Test User',
            'email' => $email,
            'phone' => $phone,
            'password' => Hash::make('TemporaryPass123!'),
            'role' => $role,
        ]);
    }
}
