<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::whereIn('email', [
            'admin@water.dev',
            'thabo@water.dev',
            'naledi@water.dev',
            'sipho@water.dev',
            'zanele@water.dev',
            'lebo@water.dev',
            'kagiso@water.dev',
            'bongani@water.dev',
            'ayanda@water.dev',
            'nompumelelo@water.dev',
            'tshepo@water.dev',
        ])->delete();

        $this->call([
            AdminSeeder::class,
            CustomerSeeder::class,
            DriverSeeder::class,
        ]);
    }
}
