<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateCustomerLocationsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'default_latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'default_longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],
            'saved_locations' => ['sometimes', 'array', 'max:5'],
            'saved_locations.*.id' => ['required_with:saved_locations', 'string', 'max:80'],
            'saved_locations.*.name' => ['required_with:saved_locations', 'string', 'max:80'],
            'saved_locations.*.latitude' => ['required_with:saved_locations', 'numeric', 'between:-90,90'],
            'saved_locations.*.longitude' => ['required_with:saved_locations', 'numeric', 'between:-180,180'],
        ];
    }
}
