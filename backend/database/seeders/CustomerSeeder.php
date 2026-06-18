<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class CustomerSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'customer@water.dev'],
            [
                'name' => 'Jane Customer',
                'password' => Hash::make('password'),
                'phone' => '+27711234567',
                'default_location_name' => 'Praktiseer',
                'role' => User::ROLE_CUSTOMER,
            ]
        );
    }
}
