<?php

use App\Models\PriceListCategory;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('price_list_categories', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique();
            $table->timestamps();
        });

        Schema::create('prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('price_list_category_id')->constrained('price_list_categories')->cascadeOnDelete();
            $table->string('quantity');
            $table->unsignedInteger('quantity_liters')->nullable();
            $table->decimal('price', 10, 2);
            $table->timestamps();

            $table->unique(['price_list_category_id', 'quantity']);
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('price_list_category_id')
                ->nullable()
                ->after('customer_id')
                ->constrained('price_list_categories')
                ->nullOnDelete();
            $table->string('price_list_category_name')->nullable()->after('price_list_category_id');
        });

        $now = now();
        foreach (PriceListCategory::DEFAULT_GROUPS as $group) {
            $categoryId = DB::table('price_list_categories')->insertGetId([
                'name' => $group['name'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            foreach ($group['prices'] as $price) {
                DB::table('prices')->insert([
                    'price_list_category_id' => $categoryId,
                    'quantity' => $price['quantity'],
                    'quantity_liters' => $price['quantity_liters'],
                    'price' => $price['price'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'price_list_category_id')) {
                $table->dropConstrainedForeignId('price_list_category_id');
            }
            if (Schema::hasColumn('orders', 'price_list_category_name')) {
                $table->dropColumn('price_list_category_name');
            }
        });

        Schema::dropIfExists('prices');
        Schema::dropIfExists('price_list_categories');
    }
};
