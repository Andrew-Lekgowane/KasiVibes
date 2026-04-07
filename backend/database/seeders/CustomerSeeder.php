<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class CustomerSeeder extends Seeder
{
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'customer@water.dev'],
            [
                'name'     => 'Jane Customer',
                'password' => Hash::make('password'),
                'phone'    => '+27711234567',
                'role'     => User::ROLE_CUSTOMER,
            ]
        );
    }
}
