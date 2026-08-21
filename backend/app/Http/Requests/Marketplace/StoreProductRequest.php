<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\ListingStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_id' => ['nullable', 'integer', Rule::exists('suppliers', 'id')],
            'store_id' => ['nullable', 'integer', Rule::exists('stores', 'id')],
            'category_id' => ['required', 'integer', Rule::exists('categories', 'id')->where('is_active', true)],
            'name' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:6000'],
            'price' => ['required', 'numeric', 'min:0', 'max:999999999.99'],
            'stock' => ['required', 'integer', 'min:0', 'max:999999999'],
            'weight' => ['nullable', 'numeric', 'min:0', 'max:9999999.999'],
            'unit' => ['required', 'string', 'max:40'],
            'sku' => ['nullable', 'string', 'max:80', Rule::unique('products', 'sku')],
            'status' => ['sometimes', Rule::enum(ListingStatus::class)],
            'is_featured' => ['sometimes', 'boolean'],
            'image' => ['nullable', 'image', 'max:4096'],
            'images' => ['nullable', 'array', 'max:8'],
            'images.*' => ['image', 'max:4096'],
        ];
    }
}
