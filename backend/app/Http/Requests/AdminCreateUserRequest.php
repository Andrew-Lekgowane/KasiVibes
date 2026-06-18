<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AdminCreateUserRequest extends FormRequest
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
            'name'                    => ['required', 'string', 'max:255'],
            'phone'                   => ['required', 'string', 'max:20', 'unique:users,phone'],
            'password'                => ['required', 'string', 'min:8', 'confirmed'],
            'role'                    => ['required', Rule::in([User::ROLE_CUSTOMER, User::ROLE_DRIVER])],
            'default_location_name'   => ['required_if:role,' . User::ROLE_CUSTOMER, 'nullable', 'string', 'max:120'],
            'vehicle_plate'           => ['required_if:role,' . User::ROLE_DRIVER, 'nullable', 'string', 'max:20'],
            'vehicle_capacity_liters' => ['required_if:role,' . User::ROLE_DRIVER, 'nullable', 'integer', 'min:100'],
            'is_approved'             => ['sometimes', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'phone.unique'                         => 'An account already exists for this cell number.',
            'default_location_name.required_if'    => 'Place or area name is required for customers.',
            'vehicle_plate.required_if'            => 'Vehicle plate number is required for drivers.',
            'vehicle_capacity_liters.required_if'  => 'Vehicle capacity is required for drivers.',
        ];
    }
}
