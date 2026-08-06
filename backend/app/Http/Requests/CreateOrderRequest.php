<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use App\Models\Order;

class CreateOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $isPurifiedWater = fn (): bool => $this->input('water_type') === Order::WATER_TYPE_PURIFIED;
        $isCleanDrinkableWater = fn (): bool => $this->input('water_type', Order::WATER_TYPE_CLEAN_DRINKABLE) === Order::WATER_TYPE_CLEAN_DRINKABLE;

        return [
            'water_type' => ['nullable', Rule::in([
                Order::WATER_TYPE_CLEAN_DRINKABLE,
                Order::WATER_TYPE_PURIFIED,
            ])],
            'price_list_category_id' => [Rule::requiredIf($isCleanDrinkableWater), 'integer', Rule::exists('price_list_categories', 'id')],
            // Items array: each entry is a tank with a litre size
            'items' => [Rule::requiredIf($isCleanDrinkableWater), 'array', 'min:1', 'max:20'],
            'items.*.price_id'  => ['required', 'integer', Rule::exists('prices', 'id')],
            'purified_items' => [Rule::requiredIf($isPurifiedWater), 'array', 'min:1', 'max:50'],
            'purified_items.*.purified_water_product_id' => ['required', 'integer', Rule::exists('purified_water_products', 'id')],
            'purified_items.*.quantity' => ['required', 'integer', 'min:1', 'max:99'],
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
        return [
            'water_type.in' => 'Please select a valid water type.',
            'price_list_category_id.required' => 'Please select a price list.',
            'items.required'  => 'Please add at least one tank.',
            'items.*.price_id.required' => 'Each tank must have a size selected.',
            'items.*.price_id.exists'   => 'One selected size is no longer available. Please refresh pricing and try again.',
            'purified_items.required' => 'Please choose at least one purified water product.',
            'purified_items.*.purified_water_product_id.required' => 'Each purified water item must have a product selected.',
            'purified_items.*.purified_water_product_id.exists' => 'One selected purified water product is no longer available. Please refresh products and try again.',
            'purified_items.*.quantity.required' => 'Choose a quantity for each purified water product.',
            'purified_items.*.quantity.min' => 'Purified water product quantity must be at least 1.',
            'scheduled_at.required_if' => 'A scheduled date/time is required for scheduled deliveries.',
            'scheduled_at.after'       => 'Scheduled time must be in the future.',
            'address.required'         => 'Please enter the place or area name for this delivery.',
            'lat.required'             => 'Please select a delivery location before placing the order.',
            'lng.required'             => 'Please select a delivery location before placing the order.',
            'lat.between'              => 'The selected delivery latitude is invalid.',
            'lng.between'              => 'The selected delivery longitude is invalid.',
        ];
    }

    protected function prepareForValidation(): void
    {
        if (!$this->has('water_type') || $this->input('water_type') === null || $this->input('water_type') === '') {
            $this->merge(['water_type' => Order::WATER_TYPE_CLEAN_DRINKABLE]);
        }
    }
}
