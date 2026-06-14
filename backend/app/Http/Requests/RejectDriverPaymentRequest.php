<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSharedValidationRules;
use Illuminate\Foundation\Http\FormRequest;

class RejectDriverPaymentRequest extends FormRequest
{
    use HasSharedValidationRules;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'admin_note' => $this->requiredAdminNoteRules(),
        ];
    }
}
