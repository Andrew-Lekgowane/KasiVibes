<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class NotificationAudienceService
{
    /**
     * @param  string[]  $roles
     * @return EloquentCollection<int, User>
     */
    public function usersWithRoles(array $roles): EloquentCollection
    {
        return User::query()
            ->whereIn('role', array_values(array_unique($roles)))
            ->get();
    }

    /**
     * @param  int[]  $userIds
     * @return EloquentCollection<int, User>
     */
    public function usersById(array $userIds): EloquentCollection
    {
        return User::query()
            ->whereIn('id', array_values(array_unique($userIds)))
            ->get();
    }

    /**
     * @param  string[]  $adminTypes
     * @return EloquentCollection<int, User>
     */
    public function adminsWithTypes(array $adminTypes): EloquentCollection
    {
        $adminTypes = array_values(array_filter(array_unique($adminTypes)));

        $query = User::query()->where('role', User::ROLE_ADMIN);

        if ($adminTypes !== []) {
            if (!Schema::hasTable('roles')) {
                return new EloquentCollection();
            }

            $query->whereHas('roles', function ($roleQuery) use ($adminTypes) {
                $roleQuery->whereIn('name', $adminTypes);
            });
        }

        $users = $query->get();
        $this->logStage('audience.admin_types.resolved', [
            'admin_types' => $adminTypes,
            'recipient_ids' => $users->pluck('id')->all(),
            'recipient_count' => $users->count(),
        ]);

        return $users;
    }

    /**
     * @param  array<string, mixed>  $context
     */
    private function logStage(string $stage, array $context = []): void
    {
        if (!config('notifications.logging.enabled')) {
            return;
        }

        Log::info('Notifications: ' . $stage, $context);
    }
}
