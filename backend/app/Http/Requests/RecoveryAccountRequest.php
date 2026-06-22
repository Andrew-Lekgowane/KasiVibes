<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RecoveryAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $identifier = trim((string) ($this->input('identifier') ?? $this->input('account_number') ?? ''));

        if ($identifier === '') {
            return;
        }

        $this->merge([
            'identifier' => strtoupper($identifier),
        ]);
    }

    public function rules(): array
    {
        return [
            'identifier' => ['required', 'string', 'max:32'],
        ];
    }

    public function messages(): array
    {
        return [
            'identifier.required' => 'Customer or driver number is required.',
        ];
    }
}
