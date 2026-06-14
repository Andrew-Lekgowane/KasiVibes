<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSharedValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class InitiateDriverPayfastRequest extends FormRequest
{
    use HasSharedValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'amount' => $this->moneyAmountRules(),
        ];
    }
}
