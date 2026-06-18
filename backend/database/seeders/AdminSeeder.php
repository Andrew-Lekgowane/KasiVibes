<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(
            ['email' => 'lekgowaneak@gmail.com'],
            [
                'name' => 'Admin',
                'password' => Hash::make('Andrew@52645'),
                'phone' => '+27000000000',
                'role' => User::ROLE_ADMIN,
            ]
        );
    }
}
