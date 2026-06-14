<?php

namespace App\Http\Requests\Concerns;

use Illuminate\Validation\Rule;

trait HasSharedValidationRules
{
    /**
     * @return array<int, mixed>
     */
    protected function moneyAmountRules(): array
    {
        return ['required', 'numeric', 'min:0.01'];
    }

    /**
     * @return array<int, mixed>
     */
    protected function nullableNoteRules(int $max = 500): array
    {
        return ['nullable', 'string', 'max:' . $max];
    }

    /**
     * @return array<int, mixed>
     */
    protected function optionalAdminNoteRules(): array
    {
        return $this->nullableNoteRules(1000);
    }

    /**
     * @return array<int, mixed>
     */
    protected function requiredAdminNoteRules(): array
    {
        return ['required', 'string', 'min:5', 'max:1000'];
    }

    /**
     * @param array<int, string> $statuses
     * @return array<int, mixed>
     */
    protected function requiredStatusRules(array $statuses): array
    {
        return ['required', Rule::in($statuses)];
    }

    /**
     * @return array<int, mixed>
     */
    protected function supportStatusRules(string $presence = 'sometimes'): array
    {
        return [$presence, Rule::in(['open', 'in_progress', 'resolved', 'closed'])];
    }
}
