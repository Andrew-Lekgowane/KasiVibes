<?php

namespace App\Http\Requests;

use App\Support\PhoneNumber;
use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $identifier = trim((string) ($this->input('identifier') ?? $this->input('email') ?? $this->input('phone') ?? ''));

        if ($identifier === '') {
            return;
        }

        if (str_contains($identifier, '@')) {
            $this->merge([
                'identifier' => strtolower($identifier),
                'email' => strtolower($identifier),
            ]);
            return;
        }

        $phone = PhoneNumber::normalize($identifier);

        $this->merge([
            'identifier' => $phone,
            'phone' => $phone,
        ]);
    }

    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string'],
        ];
    }

    public function messages(): array
    {
        return [
            'identifier.required' => 'Cell number or admin email is required.',
        ];
    }
}
