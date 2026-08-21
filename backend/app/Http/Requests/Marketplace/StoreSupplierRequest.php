<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\ListingStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreSupplierRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'user_id' => ['nullable', 'integer', Rule::exists('users', 'id'), Rule::unique('suppliers', 'user_id')],
            'business_name' => ['required', 'string', 'max:160'],
            'description' => ['nullable', 'string', 'max:4000'],
            'email' => ['nullable', 'email', 'max:160'],
            'phone' => ['nullable', 'string', 'max:40'],
            'address' => ['nullable', 'string', 'max:1000'],
            'delivery_areas' => ['nullable', 'array', 'max:50'],
            'delivery_areas.*' => ['string', 'max:120'],
            'business_hours' => ['nullable', 'array'],
            'logo' => ['nullable', 'image', 'max:4096'],
            'banner' => ['nullable', 'image', 'max:8192'],
            'status' => ['sometimes', Rule::enum(ListingStatus::class)],
            'store' => ['nullable', 'array'],
            'store.name' => ['required_with:store', 'string', 'max:160'],
            'store.address' => ['nullable', 'string', 'max:1000'],
            'store.latitude' => ['nullable', 'numeric', 'between:-90,90'],
            'store.longitude' => ['nullable', 'numeric', 'between:-180,180'],
            'store.delivery_radius_km' => ['nullable', 'numeric', 'min:0.1', 'max:500'],
        ];
    }
}
