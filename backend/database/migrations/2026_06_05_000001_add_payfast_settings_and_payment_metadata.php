<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('platform_settings', function (Blueprint $table) {
            if (!Schema::hasColumn('platform_settings', 'payfast_enabled')) {
                $table->boolean('payfast_enabled')->default(false)->after('commission_percent');
            }
            if (!Schema::hasColumn('platform_settings', 'payfast_disabled_message')) {
                $table->string('payfast_disabled_message', 255)
                    ->default('Online payments are temporarily disabled for maintenance. Please use EFT or try again later.')
                    ->after('payfast_enabled');
            }
        });

        Schema::table('driver_payments', function (Blueprint $table) {
            if (!Schema::hasColumn('driver_payments', 'payment_method')) {
                $table->string('payment_method', 30)->default('manual')->after('amount');
            }
            if (!Schema::hasColumn('driver_payments', 'external_reference')) {
                $table->string('external_reference', 80)->nullable()->index()->after('payment_method');
            }
            if (!Schema::hasColumn('driver_payments', 'provider_reference')) {
                $table->string('provider_reference', 120)->nullable()->after('external_reference');
            }
            if (!Schema::hasColumn('driver_payments', 'provider_payload')) {
                $table->json('provider_payload')->nullable()->after('provider_reference');
            }
            if (!Schema::hasColumn('driver_payments', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('reviewed_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('driver_payments', function (Blueprint $table) {
            foreach (['paid_at', 'provider_payload', 'provider_reference', 'external_reference', 'payment_method'] as $column) {
                if (Schema::hasColumn('driver_payments', $column)) {
                    $table->dropColumn($column);
                }
            }
        });

        Schema::table('platform_settings', function (Blueprint $table) {
            foreach (['payfast_disabled_message', 'payfast_enabled'] as $column) {
                if (Schema::hasColumn('platform_settings', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
