<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('customer_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('driver_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('quantity_liters');
            $table->enum('delivery_type', ['asap', 'scheduled'])->default('asap');
            $table->timestamp('scheduled_at')->nullable();
            $table->enum('status', [
                'pending',
                'accepted',
                'in_progress',
                'delivered',
                'cancelled',
            ])->default('pending');
            $table->text('address');
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->text('notes')->nullable();
            $table->timestamps();

            // Indexes for common queries
            $table->index('status');
            $table->index('customer_id');
            $table->index('driver_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
