<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdatePlatformSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'delivery_prices' => ['sometimes', 'array'],
            'delivery_prices.*' => ['numeric', 'min:0', 'max:999999'],
            'commission_percent' => ['sometimes', 'numeric', 'min:0', 'max:100'],
            'payfast_enabled' => ['sometimes', 'boolean'],
            'payfast_disabled_message' => ['sometimes', 'nullable', 'string', 'max:255'],
            'customer_payfast_enabled' => ['sometimes', 'boolean'],
            'customer_payfast_disabled_message' => ['sometimes', 'nullable', 'string', 'max:255'],
        ];
    }
}
