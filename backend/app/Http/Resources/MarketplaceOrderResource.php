<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MarketplaceOrderResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'customer_id' => $this->customer_id,
            'supplier_id' => $this->supplier_id,
            'store_id' => $this->store_id,
            'checkout_reference' => $this->checkout_reference,
            'stock_restored_at' => $this->stock_restored_at,
            'driver_id' => $this->driver_id,
            'status' => $this->status,
            'delivery_type' => $this->delivery_type,
            'fulfillment_method' => $this->fulfillment_method,
            'scheduled_at' => $this->scheduled_at,
            'delivery_address' => $this->address,
            'latitude' => $this->lat !== null ? (float) $this->lat : null,
            'longitude' => $this->lng !== null ? (float) $this->lng : null,
            'notes' => $this->notes,
            'subtotal' => (float) $this->subtotal,
            'delivery_fee' => (float) $this->delivery_fee,
            'platform_commission' => (float) ($this->platform_fee ?? 0),
            'tax_total' => (float) $this->tax_total,
            'discount_total' => (float) $this->discount_total,
            'total' => (float) $this->total,
            'payment_method' => $this->payment_method,
            'payment_status' => $this->payment_status,
            'items' => OrderItemResource::collection($this->whenLoaded('orderItems')),
            'store' => new StoreResource($this->whenLoaded('store')),
            'supplier' => new SupplierResource($this->whenLoaded('supplier')),
            'driver' => $this->whenLoaded('driver'),
            'customer' => $this->when(
                $this->relationLoaded('customer') && $this->customer,
                fn () => [
                    'id' => $this->customer->id,
                    'name' => $this->customer->name,
                    'phone' => $this->customer->phone,
                ],
            ),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
