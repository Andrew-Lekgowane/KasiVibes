<?php

namespace Database\Seeders;

use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Database\Seeder;

class OrdersSeeder extends Seeder
{
    public function run(): void
    {
        $customers = User::where('role', User::ROLE_CUSTOMER)->get();
        $drivers   = User::where('role', User::ROLE_DRIVER)
            ->whereHas('driverProfile', fn($q) => $q->where('is_approved', true))
            ->get();

        if ($customers->isEmpty()) {
            $this->command->warn('No customers found — run CustomerSeeder first.');
            return;
        }

        $addresses = [
            ['address' => '12 Sandton Drive, Sandton, Johannesburg',      'lat' => -26.1076, 'lng' => 28.0567],
            ['address' => '45 Long Street, Cape Town City Bowl',           'lat' => -33.9249, 'lng' => 18.4241],
            ['address' => '7 Florida Road, Morningside, Durban',           'lat' => -29.8409, 'lng' => 31.0073],
            ['address' => '23 Church Street, Hatfield, Pretoria',          'lat' => -25.7537, 'lng' => 28.2293],
            ['address' => '89 Commissioner Street, Johannesburg CBD',      'lat' => -26.2041, 'lng' => 28.0473],
            ['address' => '3 Riebeeck Street, Cape Town CBD',              'lat' => -33.9176, 'lng' => 18.4260],
            ['address' => '56 Umhlanga Rocks Drive, Umhlanga, Durban',     'lat' => -29.7280, 'lng' => 31.0762],
            ['address' => '14 Lynnwood Road, Menlo Park, Pretoria',        'lat' => -25.7694, 'lng' => 28.2667],
            ['address' => '31 Oxford Road, Rosebank, Johannesburg',        'lat' => -26.1460, 'lng' => 28.0419],
            ['address' => '67 Stellenbosch Road, Bellville, Cape Town',    'lat' => -33.8991, 'lng' => 18.6301],
        ];

        $orders = [
            // Delivered (3)
            [
                'status'           => Order::STATUS_DELIVERED,
                'quantity_liters'  => 1000,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => 'Please call on arrival.',
                'days_ago'         => 10,
                'has_driver'       => true,
            ],
            [
                'status'           => Order::STATUS_DELIVERED,
                'quantity_liters'  => 2500,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => null,
                'days_ago'         => 7,
                'has_driver'       => true,
            ],
            [
                'status'           => Order::STATUS_DELIVERED,
                'quantity_liters'  => 5000,
                'delivery_type'    => Order::TYPE_SCHEDULED,
                'notes'            => 'Gate code is 1234.',
                'days_ago'         => 4,
                'has_driver'       => true,
            ],

            // In progress (2)
            [
                'status'           => Order::STATUS_IN_PROGRESS,
                'quantity_liters'  => 3000,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => null,
                'days_ago'         => 0,
                'has_driver'       => true,
            ],
            [
                'status'           => Order::STATUS_IN_PROGRESS,
                'quantity_liters'  => 1500,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => 'Urgent — tank is empty.',
                'days_ago'         => 0,
                'has_driver'       => true,
            ],

            // Accepted but not yet started (2)
            [
                'status'           => Order::STATUS_ACCEPTED,
                'quantity_liters'  => 4000,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => null,
                'days_ago'         => 0,
                'has_driver'       => true,
            ],
            [
                'status'           => Order::STATUS_ACCEPTED,
                'quantity_liters'  => 2000,
                'delivery_type'    => Order::TYPE_SCHEDULED,
                'notes'            => 'Deliver between 8am and 12pm.',
                'days_ago'         => 0,
                'has_driver'       => true,
            ],

            // Pending — not yet accepted by any driver (3)
            [
                'status'           => Order::STATUS_PENDING,
                'quantity_liters'  => 500,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => null,
                'days_ago'         => 0,
                'has_driver'       => false,
            ],
            [
                'status'           => Order::STATUS_PENDING,
                'quantity_liters'  => 8000,
                'delivery_type'    => Order::TYPE_ASAP,
                'notes'            => 'Large tank — need a big truck.',
                'days_ago'         => 0,
                'has_driver'       => false,
            ],
            [
                'status'           => Order::STATUS_PENDING,
                'quantity_liters'  => 1000,
                'delivery_type'    => Order::TYPE_SCHEDULED,
                'notes'            => null,
                'days_ago'         => 0,
                'has_driver'       => false,
            ],
        ];

        foreach ($orders as $i => $spec) {
            $customer = $customers->get($i % $customers->count())
                ?? $customers->first();

            $driver = ($spec['has_driver'] && $drivers->isNotEmpty())
                ? $drivers->get($i % $drivers->count())
                : null;

            $addr = $addresses[$i % count($addresses)];

            $createdAt = now()->subDays($spec['days_ago'])->subHours(rand(0, 23));

            $order = Order::create([
                'customer_id'      => $customer->id,
                'driver_id'        => $driver?->id,
                'quantity_liters'  => $spec['quantity_liters'],
                'delivery_type'    => $spec['delivery_type'],
                'scheduled_at'     => $spec['delivery_type'] === Order::TYPE_SCHEDULED
                    ? $createdAt->copy()->addHours(rand(2, 48))
                    : null,
                'status'           => $spec['status'],
                'address'          => $addr['address'],
                'lat'              => $addr['lat'],
                'lng'              => $addr['lng'],
                'notes'            => $spec['notes'],
                'created_at'       => $createdAt,
                'updated_at'       => $createdAt,
            ]);

            // Add status log entries to reflect history
            $changedBy = $driver?->id ?? $customer->id;

            $this->log($order->id, Order::STATUS_PENDING, $customer->id, 'Order placed', $createdAt);

            if (in_array($spec['status'], [
                Order::STATUS_ACCEPTED,
                Order::STATUS_IN_PROGRESS,
                Order::STATUS_DELIVERED,
            ]) && $driver) {
                $this->log($order->id, Order::STATUS_ACCEPTED, $driver->id, 'Driver accepted order', $createdAt->copy()->addMinutes(rand(5, 30)));
            }

            if (in_array($spec['status'], [
                Order::STATUS_IN_PROGRESS,
                Order::STATUS_DELIVERED,
            ]) && $driver) {
                $this->log($order->id, Order::STATUS_IN_PROGRESS, $driver->id, 'Delivery started', $createdAt->copy()->addMinutes(rand(30, 90)));
            }

            if ($spec['status'] === Order::STATUS_DELIVERED && $driver) {
                $this->log($order->id, Order::STATUS_DELIVERED, $driver->id, 'Order delivered', $createdAt->copy()->addHours(rand(1, 4)));
            }
        }

        $this->command->info('Seeded ' . count($orders) . ' orders.');
    }

    private function log(int $orderId, string $status, int $changedBy, string $note, \Carbon\Carbon $at): void
    {
        \Illuminate\Support\Facades\DB::table('order_status_logs')->insert([
            'order_id'   => $orderId,
            'status'     => $status,
            'changed_by' => $changedBy,
            'note'       => $note,
            'created_at' => $at,
        ]);
    }
}
