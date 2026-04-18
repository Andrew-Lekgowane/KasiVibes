<?php

namespace App\Http\Requests;

use App\Models\PlatformSetting;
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
            // Customers may only order the exact litre sizes the admin has
            // configured pricing for. OrderService performs the final check
            // (in case the tier list changes between validation and save).
            'quantity_liters' => ['required', 'integer', Rule::in(PlatformSetting::VOLUME_TIERS)],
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
            'quantity_liters.in'       => 'Available order sizes: '
                . implode(', ', PlatformSetting::VOLUME_TIERS) . ' litres.',
        ];
    }
}
