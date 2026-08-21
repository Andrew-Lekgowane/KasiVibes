<?php

namespace Database\Seeders;

use App\Enums\ListingStatus;
use App\Models\Category;
use App\Models\DriverProfile;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\Product;
use App\Models\Store;
use App\Models\Supplier;
use App\Models\User;
use App\Services\ReviewService;
use App\Support\AdminPermissions;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class MarketplaceSeeder extends Seeder
{
    public function run(): void
    {
        $password = (string) env('DEMO_PASSWORD', 'KasiVibesDemo!2026');

        DB::transaction(function () use ($password): void {
            $customer = $this->user('customer@kasivibes.local', 'Lerato Mokoena', '+27820001001', User::ROLE_CUSTOMER, $password, [
                'customer_number' => 'KV-C-DEMO01',
                'default_location_name' => 'Soweto',
            ]);
            $driver = $this->user('driver@kasivibes.local', 'Kagiso Dlamini', '+27820001003', User::ROLE_DRIVER, $password);
            $admin = $this->user('admin@kasivibes.local', 'Naledi Khumalo', '+27820001004', User::ROLE_ADMIN, $password);
            $superAdmin = $this->user('superadmin@kasivibes.local', 'KasiVibes Super Admin', '+27820001005', User::ROLE_ADMIN, $password);

            $admin->syncRoles(['Operations Admin']);
            $superAdmin->syncRoles([AdminPermissions::ROLE_SUPER_ADMIN]);

            DriverProfile::updateOrCreate(
                ['user_id' => $driver->id],
                [
                    'driver_number' => 'KV-D-DEMO01',
                    'vehicle_plate' => 'KV 24 GP',
                    'vehicle_capacity_liters' => 1500,
                    'is_approved' => true,
                ],
            );

            $categoryDefinitions = [
                'Water' => ['Purified and clean drinking water.', 'WATER'],
                'Gas' => ['Household and commercial gas refills.', 'GAS'],
                'Groceries' => ['Everyday food and household essentials.', 'GROC'],
                'Medicine' => ['Pharmacy and wellness products.', 'MED'],
                'Building Materials' => ['Materials for repairs and construction.', 'BUILD'],
                'Food' => ['Prepared meals from local kitchens.', 'FOOD'],
                'Parcels' => ['Local collection and courier services.', 'PARCEL'],
            ];

            $categories = collect($categoryDefinitions)->mapWithKeys(function (array $definition, string $name): array {
                [$description] = $definition;
                $slug = str($name)->slug()->toString();
                $category = Category::updateOrCreate(
                    ['slug' => $slug],
                    [
                        'name' => $name,
                        'description' => $description,
                        'image_path' => "/images/categories/{$slug}.png",
                        'is_active' => true,
                        'sort_order' => array_search($name, array_keys($this->categoryDefinitions()), true),
                    ],
                );

                return [$name => $category];
            });

            $supplierNames = [
                'Water' => [
                    ['Soweto Aqua Depot', 'Orlando West'],
                    ['Jozi Pure Water', 'Diepkloof'],
                    ['Blue Bucket Water', 'Pimville'],
                ],
                'Gas' => [
                    ['Ekhaya Gas', 'Meadowlands'],
                    ['Kasi Flame Depot', 'Dobsonville'],
                    ['Mzansi Gas Express', 'Protea Glen'],
                ],
                'Groceries' => [
                    ['Kasi Fresh Mart', 'Orlando East'],
                    ['Ubuntu Grocers', 'Zola'],
                    ['Corner Basket', 'Molapo'],
                ],
                'Medicine' => [
                    ['KasiCare Pharmacy', 'Jabulani'],
                    ['Ubuntu Wellness', 'Dube'],
                    ['Soweto Health Shop', 'Mofolo'],
                ],
                'Building Materials' => [
                    ['Build Kasi Depot', 'Chiawelo'],
                    ['Mzansi Hardware', 'Naledi'],
                    ['Ubuntu Builders Supply', 'Rockville'],
                ],
                'Food' => [
                    ['Kota Corner', 'Orlando West'],
                    ['Mama Nomsa Kitchen', 'Pimville'],
                    ['Kasi Plate Co', 'Diepkloof'],
                ],
                'Parcels' => [
                    ['Kasi Courier Hub', 'Jabulani'],
                    ['Jozi Parcel Express', 'Meadowlands'],
                    ['Door2Door Soweto', 'Protea Glen'],
                ],
            ];

            $productTemplates = [
                'Water' => [
                    ['20L Purified Water', 45.00, 80, '20L bottle'],
                    ['10L Purified Water', 28.00, 70, '10L bottle'],
                    ['5L Spring Water', 18.00, 90, '5L bottle'],
                    ['Bag of Ice', 22.00, 60, '3kg bag'],
                ],
                'Gas' => [
                    ['9kg Gas Refill', 320.00, 25, '9kg refill'],
                    ['19kg Gas Refill', 610.00, 18, '19kg refill'],
                    ['5kg Gas Refill', 195.00, 30, '5kg refill'],
                    ['Gas Regulator Kit', 185.00, 20, 'kit'],
                ],
                'Groceries' => [
                    ['10kg Maize Meal', 118.00, 45, '10kg bag'],
                    ['2L Cooking Oil', 82.00, 55, '2L bottle'],
                    ['2.5kg White Sugar', 58.00, 50, '2.5kg bag'],
                    ['Family Grocery Hamper', 499.00, 24, 'hamper'],
                ],
                'Medicine' => [
                    ['Pain Relief Tablets', 34.95, 60, '24 pack'],
                    ['Cold and Flu Remedy', 74.95, 40, 'pack'],
                    ['Home First Aid Kit', 189.00, 22, 'kit'],
                    ['Rehydration Sachets', 49.95, 48, '6 pack'],
                ],
                'Building Materials' => [
                    ['50kg Cement', 119.00, 40, '50kg bag'],
                    ['Stock Bricks', 345.00, 35, '100 pack'],
                    ['Plaster Sand', 72.00, 32, '40kg bag'],
                    ['Corrugated Roof Sheet', 168.00, 28, '3m sheet'],
                ],
                'Food' => [
                    ['Classic Kota Meal', 55.00, 35, 'meal'],
                    ['Quarter Chicken and Pap', 89.00, 30, 'meal'],
                    ['Beef Stew Plate', 95.00, 28, 'meal'],
                    ['Vetkoek Variety Pack', 48.00, 38, '6 pack'],
                ],
                'Parcels' => [
                    ['Local Small Parcel', 65.00, 100, 'delivery'],
                    ['Local Medium Parcel', 85.00, 100, 'delivery'],
                    ['Same-day Express Parcel', 125.00, 80, 'delivery'],
                    ['Document Collection', 55.00, 100, 'collection'],
                ],
            ];

            $supplierSequence = 0;
            $firstProduct = null;

            foreach ($supplierNames as $categoryName => $definitions) {
                [, $categoryCode] = $categoryDefinitions[$categoryName];

                foreach ($definitions as $supplierIndex => [$businessName, $area]) {
                    $supplierSequence++;
                    $slug = str($businessName)->slug()->toString();
                    $categoryImagePath = '/images/categories/'.$categories[$categoryName]->slug.'.png';
                    $supplierUser = $supplierSequence === 1
                        ? $this->user('supplier@kasivibes.local', 'Thabo Ndlovu', '+27820001002', User::ROLE_SUPPLIER, $password)
                        : $this->user(
                            "supplier.{$slug}@kasivibes.local",
                            $businessName.' Team',
                            sprintf('+2783%07d', $supplierSequence),
                            User::ROLE_SUPPLIER,
                            $password,
                        );

                    $supplier = Supplier::updateOrCreate(
                        ['user_id' => $supplierUser->id],
                        [
                            'business_name' => $businessName,
                            'slug' => $slug,
                            'banner_path' => $categoryImagePath,
                            'description' => "A trusted {$categoryName} supplier serving {$area} and nearby communities.",
                            'email' => $supplierUser->email,
                            'phone' => $supplierUser->phone,
                            'address' => "{$area}, Soweto",
                            'delivery_areas' => [$area, 'Soweto'],
                            'business_hours' => [
                                'monday_friday' => '08:00-18:00',
                                'saturday' => '08:00-16:00',
                                'sunday' => '09:00-14:00',
                            ],
                            'status' => ListingStatus::Active,
                            'rating_average' => 4.2 + ($supplierIndex * 0.2),
                            'rating_count' => 8 + ($supplierSequence * 2),
                            'source_type' => 'marketplace_seed',
                            'source_id' => $supplierSequence,
                        ],
                    );

                    Product::query()->where('supplier_id', $supplier->id)->update(['status' => ListingStatus::Inactive->value]);

                    $store = Store::updateOrCreate(
                        ['supplier_id' => $supplier->id],
                        [
                            'name' => $businessName,
                            'slug' => $slug.'-store',
                            'description' => $supplier->description,
                            'banner_path' => $categoryImagePath,
                            'address' => $supplier->address,
                            'latitude' => -26.2380 + ($supplierSequence * 0.001),
                            'longitude' => 27.9089 + ($supplierSequence * 0.001),
                            'delivery_radius_km' => 18,
                            'status' => ListingStatus::Active,
                            'rating_average' => $supplier->rating_average,
                            'rating_count' => $supplier->rating_count,
                        ],
                    );

                    foreach ($productTemplates[$categoryName] as $productIndex => [$name, $basePrice, $stock, $unit]) {
                        $productSequence = (($supplierSequence - 1) * 4) + $productIndex + 1;
                        $price = round($basePrice * (1 + ($supplierIndex * 0.025)), 2);
                        $product = Product::updateOrCreate(
                            ['source_type' => 'marketplace_seed', 'source_id' => $productSequence],
                            [
                                'supplier_id' => $supplier->id,
                                'store_id' => $store->id,
                                'category_id' => $categories[$categoryName]->id,
                                'name' => $name,
                                'slug' => str($name)->slug()->append('-'.$supplierSequence)->toString(),
                                'description' => "{$name} supplied locally by {$businessName}.",
                                'image_path' => $categoryImagePath,
                                'price' => $price,
                                'stock' => $stock + ($supplierIndex * 5),
                                'unit' => $unit,
                                'sku' => sprintf('KV-SEED-%s-%02d-%02d', $categoryCode, $supplierIndex + 1, $productIndex + 1),
                                'status' => ListingStatus::Active,
                                'is_featured' => $productIndex === 0,
                            ],
                        );

                        $firstProduct ??= $product;
                    }
                }
            }

            if (! $firstProduct) {
                return;
            }

            $firstProduct->load(['supplier', 'store', 'category']);
            $order = Order::updateOrCreate(
                [
                    'customer_id' => $customer->id,
                    'notes' => 'KasiVibes marketplace demo order',
                ],
                [
                    'supplier_id' => $firstProduct->supplier_id,
                    'store_id' => $firstProduct->store_id,
                    'driver_id' => $driver->id,
                    'water_type' => Order::ORDER_TYPE_MARKETPLACE,
                    'quantity_liters' => 0,
                    'delivery_type' => Order::TYPE_ASAP,
                    'fulfillment_method' => 'request_driver',
                    'status' => Order::STATUS_DELIVERED,
                    'address' => 'Orlando West, Soweto',
                    'lat' => -26.2380,
                    'lng' => 27.9089,
                    'platform_fee' => 4.50,
                    'subtotal' => $firstProduct->price,
                    'delivery_fee' => 0,
                    'tax_total' => 0,
                    'discount_total' => 0,
                    'total' => $firstProduct->price,
                    'price' => $firstProduct->price,
                    'items' => [[
                        'product_id' => $firstProduct->id,
                        'product_name' => $firstProduct->name,
                        'quantity' => 1,
                        'unit_price' => $firstProduct->price,
                        'subtotal' => $firstProduct->price,
                    ]],
                    'payment_method' => Order::PAYMENT_METHOD_DELIVERY,
                    'payment_status' => Order::PAYMENT_STATUS_PAID,
                    'paid_at' => now(),
                    'customer_delivery_confirmed_at' => now(),
                    'driver_delivery_confirmed_at' => now(),
                ],
            );

            $order->orderItems()->delete();
            $order->orderItems()->create([
                'product_id' => $firstProduct->id,
                'product_name' => $firstProduct->name,
                'sku' => $firstProduct->sku,
                'quantity' => 1,
                'unit_price' => $firstProduct->price,
                'subtotal' => $firstProduct->price,
                'metadata' => ['unit' => $firstProduct->unit, 'category' => $firstProduct->category->name],
            ]);

            OrderStatusLog::firstOrCreate(
                ['order_id' => $order->id, 'status' => Order::STATUS_DELIVERED],
                ['changed_by' => $driver->id, 'note' => 'Demo marketplace order delivered'],
            );

            $reviews = app(ReviewService::class);
            foreach ([
                ['supplier', $firstProduct->supplier_id, 'Reliable local service.'],
                ['store', $firstProduct->store_id, 'Everything arrived neatly packed.'],
                ['product', $firstProduct->id, 'Fresh and exactly as described.'],
                ['driver', $driver->id, 'Friendly and on time.'],
            ] as [$target, $targetId, $comment]) {
                $reviews->save($customer, [
                    'order_id' => $order->id,
                    'reviewable_type' => $target,
                    'reviewable_id' => $targetId,
                    'rating' => 5,
                    'comment' => $comment,
                ]);
            }
        });
    }

    /** @return array<string, array{string, string}> */
    private function categoryDefinitions(): array
    {
        return [
            'Water' => ['Purified and clean drinking water.', 'WATER'],
            'Gas' => ['Household and commercial gas refills.', 'GAS'],
            'Groceries' => ['Everyday food and household essentials.', 'GROC'],
            'Medicine' => ['Pharmacy and wellness products.', 'MED'],
            'Building Materials' => ['Materials for repairs and construction.', 'BUILD'],
            'Food' => ['Prepared meals from local kitchens.', 'FOOD'],
            'Parcels' => ['Local collection and courier services.', 'PARCEL'],
        ];
    }

    /** @param array<string, mixed> $extra */
    private function user(string $email, string $name, string $phone, string $role, string $password, array $extra = []): User
    {
        return User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'phone' => $phone,
                'role' => $role,
                'password' => Hash::make($password),
            ] + $extra,
        );
    }
}
