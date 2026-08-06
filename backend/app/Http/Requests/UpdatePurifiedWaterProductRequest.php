<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePurifiedWaterProductRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_id' => ['sometimes', 'required', 'integer', Rule::exists('purified_water_suppliers', 'id')],
            'product_name' => ['sometimes', 'required', 'string', 'max:160'],
            'water_size' => ['sometimes', 'required', 'string', 'max:40'],
            'selling_price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:999999.99'],
            'product_image' => ['nullable', 'image', 'max:4096'],
            'remove_product_image' => ['nullable', 'boolean'],
            'is_active' => ['sometimes', 'required', 'boolean'],
            'display_order' => ['nullable', 'integer', 'min:0', 'max:999999'],
        ];
    }
}
