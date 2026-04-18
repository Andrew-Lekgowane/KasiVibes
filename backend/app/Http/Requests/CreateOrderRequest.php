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
            // Items array: each entry is a tank with a litre size
            'items'                    => ['required', 'array', 'min:1', 'max:20'],
            'items.*.quantity_liters'  => ['required', 'integer', Rule::in(PlatformSetting::VOLUME_TIERS)],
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
            'items.required'                  => 'Please add at least one tank.',
            'items.*.quantity_liters.required' => 'Each tank must have a size selected.',
            'items.*.quantity_liters.in'       => 'Available tank sizes: '
                . implode(', ', PlatformSetting::VOLUME_TIERS) . ' litres.',
            'scheduled_at.required_if' => 'A scheduled date/time is required for scheduled deliveries.',
            'scheduled_at.after'       => 'Scheduled time must be in the future.',
        ];
    }
}
