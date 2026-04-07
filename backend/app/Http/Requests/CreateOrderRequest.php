<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'quantity_liters' => ['required', 'integer', 'min:500', 'max:50000'],
            'delivery_type'   => ['required', Rule::in(['asap', 'scheduled'])],
            'scheduled_at'    => ['required_if:delivery_type,scheduled', 'nullable', 'date', 'after:now'],
            'address'         => ['required', 'string', 'max:500'],
            'lat'             => ['required', 'numeric', 'between:-90,90'],
            'lng'             => ['required', 'numeric', 'between:-180,180'],
            'notes'           => ['nullable', 'string', 'max:1000'],
        ];
    }

    public function messages(): array
    {
        return [
            'scheduled_at.required_if' => 'A scheduled date/time is required for scheduled deliveries.',
            'scheduled_at.after'       => 'Scheduled time must be in the future.',
            'quantity_liters.min'      => 'Minimum order quantity is 500 litres.',
        ];
    }
}
