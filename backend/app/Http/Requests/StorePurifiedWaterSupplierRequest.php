<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StorePurifiedWaterSupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'supplier_name' => ['required', 'string', 'max:160'],
            'supplier_logo' => ['nullable', 'image', 'max:4096'],
            'description' => ['nullable', 'string', 'max:1000'],
            'contact_number' => ['required', 'string', 'max:40'],
            'email' => ['required', 'email', 'max:160'],
            'physical_address' => ['nullable', 'string', 'max:500'],
            'is_active' => ['required', 'boolean'],
        ];
    }
}
