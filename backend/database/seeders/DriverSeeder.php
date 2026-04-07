<?php

namespace Database\Seeders;

use App\Models\DriverProfile;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DriverSeeder extends Seeder
{
    public function run(): void
    {
        $driver = User::firstOrCreate(
            ['email' => 'driver@water.dev'],
            [
                'name'     => 'John Driver',
                'password' => Hash::make('password'),
                'phone'    => '+27729876543',
                'role'     => User::ROLE_DRIVER,
            ]
        );

        DriverProfile::firstOrCreate(
            ['user_id' => $driver->id],
            [
                'vehicle_plate'           => 'ABC 123 GP',
                'vehicle_capacity_liters' => 5000,
                'is_approved'             => true,
            ]
        );
    }
}
