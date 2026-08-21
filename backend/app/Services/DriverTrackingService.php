<?php

namespace App\Services;

use App\Models\ActiveDriverLocation;
use App\Models\Order;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Throwable;

class DriverTrackingService
{
    /**
     * @return array<string, mixed>
     */
    public function updateDriverLocation(User $driver, int $orderId, float $latitude, float $longitude): array
    {
        if (!$driver->isDriver()) {
            throw new AuthorizationException('Only drivers can update delivery location.');
        }

        $order = Order::query()
            ->with(['customer', 'driver'])
            ->where('id', $orderId)
            ->where('driver_id', $driver->id)
            ->first();

        if (!$order) {
            throw new AuthorizationException('You can only update location for orders assigned to you.');
        }

        if (!$this->isTrackableStatus($order->status)) {
            $this->stopTrackingOrder($order);

            throw ValidationException::withMessages([
                'order_id' => ['This order is not actively trackable.'],
            ]);
        }

        if ($order->lat === null || $order->lng === null) {
            throw ValidationException::withMessages([
                'order_id' => ['This order does not have customer delivery coordinates.'],
            ]);
        }

        ActiveDriverLocation::query()->updateOrCreate(
            ['order_id' => $order->id],
            [
                'driver_id' => $driver->id,
                'latitude' => $latitude,
                'longitude' => $longitude,
            ],
        );

        $driver->driverProfile?->update([
            'current_lat' => $latitude,
            'current_lng' => $longitude,
        ]);

        $this->logStage('driver_location.updated', [
            'driver_id' => $driver->id,
            'order_id' => $order->id,
        ]);

        return [
            'message' => 'Driver location updated.',
            'tracking' => $this->trackingPayload($order->refresh()->load(['customer', 'driver'])),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function trackingForViewer(Order $order, User $viewer): array
    {
        if (!$this->viewerCanTrack($order, $viewer)) {
            throw new AuthorizationException('You do not have access to tracking for this order.');
        }

        if (!$this->isTrackableStatus($order->status)) {
            $this->stopTrackingOrder($order);
        }

        return $this->trackingPayload($order->load(['customer', 'driver']));
    }

    public function stopTrackingOrder(Order $order): void
    {
        ActiveDriverLocation::query()
            ->where('order_id', $order->id)
            ->delete();
    }

    public function stopTrackingDriverOrder(User $driver, Order $order): void
    {
        ActiveDriverLocation::query()
            ->where('driver_id', $driver->id)
            ->where('order_id', $order->id)
            ->delete();
    }

    private function viewerCanTrack(Order $order, User $viewer): bool
    {
        if ($viewer->isCustomer() && $order->customer_id === $viewer->id) {
            return true;
        }

        if ($viewer->isAdmin() && $viewer->admin_type === 'Super Admin') {
            return true;
        }

        return $viewer->isDriver() && $order->driver_id === $viewer->id;
    }

    private function isTrackableStatus(string $status): bool
    {
        return $status === Order::STATUS_IN_PROGRESS;
    }

    /**
     * @return array<string, mixed>
     */
    private function trackingPayload(Order $order): array
    {
        $location = ActiveDriverLocation::query()
            ->with('driver')
            ->where('order_id', $order->id)
            ->first();

        $isTrackable = $this->isTrackableStatus($order->status);
        $customerLatitude = $order->lat !== null ? (float) $order->lat : null;
        $customerLongitude = $order->lng !== null ? (float) $order->lng : null;

        $route = null;
        if ($isTrackable && $location && $customerLatitude !== null && $customerLongitude !== null) {
            $route = $this->routeEstimate(
                (float) $location->latitude,
                (float) $location->longitude,
                $customerLatitude,
                $customerLongitude,
            );
        }

        return [
            'order_id' => $order->id,
            'status' => $order->status,
            'is_tracking_active' => $isTrackable,
            'next_refresh_seconds' => (int) config('tracking.location.update_interval_seconds', 15),
            'driver' => $order->driver ? [
                'id' => $order->driver->id,
                'name' => $order->driver->name,
                'phone' => $order->driver->phone,
            ] : null,
            'driver_location' => $location ? [
                'latitude' => (float) $location->latitude,
                'longitude' => (float) $location->longitude,
                'updated_at' => $location->updated_at?->toIso8601String(),
                'is_stale' => $location->updated_at
                    ? $location->updated_at->lt(now()->subMinutes((int) config('tracking.location.stale_after_minutes', 2)))
                    : true,
            ] : null,
            'customer_location' => [
                'latitude' => $customerLatitude,
                'longitude' => $customerLongitude,
                'address' => $order->address,
            ],
            'eta' => $route ? [
                'seconds' => $route['duration_seconds'],
                'minutes' => (int) max(1, ceil($route['duration_seconds'] / 60)),
                'text' => $this->formatEta($route['duration_seconds']),
                'source' => $route['source'],
            ] : null,
            'distance' => $route ? [
                'meters' => $route['distance_meters'],
                'kilometers' => round($route['distance_meters'] / 1000, 2),
                'text' => $this->formatDistance($route['distance_meters']),
                'source' => $route['source'],
            ] : null,
        ];
    }

    /**
     * @return array{distance_meters: float, duration_seconds: float, source: string}
     */
    private function routeEstimate(float $driverLat, float $driverLng, float $customerLat, float $customerLng): array
    {
        try {
            $baseUrl = rtrim((string) config('tracking.osrm.base_url'), '/');
            $response = Http::timeout((int) config('tracking.osrm.timeout_seconds', 4))
                ->get($baseUrl . "/route/v1/driving/{$driverLng},{$driverLat};{$customerLng},{$customerLat}", [
                    'overview' => 'false',
                    'alternatives' => 'false',
                    'steps' => 'false',
                ]);

            if ($response->successful()) {
                $route = $response->json('routes.0');
                if (is_array($route) && isset($route['distance'], $route['duration'])) {
                    return [
                        'distance_meters' => (float) $route['distance'],
                        'duration_seconds' => (float) $route['duration'],
                        'source' => 'osrm',
                    ];
                }
            }

            Log::warning('OSRM tracking estimate failed.', [
                'status' => $response->status(),
                'body' => $response->body(),
            ]);
        } catch (Throwable $e) {
            Log::warning('OSRM tracking estimate threw an exception.', [
                'exception' => $e,
            ]);
        }

        return $this->fallbackEstimate($driverLat, $driverLng, $customerLat, $customerLng);
    }

    /**
     * @return array{distance_meters: float, duration_seconds: float, source: string}
     */
    private function fallbackEstimate(float $driverLat, float $driverLng, float $customerLat, float $customerLng): array
    {
        $distanceMeters = $this->haversineMeters($driverLat, $driverLng, $customerLat, $customerLng);
        $speedKmh = max(5.0, (float) config('tracking.fallback.average_speed_kmh', 35));

        return [
            'distance_meters' => $distanceMeters,
            'duration_seconds' => ($distanceMeters / 1000) / $speedKmh * 3600,
            'source' => 'fallback',
        ];
    }

    private function haversineMeters(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $earthRadius = 6371000;
        $latDelta = deg2rad($lat2 - $lat1);
        $lngDelta = deg2rad($lng2 - $lng1);
        $a = sin($latDelta / 2) ** 2
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($lngDelta / 2) ** 2;

        return $earthRadius * 2 * atan2(sqrt($a), sqrt(1 - $a));
    }

    private function formatEta(float $seconds): string
    {
        $minutes = (int) max(1, ceil($seconds / 60));

        if ($minutes < 60) {
            return $minutes . ' minute' . ($minutes === 1 ? '' : 's') . ' away';
        }

        $hours = intdiv($minutes, 60);
        $remainingMinutes = $minutes % 60;

        return trim($hours . 'h ' . ($remainingMinutes > 0 ? $remainingMinutes . 'm' : '') . ' away');
    }

    private function formatDistance(float $meters): string
    {
        if ($meters < 1000) {
            return round($meters) . ' m remaining';
        }

        return number_format($meters / 1000, 1) . ' km remaining';
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function logStage(string $stage, array $context = []): void
    {
        Log::info('Driver tracking: ' . $stage, $context);
    }
}
