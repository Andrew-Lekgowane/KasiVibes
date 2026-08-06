<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('purified_water_products', function (Blueprint $table) {
            $table->id();
            $table->string('brand_name');
            $table->string('water_size', 40);
            $table->decimal('selling_price', 10, 2);
            $table->string('image_path')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index('is_active');
            $table->index(['brand_name', 'water_size']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purified_water_products');
    }
};
