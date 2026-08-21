<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\ListingStatus;
use Illuminate\Validation\Rule;

class UpdateProductRequest extends StoreProductRequest
{
    public function rules(): array
    {
        $product = $this->route('product');

        return [
            'category_id' => ['sometimes', 'required', 'integer', Rule::exists('categories', 'id')->where('is_active', true)],
            'name' => ['sometimes', 'required', 'string', 'max:180'],
            'description' => ['sometimes', 'nullable', 'string', 'max:6000'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:999999999.99'],
            'stock' => ['sometimes', 'required', 'integer', 'min:0', 'max:999999999'],
            'weight' => ['sometimes', 'nullable', 'numeric', 'min:0', 'max:9999999.999'],
            'unit' => ['sometimes', 'required', 'string', 'max:40'],
            'sku' => ['sometimes', 'nullable', 'string', 'max:80', Rule::unique('products', 'sku')->ignore($product?->id)],
            'status' => ['sometimes', Rule::enum(ListingStatus::class)],
            'is_featured' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'max:4096'],
            'images' => ['nullable', 'array', 'max:8'],
            'images.*' => ['image', 'max:4096'],
            'remove_image' => ['sometimes', 'boolean'],
            'remove_image_ids' => ['sometimes', 'array', 'max:8'],
            'remove_image_ids.*' => ['integer', Rule::exists('product_images', 'id')],
        ];
    }
}
