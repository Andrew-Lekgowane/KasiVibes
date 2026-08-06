<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('purified_water_products') || !Schema::hasTable('purified_water_suppliers')) {
            return;
        }

        $hasSupplierId = Schema::hasColumn('purified_water_products', 'supplier_id');
        $hasProductName = Schema::hasColumn('purified_water_products', 'product_name');
        $hasDisplayOrder = Schema::hasColumn('purified_water_products', 'display_order');

        Schema::table('purified_water_products', function (Blueprint $table) use ($hasSupplierId, $hasProductName, $hasDisplayOrder) {
            if (!$hasSupplierId) {
                $table->foreignId('supplier_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('purified_water_suppliers')
                    ->cascadeOnDelete();
            }

            if (!$hasProductName) {
                $table->string('product_name', 160)->nullable()->after('brand_name');
            }

            if (!$hasDisplayOrder) {
                $table->unsignedInteger('display_order')->nullable()->after('is_active');
            }
        });

        if (!Schema::hasColumn('purified_water_products', 'product_name')
            || !Schema::hasColumn('purified_water_products', 'supplier_id')) {
            return;
        }

        DB::table('purified_water_products')
            ->whereNull('product_name')
            ->update(['product_name' => DB::raw('brand_name')]);

        $brandNames = DB::table('purified_water_products')
            ->whereNull('supplier_id')
            ->select('brand_name')
            ->distinct()
            ->pluck('brand_name')
            ->filter(static fn ($name): bool => trim((string) $name) !== '');

        foreach ($brandNames as $brandName) {
            $supplierId = DB::table('purified_water_suppliers')
                ->where('supplier_name', $brandName)
                ->value('id');

            if (!$supplierId) {
                $supplierId = DB::table('purified_water_suppliers')->insertGetId([
                    'supplier_name' => $brandName,
                    'description' => null,
                    'contact_number' => null,
                    'email' => null,
                    'physical_address' => null,
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::table('purified_water_products')
                ->whereNull('supplier_id')
                ->where('brand_name', $brandName)
                ->update(['supplier_id' => $supplierId]);
        }
    }

    public function down(): void
    {
        if (!Schema::hasTable('purified_water_products')) {
            return;
        }

        $hasSupplierId = Schema::hasColumn('purified_water_products', 'supplier_id');
        $hasProductName = Schema::hasColumn('purified_water_products', 'product_name');
        $hasDisplayOrder = Schema::hasColumn('purified_water_products', 'display_order');

        Schema::table('purified_water_products', function (Blueprint $table) use ($hasSupplierId, $hasProductName, $hasDisplayOrder) {
            if ($hasSupplierId) {
                $table->dropConstrainedForeignId('supplier_id');
            }

            if ($hasProductName) {
                $table->dropColumn('product_name');
            }

            if ($hasDisplayOrder) {
                $table->dropColumn('display_order');
            }
        });
    }
};
