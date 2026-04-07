<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class ExtraCustomersSeeder extends Seeder
{
    public function run(): void
    {
        $customers = [
            ['name' => 'Thabo Mokoena',   'email' => 'thabo@water.dev',   'phone' => '+27711000001'],
            ['name' => 'Naledi Dlamini',  'email' => 'naledi@water.dev',  'phone' => '+27711000002'],
            ['name' => 'Sipho Nkosi',     'email' => 'sipho@water.dev',   'phone' => '+27711000003'],
            ['name' => 'Zanele Khumalo',  'email' => 'zanele@water.dev',  'phone' => '+27711000004'],
            ['name' => 'Lebo Sithole',    'email' => 'lebo@water.dev',    'phone' => '+27711000005'],
        ];

        foreach ($customers as $data) {
            User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name'     => $data['name'],
                    'password' => Hash::make('password'),
                    'phone'    => $data['phone'],
                    'role'     => User::ROLE_CUSTOMER,
                ]
            );
        }
    }
}
