<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name'                    => ['required', 'string', 'max:255'],
            'email'                   => ['required', 'email', 'unique:users,email'],
            'password'                => ['required', 'string', 'min:8', 'confirmed'],
            'phone'                   => ['required', 'string', 'max:20'],
            'role'                    => ['required', Rule::in(['customer', 'driver'])],

            // Driver-only fields
            'vehicle_plate'           => ['required_if:role,driver', 'nullable', 'string', 'max:20'],
            'vehicle_capacity_liters' => ['required_if:role,driver', 'nullable', 'integer', 'min:100'],
        ];
    }

    public function messages(): array
    {
        return [
            'vehicle_plate.required_if'           => 'Vehicle plate number is required for drivers.',
            'vehicle_capacity_liters.required_if'  => 'Vehicle capacity is required for drivers.',
        ];
    }
}
