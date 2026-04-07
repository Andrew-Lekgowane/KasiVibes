<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            AdminSeeder::class,
            CustomerSeeder::class,
            DriverSeeder::class,
            ExtraCustomersSeeder::class,
            ExtraDriversSeeder::class,
            OrdersSeeder::class,
        ]);
    }
}
