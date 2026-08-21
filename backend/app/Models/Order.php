<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Order extends Model
{
    use HasFactory;

    protected $fillable = [
        'customer_id',
        'supplier_id',
        'store_id',
        'checkout_reference',
        'stock_restored_at',
        'price_list_category_id',
        'price_list_category_name',
        'driver_id',
        'water_type',
        'quantity_liters',
        'delivery_type',
        'fulfillment_method',
        'scheduled_at',
        'status',
        'address',
        'lat',
        'lng',
        'notes',
        'platform_fee',
        'subtotal',
        'delivery_fee',
        'tax_total',
        'discount_total',
        'total',
        'price',
        'items',
        'payment_method',
        'payment_status',
        'payment_reference',
        'payment_provider_reference',
        'payment_provider_payload',
        'paid_at',
        'customer_delivery_confirmed_at',
        'driver_delivery_confirmed_at',
    ];

    protected $appends = [
        'navigation_url',
    ];

    protected $casts = [
        'lat' => 'decimal:7',
        'lng' => 'decimal:7',
        'scheduled_at' => 'datetime',
        'stock_restored_at' => 'datetime',
        'platform_fee' => 'decimal:2',
        'subtotal' => 'decimal:2',
        'delivery_fee' => 'decimal:2',
        'tax_total' => 'decimal:2',
        'discount_total' => 'decimal:2',
        'total' => 'decimal:2',
        'price' => 'decimal:2',
        'items' => 'array',
        'payment_provider_payload' => 'array',
        'paid_at' => 'datetime',
        'customer_delivery_confirmed_at' => 'datetime',
        'driver_delivery_confirmed_at' => 'datetime',
    ];

    // Status constants
    const STATUS_PENDING = 'pending';

    const STATUS_ACCEPTED = 'accepted';

    const STATUS_PREPARING = 'preparing';

    const STATUS_READY = 'ready';

    const STATUS_IN_PROGRESS = 'in_progress';

    const STATUS_DELIVERED = 'delivered';

    const STATUS_CANCELLED = 'cancelled';

    // Delivery type constants
    const TYPE_ASAP = 'asap';

    const TYPE_SCHEDULED = 'scheduled';

    const WATER_TYPE_CLEAN_DRINKABLE = 'clean_drinkable_water';

    const WATER_TYPE_PURIFIED = 'purified_water';

    const ORDER_TYPE_MARKETPLACE = 'marketplace';

    const PAYMENT_METHOD_DELIVERY = 'pay_on_delivery';

    const PAYMENT_METHOD_PAYFAST = 'payfast';

    const PAYMENT_STATUS_UNPAID = 'unpaid';

    const PAYMENT_STATUS_PENDING = 'pending';

    const PAYMENT_STATUS_PAID = 'paid';

    const PAYMENT_STATUS_FAILED = 'failed';

    public function customer()
    {
        return $this->belongsTo(User::class, 'customer_id');
    }

    public function driver()
    {
        return $this->belongsTo(User::class, 'driver_id');
    }

    public function supplier()
    {
        return $this->belongsTo(Supplier::class);
    }

    public function store()
    {
        return $this->belongsTo(Store::class);
    }

    public function orderItems()
    {
        return $this->hasMany(OrderItem::class);
    }

    public function reviews()
    {
        return $this->hasMany(Review::class);
    }

    public function priceListCategory()
    {
        return $this->belongsTo(PriceListCategory::class, 'price_list_category_id');
    }

    public function statusLogs()
    {
        return $this->hasMany(OrderStatusLog::class)->orderBy('created_at', 'desc');
    }

    public function activeDriverLocation()
    {
        return $this->hasOne(ActiveDriverLocation::class);
    }

    public function scopePending($query)
    {
        return $query->where('status', self::STATUS_PENDING);
    }

    public function getNavigationUrlAttribute(): ?string
    {
        if ($this->lat === null || $this->lng === null) {
            return null;
        }

        return sprintf('https://www.google.com/maps?q=%s,%s', $this->lat, $this->lng);
    }
}
