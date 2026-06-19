<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;
use App\Support\AdminPermissions;
use Illuminate\Database\Eloquent\Model;

class AuditLogService
{
    /**
     * @param array<string, mixed> $metadata
     */
    public function record(
        User $actor,
        string $action,
        string $description,
        ?Model $target = null,
        ?string $targetLabel = null,
        array $metadata = [],
    ): AuditLog {
        $actor->loadMissing('roles');

        return AuditLog::create([
            'actor_id' => $actor->id,
            'actor_name' => $actor->name,
            'actor_email' => $actor->email,
            'actor_admin_type' => $actor->admin_type,
            'action' => $action,
            'target_type' => $target ? $target::class : null,
            'target_id' => $target?->getKey(),
            'target_label' => $targetLabel,
            'description' => $description,
            'metadata' => $metadata ?: null,
        ]);
    }

    public function actorLabel(User $actor): string
    {
        $actor->loadMissing('roles');

        if ($actor->admin_type === AdminPermissions::ROLE_SUPER_ADMIN) {
            return 'Super Admin ' . $actor->name;
        }

        return $actor->name;
    }

    public function adminUserLabel(User $admin): string
    {
        $admin->loadMissing('roles');

        return trim(($admin->admin_type ?? 'Admin') . ' ' . $admin->name);
    }
}
