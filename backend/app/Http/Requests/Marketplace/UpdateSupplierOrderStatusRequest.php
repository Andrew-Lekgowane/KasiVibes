<?php

namespace App\Http\Requests\Marketplace;

use App\Models\Order;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateSupplierOrderStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isSupplier() === true;
    }

    public function rules(): array
    {
        return [
            'status' => ['required', Rule::in([
                Order::STATUS_ACCEPTED,
                Order::STATUS_PREPARING,
                Order::STATUS_READY,
                Order::STATUS_IN_PROGRESS,
                Order::STATUS_DELIVERED,
                Order::STATUS_CANCELLED,
            ])],
            'note' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
