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
            'price_list_categories' => ['sometimes', 'array', 'min:1'],
            'price_list_categories.*.id' => ['nullable', 'integer'],
            'price_list_categories.*.name' => ['required_with:price_list_categories', 'string', 'max:120'],
            'price_list_categories.*.prices' => ['required_with:price_list_categories', 'array', 'min:1'],
            'price_list_categories.*.prices.*.id' => ['nullable', 'integer'],
            'price_list_categories.*.prices.*.quantity' => ['required_with:price_list_categories', 'string', 'max:80'],
            'price_list_categories.*.prices.*.price' => ['required_with:price_list_categories', 'numeric', 'min:0', 'max:999999'],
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
