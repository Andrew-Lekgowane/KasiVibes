<?php

namespace Database\Seeders;

use App\Models\DriverProfile;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class ExtraDriversSeeder extends Seeder
{
    public function run(): void
    {
        $drivers = [
            [
                'name'     => 'Kagiso Modise',
                'email'    => 'kagiso@water.dev',
                'phone'    => '+27729000001',
                'plate'    => 'DEF 456 GP',
                'capacity' => 3000,
                'approved' => true,
            ],
            [
                'name'     => 'Bongani Zulu',
                'email'    => 'bongani@water.dev',
                'phone'    => '+27729000002',
                'plate'    => 'GHI 789 GP',
                'capacity' => 8000,
                'approved' => true,
            ],
            [
                'name'     => 'Ayanda Mthembu',
                'email'    => 'ayanda@water.dev',
                'phone'    => '+27729000003',
                'plate'    => 'JKL 012 WC',
                'capacity' => 5000,
                'approved' => true,
            ],
            [
                'name'     => 'Nompumelelo Ndlovu',
                'email'    => 'nompumelelo@water.dev',
                'phone'    => '+27729000004',
                'plate'    => 'MNO 345 KZN',
                'capacity' => 2000,
                'approved' => false, // pending approval
            ],
            [
                'name'     => 'Tshepo Mahlangu',
                'email'    => 'tshepo@water.dev',
                'phone'    => '+27729000005',
                'plate'    => 'PQR 678 GP',
                'capacity' => 6000,
                'approved' => false, // pending approval
            ],
        ];

        foreach ($drivers as $data) {
            $user = User::firstOrCreate(
                ['email' => $data['email']],
                [
                    'name'     => $data['name'],
                    'password' => Hash::make('password'),
                    'phone'    => $data['phone'],
                    'role'     => User::ROLE_DRIVER,
                ]
            );

            DriverProfile::firstOrCreate(
                ['user_id' => $user->id],
                [
                    'vehicle_plate'           => $data['plate'],
                    'vehicle_capacity_liters' => $data['capacity'],
                    'is_approved'             => $data['approved'],
                ]
            );
        }
    }
}
