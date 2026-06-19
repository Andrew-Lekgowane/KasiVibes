<?php

namespace Database\Seeders;

use App\Models\User;
use App\Support\AdminPermissions;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => 'lekgowaneak@gmail.com'],
            [
                'name' => 'Admin',
                'password' => Hash::make('Andrew@52645555'),
                'phone' => '+27000000000',
                'role' => User::ROLE_ADMIN,
            ]
        );

        $admin->syncRoles([AdminPermissions::ROLE_SUPER_ADMIN]);
    }
}
