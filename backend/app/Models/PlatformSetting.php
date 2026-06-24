<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class PlatformSetting extends Model
{
    public const PUBLIC_PRICING_CACHE_KEY = 'platform_settings.public_pricing';

    /** Hard fallbacks if the settings row is missing entirely. */
    public const DEFAULT_COMMISSION_PERCENT = 10.00;
    public const DEFAULT_DELIVERY_PRICES = [
        '500'   => 50.00,
        '1000'  => 90.00,
        '2000'  => 170.00,
        '3000'  => 250.00,
        '5000'  => 400.00,
        '10000' => 750.00,
    ];

    /** Default supported tier sizes, in litres. Saved prices can override this list. */
    public const VOLUME_TIERS = [500, 1000, 2000, 3000, 5000, 10000];

    protected $fillable = [
        'platform_fee',         // legacy (kept for back-compat; no longer used in calcs)
        'delivery_prices',
        'commission_percent',
        'payfast_enabled',
        'payfast_disabled_message',
        'customer_payfast_enabled',
        'customer_payfast_disabled_message',
    ];

    protected $casts = [
        'platform_fee'              => 'decimal:2',
        'delivery_prices'           => 'array',
        'commission_percent'        => 'decimal:2',
        'payfast_enabled'           => 'boolean',
        'payfast_disabled_message'  => 'string',
        'customer_payfast_enabled'  => 'boolean',
        'customer_payfast_disabled_message' => 'string',
    ];

    /**
     * Full settings snapshot, built from one database read.
     *
     * @return array{
     *   delivery_prices: array<string, float>,
     *   volume_tiers: int[],
     *   commission_percent: float,
     *   payfast_enabled: bool,
     *   payfast_disabled_message: string,
     *   customer_payfast_enabled: bool,
     *   customer_payfast_disabled_message: string
     * }
     */
    public static function getSnapshot(): array
    {
        $row = static::first();
        $prices = self::normaliseDeliveryPrices($row?->delivery_prices);

        return [
            'delivery_prices' => $prices,
            'volume_tiers' => self::tiersFromPrices($prices),
            'commission_percent' => (float) ($row?->commission_percent ?? self::DEFAULT_COMMISSION_PERCENT),
            'payfast_enabled' => (bool) ($row?->payfast_enabled ?? false),
            'payfast_disabled_message' => $row?->payfast_disabled_message
                ?? 'Online payments are temporarily disabled for maintenance. Please use EFT or try again later.',
            'customer_payfast_enabled' => (bool) ($row?->customer_payfast_enabled ?? false),
            'customer_payfast_disabled_message' => $row?->customer_payfast_disabled_message
                ?? 'Online customer payments are temporarily disabled for maintenance. Please choose pay on delivery.',
        ];
    }

    // ─── Commission percent ──────────────────────────────────────────────────

    /**
     * Current admin cut, as a percentage (e.g. 10.00 for 10%).
     */
    public static function getCommissionPercent(): float
    {
        return (float) (static::first()?->commission_percent ?? self::DEFAULT_COMMISSION_PERCENT);
    }

    /**
     * Persist the commission percent. Creates the settings row if missing.
     */
    public static function setCommissionPercent(float $percent): void
    {
        $row = static::first();
        if ($row) {
            $row->update(['commission_percent' => $percent]);
        } else {
            static::create([
                'commission_percent' => $percent,
                'delivery_prices'    => self::DEFAULT_DELIVERY_PRICES,
            ]);
        }

        self::clearPublicPricingCache();
    }

    public static function isPayfastEnabled(): bool
    {
        return (bool) (static::first()?->payfast_enabled ?? false);
    }

    public static function getPayfastDisabledMessage(): string
    {
        return static::first()?->payfast_disabled_message
            ?? 'Online payments are temporarily disabled for maintenance. Please use EFT or try again later.';
    }

    public static function setPayfastAvailability(bool $enabled, ?string $message = null): void
    {
        $row = static::first();
        $payload = [
            'payfast_enabled' => $enabled,
            'payfast_disabled_message' => $message ?: self::getPayfastDisabledMessage(),
        ];

        if ($row) {
            $row->update($payload);
        } else {
            static::create($payload + [
                'delivery_prices'    => self::DEFAULT_DELIVERY_PRICES,
                'commission_percent' => self::DEFAULT_COMMISSION_PERCENT,
            ]);
        }

        self::clearPublicPricingCache();
    }

    public static function isCustomerPayfastEnabled(): bool
    {
        return (bool) (static::first()?->customer_payfast_enabled ?? false);
    }

    public static function getCustomerPayfastDisabledMessage(): string
    {
        return static::first()?->customer_payfast_disabled_message
            ?? 'Online customer payments are temporarily disabled for maintenance. Please choose pay on delivery.';
    }

    public static function setCustomerPayfastAvailability(bool $enabled, ?string $message = null): void
    {
        $row = static::first();
        $payload = [
            'customer_payfast_enabled' => $enabled,
            'customer_payfast_disabled_message' => $message ?: self::getCustomerPayfastDisabledMessage(),
        ];

        if ($row) {
            $row->update($payload);
        } else {
            static::create($payload + [
                'delivery_prices'    => self::DEFAULT_DELIVERY_PRICES,
                'commission_percent' => self::DEFAULT_COMMISSION_PERCENT,
            ]);
        }

        self::clearPublicPricingCache();
    }

    // ─── Delivery prices ─────────────────────────────────────────────────────

    /**
     * Full price list as ['500' => 50.00, ...]. Always returns at least the
     * configured tiers (missing tiers simply omitted).
     *
     * @return array<string, float>
     */
    public static function getDeliveryPrices(): array
    {
        return self::normaliseDeliveryPrices(static::first()?->delivery_prices);
    }

    /**
     * Current supported litre tiers, derived from the saved price keys.
     *
     * @return int[]
     */
    public static function getVolumeTiers(): array
    {
        return self::tiersFromPrices(self::getDeliveryPrices());
    }

    /**
     * Price for a specific quantity of litres, or null if not configured.
     */
    public static function getPriceFor(int $litres): ?float
    {
        $prices = self::getDeliveryPrices();
        return isset($prices[(string) $litres]) ? (float) $prices[(string) $litres] : null;
    }

    /**
     * Persist the full price list (keys: litre quantities, values: ZAR).
     *
     * @param array<string|int, float|int|string> $prices
     */
    public static function setDeliveryPrices(array $prices): void
    {
        $clean = [];
        foreach ($prices as $tier => $price) {
            if (!is_numeric($tier)) {
                continue;
            }

            $litres = (int) $tier;
            $value = (float) $price;

            if ($litres > 0 && $value >= 0) {
                $clean[(string) $litres] = $value;
            }
        }

        ksort($clean, SORT_NUMERIC);

        $row = static::first();
        if ($row) {
            $row->update(['delivery_prices' => $clean]);
        } else {
            static::create([
                'delivery_prices'    => $clean,
                'commission_percent' => self::DEFAULT_COMMISSION_PERCENT,
            ]);
        }

        self::clearPublicPricingCache();
    }

    // ─── Commission helper ───────────────────────────────────────────────────

    /**
     * Calculate the commission amount for a given order price at the CURRENT
     * global commission percent. Called once, at the moment an order is
     * accepted by a driver — the result is snapshotted on orders.platform_fee.
     */
    public static function commissionFor(float $orderPrice): float
    {
        $percent = self::getCommissionPercent();
        return round($orderPrice * $percent / 100, 2);
    }

    // ─── Deprecated helpers (kept so old callers don't crash mid-deploy) ─────

    /**
     * @deprecated Flat fee is no longer used. Use commissionFor($price) instead.
     */
    public static function getFee(): float
    {
        return (float) (static::first()?->platform_fee ?? 20.00);
    }

    /** @deprecated Use setCommissionPercent. */
    public static function setFee(float $fee): void
    {
        $row = static::first();
        if ($row) {
            $row->update(['platform_fee' => $fee]);
        } else {
            static::create(['platform_fee' => $fee]);
        }

        self::clearPublicPricingCache();
    }

    public static function clearPublicPricingCache(): void
    {
        Cache::forget(self::PUBLIC_PRICING_CACHE_KEY);
    }

    /**
     * @return array<string, float>
     */
    private static function normaliseDeliveryPrices(mixed $raw): array
    {
        if (empty($raw) || !is_array($raw)) {
            return self::DEFAULT_DELIVERY_PRICES;
        }

        $out = [];
        foreach ($raw as $k => $v) {
            $out[(string) $k] = (float) $v;
        }

        return $out ?: self::DEFAULT_DELIVERY_PRICES;
    }

    /**
     * @param array<string, float> $prices
     * @return int[]
     */
    private static function tiersFromPrices(array $prices): array
    {
        $tiers = array_map('intval', array_keys($prices));
        $tiers = array_values(array_unique(array_filter($tiers, static fn(int $tier) => $tier > 0)));
        sort($tiers, SORT_NUMERIC);

        return $tiers ?: self::VOLUME_TIERS;
    }
}
