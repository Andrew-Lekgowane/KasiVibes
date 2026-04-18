<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ApprovedDriverMiddleware
{
    /**
     * Ensure the authenticated driver has been approved by an admin.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->isDriver()) {
            $profile = $user->driverProfile;

            if ($profile && $profile->is_suspended) {
                return response()->json([
                    'message' => 'Your driver account has been suspended.',
                    'suspension_reason' => $profile->suspension_reason,
                ], 403);
            }

            if (!$profile || !$profile->is_approved) {
                return response()->json([
                    'message' => 'Your driver account is pending admin approval.',
                ], 403);
            }
        }

        return $next($request);
    }
}
