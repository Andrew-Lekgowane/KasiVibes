<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class StoreResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'supplier_id' => $this->supplier_id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'logo_url' => $this->logo_url,
            'banner_url' => $this->banner_url,
            'address' => $this->address,
            'latitude' => $this->latitude !== null ? (float) $this->latitude : null,
            'longitude' => $this->longitude !== null ? (float) $this->longitude : null,
            'delivery_radius_km' => (float) $this->delivery_radius_km,
            'status' => $this->status?->value ?? $this->status,
            'rating_average' => (float) $this->rating_average,
            'rating_count' => $this->rating_count,
            'supplier' => new SupplierResource($this->whenLoaded('supplier')),
            'products_count' => $this->whenCounted('products'),
        ];
    }
}
