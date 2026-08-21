<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class SupplierResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'business_name' => $this->business_name,
            'slug' => $this->slug,
            'logo_url' => $this->logo_url,
            'banner_url' => $this->banner_url,
            'description' => $this->description,
            'email' => $this->email,
            'phone' => $this->phone,
            'address' => $this->address,
            'delivery_areas' => $this->delivery_areas ?? [],
            'business_hours' => $this->business_hours ?? [],
            'status' => $this->status?->value ?? $this->status,
            'rating_average' => (float) $this->rating_average,
            'rating_count' => $this->rating_count,
            'store' => new StoreResource($this->whenLoaded('store')),
            'products_count' => $this->whenCounted('products'),
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
        ];
    }
}
