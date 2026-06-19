<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Spatie\Permission\Models\Role;

class UpdateAdminTypeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->can('manage admins') ?? false;
    }

    public function rules(): array
    {
        $adminType = $this->route('adminType');
        $roleId = $adminType instanceof Role ? $adminType->id : $adminType;

        return [
            'name' => [
                'sometimes',
                'string',
                'max:80',
                Rule::unique('roles', 'name')
                    ->where('guard_name', 'web')
                    ->ignore($roleId),
            ],
            'permissions' => ['sometimes', 'array', 'min:1'],
            'permissions.*' => ['required', 'string', Rule::exists('permissions', 'name')->where('guard_name', 'web')],
        ];
    }
}
