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
        $tiers = PlatformSetting::getVolumeTiers();

        return [
            // Items array: each entry is a tank with a litre size
            'items' => ['required', 'array', 'min:1', 'max:20'],
            'items.*.quantity_liters'  => ['required', 'integer', Rule::in($tiers)],
            'delivery_type'   => ['required', Rule::in(['asap', 'scheduled'])],
            'scheduled_at'    => ['required_if:delivery_type,scheduled', 'nullable', 'date', 'after:now'],
            'address'         => ['required', 'string', 'max:500'],
            'lat'             => ['required', 'numeric', 'between:-90,90'],
            'lng'             => ['required', 'numeric', 'between:-180,180'],
            'save_location'   => ['nullable', 'boolean'],
            'notes'           => ['nullable', 'string', 'max:1000'],
            'payment_method'  => ['nullable', Rule::in(['pay_on_delivery', 'payfast'])],
        ];
    }

    public function messages(): array
    {
        $tiers = PlatformSetting::getVolumeTiers();

        return [
            'items.required'  => 'Please add at least one tank.',
            'items.*.quantity_liters.required' => 'Each tank must have a size selected.',
            'items.*.quantity_liters.in'       => 'Available tank sizes: '
                . implode(', ', $tiers) . ' litres.',
            'scheduled_at.required_if' => 'A scheduled date/time is required for scheduled deliveries.',
            'scheduled_at.after'       => 'Scheduled time must be in the future.',
            'address.required'         => 'Please enter the place or area name for this delivery.',
            'lat.required'             => 'Please select a delivery location before placing the order.',
            'lng.required'             => 'Please select a delivery location before placing the order.',
            'lat.between'              => 'The selected delivery latitude is invalid.',
            'lng.between'              => 'The selected delivery longitude is invalid.',
        ];
    }
}
