<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->foreignId('supplier_id')->nullable()->after('customer_id')->constrained()->nullOnDelete();
            $table->foreignId('store_id')->nullable()->after('supplier_id')->constrained()->nullOnDelete();
            $table->string('fulfillment_method', 32)->default('request_driver')->after('delivery_type');
            $table->decimal('subtotal', 12, 2)->default(0)->after('platform_fee');
            $table->decimal('delivery_fee', 12, 2)->default(0)->after('subtotal');
            $table->decimal('tax_total', 12, 2)->default(0)->after('delivery_fee');
            $table->decimal('discount_total', 12, 2)->default(0)->after('tax_total');
            $table->decimal('total', 12, 2)->default(0)->after('discount_total');
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained()->nullOnDelete();
            $table->string('product_name', 180);
            $table->string('sku', 80)->nullable();
            $table->unsignedInteger('quantity');
            $table->decimal('unit_price', 12, 2);
            $table->decimal('subtotal', 12, 2);
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['order_id', 'product_id']);
        });

        DB::table('orders')->orderBy('id')->chunkById(100, function ($orders): void {
            foreach ($orders as $order) {
                $price = round((float) ($order->price ?? 0), 2);

                DB::table('orders')->where('id', $order->id)->update([
                    'subtotal' => $price,
                    'total' => $price,
                ]);

                $items = json_decode((string) ($order->items ?? '[]'), true);
                if (! is_array($items)) {
                    continue;
                }

                foreach ($items as $item) {
                    $quantity = max(1, (int) ($item['quantity'] ?? 1));
                    $lineTotal = round((float) ($item['price'] ?? 0), 2);
                    $unitPrice = isset($item['unit_price'])
                        ? round((float) $item['unit_price'], 2)
                        : round($lineTotal / $quantity, 2);

                    DB::table('order_items')->insert([
                        'order_id' => $order->id,
                        'product_id' => null,
                        'product_name' => (string) ($item['product_name'] ?? $item['quantity_label'] ?? 'Legacy water item'),
                        'sku' => null,
                        'quantity' => $quantity,
                        'unit_price' => $unitPrice,
                        'subtotal' => $lineTotal,
                        'metadata' => json_encode($item, JSON_UNESCAPED_SLASHES),
                        'created_at' => $order->created_at,
                        'updated_at' => $order->updated_at,
                    ]);
                }
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');

        Schema::table('orders', function (Blueprint $table) {
            $table->dropConstrainedForeignId('store_id');
            $table->dropConstrainedForeignId('supplier_id');
            $table->dropColumn([
                'fulfillment_method',
                'subtotal',
                'delivery_fee',
                'tax_total',
                'discount_total',
                'total',
            ]);
        });
    }
};
