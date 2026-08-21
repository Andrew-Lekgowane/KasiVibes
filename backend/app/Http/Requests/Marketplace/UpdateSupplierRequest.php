<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\ListingStatus;
use Illuminate\Validation\Rule;

class UpdateSupplierRequest extends StoreSupplierRequest
{
    public function rules(): array
    {
        $supplier = $this->route('supplier');

        return [
            'user_id' => ['sometimes', 'nullable', 'integer', Rule::exists('users', 'id'), Rule::unique('suppliers', 'user_id')->ignore($supplier?->id)],
            'business_name' => ['sometimes', 'required', 'string', 'max:160'],
            'description' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'email' => ['sometimes', 'nullable', 'email', 'max:160'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'delivery_areas' => ['sometimes', 'nullable', 'array', 'max:50'],
            'delivery_areas.*' => ['string', 'max:120'],
            'business_hours' => ['sometimes', 'nullable', 'array'],
            'logo' => ['nullable', 'image', 'max:4096'],
            'banner' => ['nullable', 'image', 'max:8192'],
            'remove_logo' => ['sometimes', 'boolean'],
            'remove_banner' => ['sometimes', 'boolean'],
            'status' => ['sometimes', Rule::enum(ListingStatus::class)],
        ];
    }
}
