<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePurifiedWaterProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'brand_name' => ['required', 'string', 'max:120'],
            'water_size' => ['required', 'string', 'max:40'],
            'selling_price' => ['required', 'numeric', 'min:0', 'max:999999.99'],
            'product_image' => ['nullable', 'image', 'max:4096'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
