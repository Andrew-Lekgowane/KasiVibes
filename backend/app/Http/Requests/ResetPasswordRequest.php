<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ResetPasswordRequest extends FormRequest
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

        $this->merge([
            'identifier' => strtoupper($identifier),
        ]);
    }

    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:255'],
            'token' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }

    public function messages(): array
    {
        return [
            'identifier.required' => 'Customer number or driver number is required.',
        ];
    }
}
