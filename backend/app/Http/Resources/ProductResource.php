<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'supplier_id' => $this->supplier_id,
            'store_id' => $this->store_id,
            'category_id' => $this->category_id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'image_url' => $this->image_url,
            'images' => ProductImageResource::collection($this->whenLoaded('images')),
            'price' => (float) $this->price,
            'stock' => $this->stock,
            'weight' => $this->weight !== null ? (float) $this->weight : null,
            'unit' => $this->unit,
            'sku' => $this->sku,
            'status' => $this->status?->value ?? $this->status,
            'is_featured' => $this->is_featured,
            'rating_average' => (float) $this->rating_average,
            'rating_count' => $this->rating_count,
            'category' => new CategoryResource($this->whenLoaded('category')),
            'store' => new StoreResource($this->whenLoaded('store')),
            'supplier' => new SupplierResource($this->whenLoaded('supplier')),
        ];
    }
}
