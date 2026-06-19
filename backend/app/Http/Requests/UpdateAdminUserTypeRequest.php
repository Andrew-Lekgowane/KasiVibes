<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminUserTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage admins') ?? false;
    }

    public function rules(): array
    {
        return [
            'admin_type_id' => [
                'required',
                'integer',
                Rule::exists('roles', 'id')->where('guard_name', 'web'),
            ],
        ];
    }
}
