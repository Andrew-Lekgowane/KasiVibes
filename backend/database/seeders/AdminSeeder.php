<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        User::firstOrCreate(
            ['email' => 'admin@water.dev'],
            [
                'name'     => 'Admin',
                'password' => Hash::make('password'),
                'phone'    => '+000000000',
                'role'     => User::ROLE_ADMIN,
            ]
        );
    }
}
