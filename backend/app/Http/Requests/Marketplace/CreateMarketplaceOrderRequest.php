<?php

namespace App\Http\Requests\Marketplace;

use App\Enums\FulfillmentMethod;
use App\Models\Order;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateMarketplaceOrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isCustomer() === true;
    }

    public function rules(): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_id' => ['required', 'integer', Rule::exists('products', 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:999'],
            'delivery_type' => ['required', Rule::in([Order::TYPE_ASAP, Order::TYPE_SCHEDULED])],
            'fulfillment_method' => ['required', Rule::enum(FulfillmentMethod::class)],
            'scheduled_at' => ['required_if:delivery_type,scheduled', 'nullable', 'date', 'after:now'],
            'address' => ['required', 'string', 'max:1000'],
            'lat' => ['required', 'numeric', 'between:-90,90'],
            'lng' => ['required', 'numeric', 'between:-180,180'],
            'notes' => ['nullable', 'string', 'max:1000'],
            'payment_method' => ['sometimes', Rule::in([Order::PAYMENT_METHOD_DELIVERY, Order::PAYMENT_METHOD_PAYFAST])],
        ];
    }
}
