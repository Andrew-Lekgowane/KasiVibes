<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSharedValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class ReplySupportTicketRequest extends FormRequest
{
    use HasSharedValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'reply' => ['required', 'string', 'min:5', 'max:3000'],
            'status' => $this->supportStatusRules(),
        ];
    }
}
