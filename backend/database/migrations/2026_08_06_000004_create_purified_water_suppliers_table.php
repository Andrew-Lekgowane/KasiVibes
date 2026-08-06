<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('purified_water_suppliers')) {
            return;
        }

        Schema::create('purified_water_suppliers', function (Blueprint $table) {
            $table->id();
            $table->string('supplier_name', 160);
            $table->string('logo_path')->nullable();
            $table->text('description')->nullable();
            $table->string('contact_number', 40)->nullable();
            $table->string('email', 160)->nullable();
            $table->text('physical_address')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index('is_active');
            $table->index('supplier_name');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purified_water_suppliers');
    }
};
