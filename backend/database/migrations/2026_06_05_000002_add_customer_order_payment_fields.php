<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'customer_payfast_enabled')) {
                $table->boolean('customer_payfast_enabled')->default(false)->after('payfast_disabled_message');
            }
            if (!Schema::hasColumn('platform_settings', 'customer_payfast_disabled_message')) {
                $table->string('customer_payfast_disabled_message', 255)
                    ->default('Online customer payments are temporarily disabled for maintenance. Please choose pay on delivery.')
                    ->after('customer_payfast_enabled');
            }
        });

        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'payment_method')) {
                $table->string('payment_method', 30)->default('pay_on_delivery')->after('items');
            }
            if (!Schema::hasColumn('orders', 'payment_status')) {
                $table->string('payment_status', 30)->default('unpaid')->after('payment_method');
            }
            if (!Schema::hasColumn('orders', 'payment_reference')) {
                $table->string('payment_reference', 80)->nullable()->index()->after('payment_status');
            }
            if (!Schema::hasColumn('orders', 'payment_provider_reference')) {
                $table->string('payment_provider_reference', 120)->nullable()->after('payment_reference');
            }
            if (!Schema::hasColumn('orders', 'payment_provider_payload')) {
                $table->json('payment_provider_payload')->nullable()->after('payment_provider_reference');
            }
            if (!Schema::hasColumn('orders', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('payment_provider_payload');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            foreach ([
                'paid_at',
                'payment_provider_payload',
                'payment_provider_reference',
                'payment_reference',
                'payment_status',
                'payment_method',
            ] as $column) {
                if (Schema::hasColumn('orders', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('platform_settings', function (Blueprint $table) {
            foreach (['customer_payfast_disabled_message', 'customer_payfast_enabled'] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
