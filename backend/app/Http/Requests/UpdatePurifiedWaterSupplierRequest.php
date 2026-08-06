<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePurifiedWaterSupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_name' => ['sometimes', 'required', 'string', 'max:160'],
            'supplier_logo' => ['nullable', 'image', 'max:4096'],
            'remove_supplier_logo' => ['nullable', 'boolean'],
            'description' => ['nullable', 'string', 'max:1000'],
            'contact_number' => ['sometimes', 'required', 'string', 'max:40'],
            'email' => ['sometimes', 'required', 'email', 'max:160'],
            'physical_address' => ['nullable', 'string', 'max:500'],
            'is_active' => ['sometimes', 'required', 'boolean'],
        ];
    }
}
