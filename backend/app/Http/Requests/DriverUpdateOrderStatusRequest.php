<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSharedValidationRules;
use App\Models\Order;
use Illuminate\Foundation\Http\FormRequest;

class DriverUpdateOrderStatusRequest extends FormRequest
{
    use HasSharedValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'status' => $this->requiredStatusRules([
                Order::STATUS_IN_PROGRESS,
                Order::STATUS_DELIVERED,
            ]),
            'note' => $this->nullableNoteRules(),
        ];
    }
}
