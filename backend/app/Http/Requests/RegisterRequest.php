<?php

namespace App\Http\Requests;

use App\Support\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('phone')) {
            $this->merge([
                'phone' => PhoneNumber::normalize($this->input('phone')),
            ]);
        }
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'phone' => ['required', 'string', 'max:20', 'unique:users,phone'],
            'role' => ['required', Rule::in(['customer', 'driver', 'supplier'])],
            'default_location_name' => ['required_if:role,customer', 'nullable', 'string', 'max:120'],

            // Driver-only fields
            'vehicle_plate' => ['required_if:role,driver', 'nullable', 'string', 'max:20'],
            'vehicle_capacity_liters' => ['required_if:role,driver', 'nullable', 'integer', 'min:100'],

            // Supplier-only fields
            'business_name' => ['required_if:role,supplier', 'nullable', 'string', 'max:160'],
            'business_description' => ['nullable', 'string', 'max:4000'],
            'business_address' => ['required_if:role,supplier', 'nullable', 'string', 'max:1000'],
            'store_name' => ['nullable', 'string', 'max:160'],
        ];
    }

    public function messages(): array
    {
        return [
            'phone.unique' => 'An account already exists for this cell number.',
            'default_location_name.required_if' => 'Place or area name is required for customers.',
            'vehicle_plate.required_if' => 'Vehicle plate number is required for drivers.',
            'vehicle_capacity_liters.required_if' => 'Vehicle capacity is required for drivers.',
            'business_name.required_if' => 'Business name is required for suppliers.',
            'business_address.required_if' => 'Business address is required for suppliers.',
        ];
    }
}
