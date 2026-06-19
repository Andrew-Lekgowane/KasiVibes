<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminAuditLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->query('search', ''));
        $action = trim((string) $request->query('action', ''));

        $logs = AuditLog::query()
            ->when($action !== '', fn ($query) => $query->where('action', $action))
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($inner) use ($search) {
                    $inner->where('description', 'like', "%{$search}%")
                        ->orWhere('actor_name', 'like', "%{$search}%")
                        ->orWhere('target_label', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('created_at')
            ->paginate(12, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($logs);
    }
}
