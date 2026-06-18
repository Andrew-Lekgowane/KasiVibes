<?php

namespace App\Http\Requests;

use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProfileRequest extends FormRequest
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
        /** @var User $user */
        $user = $this->user();

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                $user->isAdmin() ? 'required' : 'nullable',
                'email',
                Rule::unique('users', 'email')->ignore($user->id),
            ],
            'phone' => [
                $user->isAdmin() ? 'nullable' : 'required',
                'string',
                'max:20',
                Rule::unique('users', 'phone')->ignore($user->id),
            ],
            'default_location_name' => [
                $user->isCustomer() ? 'required' : 'nullable',
                'string',
                'max:120',
            ],
            'vehicle_plate' => [
                $user->isDriver() ? 'required' : 'nullable',
                'string',
                'max:20',
            ],
            'vehicle_capacity_liters' => [
                $user->isDriver() ? 'required' : 'nullable',
                'integer',
                'min:100',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'email.required' => 'Email address is required for admin profiles.',
            'phone.required' => 'Cell number is required for this profile.',
            'phone.unique' => 'An account already exists for this cell number.',
            'default_location_name.required' => 'Place or area name is required for customer profiles.',
            'vehicle_plate.required' => 'Vehicle plate number is required for driver profiles.',
            'vehicle_capacity_liters.required' => 'Vehicle capacity is required for driver profiles.',
        ];
    }
}
