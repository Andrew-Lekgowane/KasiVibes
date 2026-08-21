<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('purified_water_suppliers') || ! Schema::hasTable('purified_water_products')) {
            return;
        }

        $now = now();
        $categoryId = DB::table('categories')->where('slug', 'water')->value('id');

        if (! $categoryId) {
            $categoryId = DB::table('categories')->insertGetId([
                'name' => 'Water',
                'slug' => 'water',
                'description' => 'Purified and clean drinking water.',
                'is_active' => true,
                'sort_order' => 0,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        foreach (DB::table('purified_water_suppliers')->orderBy('id')->get() as $legacySupplier) {
            $supplierId = DB::table('suppliers')
                ->where('source_type', 'purified_water_supplier')
                ->where('source_id', $legacySupplier->id)
                ->value('id');

            if (! $supplierId) {
                $supplierId = DB::table('suppliers')->insertGetId([
                    'business_name' => $legacySupplier->supplier_name,
                    'slug' => Str::slug($legacySupplier->supplier_name).'-'.$legacySupplier->id,
                    'logo_path' => $legacySupplier->logo_path,
                    'description' => $legacySupplier->description,
                    'email' => $legacySupplier->email,
                    'phone' => $legacySupplier->contact_number,
                    'address' => $legacySupplier->physical_address,
                    'status' => $legacySupplier->is_active ? 'active' : 'inactive',
                    'source_type' => 'purified_water_supplier',
                    'source_id' => $legacySupplier->id,
                    'created_at' => $legacySupplier->created_at ?? $now,
                    'updated_at' => $legacySupplier->updated_at ?? $now,
                ]);
            }

            $storeId = DB::table('stores')->where('supplier_id', $supplierId)->value('id');
            if (! $storeId) {
                $storeId = DB::table('stores')->insertGetId([
                    'supplier_id' => $supplierId,
                    'name' => $legacySupplier->supplier_name.' Store',
                    'slug' => Str::slug($legacySupplier->supplier_name).'-store-'.$legacySupplier->id,
                    'description' => $legacySupplier->description,
                    'logo_path' => $legacySupplier->logo_path,
                    'address' => $legacySupplier->physical_address,
                    'status' => $legacySupplier->is_active ? 'active' : 'inactive',
                    'created_at' => $legacySupplier->created_at ?? $now,
                    'updated_at' => $legacySupplier->updated_at ?? $now,
                ]);
            }

            $legacyProducts = DB::table('purified_water_products')
                ->where('supplier_id', $legacySupplier->id)
                ->orderBy('id')
                ->get();

            foreach ($legacyProducts as $legacyProduct) {
                DB::table('products')->updateOrInsert(
                    [
                        'source_type' => 'purified_water_product',
                        'source_id' => $legacyProduct->id,
                    ],
                    [
                        'supplier_id' => $supplierId,
                        'store_id' => $storeId,
                        'category_id' => $categoryId,
                        'name' => $legacyProduct->product_name ?: $legacyProduct->brand_name,
                        'slug' => Str::slug($legacyProduct->product_name ?: $legacyProduct->brand_name).'-'.$legacyProduct->id,
                        'image_path' => $legacyProduct->image_path,
                        'price' => $legacyProduct->selling_price,
                        'stock' => 100,
                        'weight' => null,
                        'unit' => $legacyProduct->water_size,
                        'status' => $legacyProduct->is_active ? 'active' : 'inactive',
                        'created_at' => $legacyProduct->created_at ?? $now,
                        'updated_at' => $legacyProduct->updated_at ?? $now,
                    ],
                );
            }
        }

        DB::table('orders')->whereNull('supplier_id')->orderBy('id')->chunkById(100, function ($orders): void {
            foreach ($orders as $order) {
                $items = json_decode((string) ($order->items ?? '[]'), true);
                $legacySupplierId = is_array($items) ? ($items[0]['supplier_id'] ?? null) : null;
                if (! $legacySupplierId) {
                    continue;
                }

                $supplierId = DB::table('suppliers')
                    ->where('source_type', 'purified_water_supplier')
                    ->where('source_id', $legacySupplierId)
                    ->value('id');
                $storeId = $supplierId ? DB::table('stores')->where('supplier_id', $supplierId)->value('id') : null;

                if ($supplierId && $storeId) {
                    DB::table('orders')->where('id', $order->id)->update([
                        'supplier_id' => $supplierId,
                        'store_id' => $storeId,
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        DB::table('products')->where('source_type', 'purified_water_product')->delete();
        DB::table('stores')->whereIn(
            'supplier_id',
            DB::table('suppliers')->where('source_type', 'purified_water_supplier')->select('id'),
        )->delete();
        DB::table('suppliers')->where('source_type', 'purified_water_supplier')->delete();
    }
};
