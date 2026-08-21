<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'lat') && Schema::hasColumn('orders', 'lng')) {
                $table->decimal('lat', 10, 7)->nullable()->change();
                $table->decimal('lng', 10, 7)->nullable()->change();
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'default_latitude')) {
                $table->decimal('default_latitude', 10, 7)->nullable()->after('role');
            }
            if (! Schema::hasColumn('users', 'default_longitude')) {
                $table->decimal('default_longitude', 10, 7)->nullable()->after('default_latitude');
            }
            if (! Schema::hasColumn('users', 'saved_locations')) {
                $table->json('saved_locations')->nullable()->after('default_longitude');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'lat') && Schema::hasColumn('orders', 'lng')) {
                $table->decimal('lat', 10, 7)->nullable(false)->change();
                $table->decimal('lng', 10, 7)->nullable(false)->change();
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'saved_locations')) {
                $table->dropColumn('saved_locations');
            }
            if (Schema::hasColumn('users', 'default_longitude')) {
                $table->dropColumn('default_longitude');
            }
            if (Schema::hasColumn('users', 'default_latitude')) {
                $table->dropColumn('default_latitude');
            }
        });
    }
};
