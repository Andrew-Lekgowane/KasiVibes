<?php

namespace App\Http\Controllers;

use App\Models\Feedback;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FeedbackController extends Controller
{
    /**
     * Submit feedback/suggestion/bug report (any authenticated user).
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'type'    => ['required', 'in:feedback,suggestion,bug'],
            'message' => ['required', 'string', 'min:10', 'max:2000'],
        ]);

        $feedback = Feedback::create([
            'user_id' => $request->user()->id,
            'type'    => $validated['type'],
            'message' => $validated['message'],
        ]);

        return response()->json([
            'message'  => 'Thank you! Your feedback has been submitted.',
            'feedback' => $feedback,
        ], 201);
    }

    /**
     * List all feedback (admin only).
     */
    public function index(Request $request): JsonResponse
    {
        $type = $request->query('type');

        $query = Feedback::with('user:id,name,email,role')
            ->orderBy('created_at', 'desc');

        if ($type) {
            $query->where('type', $type);
        }

        $feedbacks = $query->paginate(20, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($feedbacks);
    }

    /**
     * Mark a single feedback entry as read (admin only).
     */
    public function markRead(Feedback $feedback): JsonResponse
    {
        $feedback->update(['is_read' => true]);
        return response()->json(['message' => 'Marked as read.']);
    }

    /**
     * Delete a feedback entry (admin only).
     */
    public function destroy(Feedback $feedback): JsonResponse
    {
        $feedback->delete();
        return response()->json(['message' => 'Feedback deleted.']);
    }

    /**
     * Unread feedback count (admin only — used for badge in sidebar).
     */
    public function unreadCount(): JsonResponse
    {
        return response()->json([
            'count' => Feedback::where('is_read', false)->count(),
        ]);
    }
}
