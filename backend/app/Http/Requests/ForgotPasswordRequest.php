<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ForgotPasswordRequest extends FormRequest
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
            'last_order_amount' => ['nullable', 'numeric', 'min:0'],
            'last_order_date' => ['nullable', 'date'],
            'last_order_liters' => ['nullable', 'integer', 'min:1'],
        ];
    }

    public function messages(): array
    {
        return [
            'identifier.required' => 'Customer number or driver number is required.',
            'last_order_amount.numeric' => 'Last order amount must be a valid number.',
            'last_order_date.date' => 'Last order date must be a valid date.',
            'last_order_liters.integer' => 'Amount of litres must be a whole number.',
        ];
    }
}
