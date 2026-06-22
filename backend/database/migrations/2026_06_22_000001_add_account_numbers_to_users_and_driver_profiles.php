<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('customer_number', 32)->nullable()->unique()->after('role');
        });

        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->string('driver_number', 32)->nullable()->unique()->after('user_id');
        });

        DB::table('users')
            ->where('role', 'customer')
            ->whereNull('customer_number')
            ->orderBy('id')
            ->get(['id'])
            ->each(function ($user): void {
                DB::table('users')
                    ->where('id', $user->id)
                    ->update(['customer_number' => sprintf('WD-C-%06d', $user->id)]);
            });

        DB::table('driver_profiles')
            ->join('users', 'users.id', '=', 'driver_profiles.user_id')
            ->where('users.role', 'driver')
            ->whereNull('driver_profiles.driver_number')
            ->orderBy('driver_profiles.user_id')
            ->get(['driver_profiles.id', 'driver_profiles.user_id'])
            ->each(function ($profile): void {
                DB::table('driver_profiles')
                    ->where('id', $profile->id)
                    ->update(['driver_number' => sprintf('WD-D-%06d', $profile->user_id)]);
            });
    }

    public function down(): void
    {
        Schema::table('driver_profiles', function (Blueprint $table) {
            $table->dropUnique(['driver_number']);
            $table->dropColumn('driver_number');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['customer_number']);
            $table->dropColumn('customer_number');
        });
    }
};
