<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $seededEmails = [
            'admin@water.dev',
            'customer@water.dev',
            'driver@water.dev',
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
        ];

        DB::transaction(function () use ($seededEmails): void {
            $seededUserIds = User::whereIn('email', $seededEmails)->pluck('id');

            if ($seededUserIds->isEmpty()) {
                return;
            }

            DB::table('order_status_logs')
                ->whereIn('changed_by', $seededUserIds)
                ->delete();

            DB::table('orders')
                ->whereIn('customer_id', $seededUserIds)
                ->orWhereIn('driver_id', $seededUserIds)
                ->delete();

            User::whereIn('id', $seededUserIds)->delete();
        });

        $this->call([
            AdminAccessSeeder::class,
            AdminSeeder::class,
            MarketplaceSeeder::class,
        ]);
    }
}
