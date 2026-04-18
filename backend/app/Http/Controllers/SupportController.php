<?php

namespace App\Http\Controllers;

use App\Models\SupportTicket;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class SupportController extends Controller
{
    // ─── Any authenticated user ───────────────────────────────────────────────

    /**
     * Submit a new support ticket.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'subject'  => ['required', 'string', 'min:5', 'max:150'],
            'message'  => ['required', 'string', 'min:10', 'max:3000'],
            'priority' => ['sometimes', 'in:low,medium,high'],
        ]);

        $ticket = SupportTicket::create([
            'user_id'  => $request->user()->id,
            'subject'  => $validated['subject'],
            'message'  => $validated['message'],
            'priority' => $validated['priority'] ?? 'medium',
        ]);

        return response()->json([
            'message' => 'Support ticket submitted. We\'ll get back to you shortly.',
            'ticket'  => $ticket,
        ], 201);
    }

    /**
     * Get current user's own tickets (paginated).
     */
    public function myTickets(Request $request): JsonResponse
    {
        $tickets = SupportTicket::where('user_id', $request->user()->id)
            ->orderBy('created_at', 'desc')
            ->paginate(15, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($tickets);
    }

    // ─── Admin only ───────────────────────────────────────────────────────────

    /**
     * List all tickets with optional filters (admin).
     */
    public function index(Request $request): JsonResponse
    {
        $status   = $request->query('status');
        $priority = $request->query('priority');

        $query = SupportTicket::with('user:id,name,email,role')
            ->orderByRaw("FIELD(status, 'open', 'in_progress', 'resolved', 'closed')")
            ->orderBy('created_at', 'desc');

        if ($status)   $query->where('status', $status);
        if ($priority) $query->where('priority', $priority);

        $tickets = $query->paginate(20, ['*'], 'page', (int) $request->query('page', 1));

        return response()->json($tickets);
    }

    /**
     * Count of open + in_progress tickets (admin — for badge).
     */
    public function openCount(): JsonResponse
    {
        $count = SupportTicket::whereIn('status', ['open', 'in_progress'])->count();
        return response()->json(['count' => $count]);
    }

    /**
     * Admin replies to a ticket and optionally updates its status.
     */
    public function reply(Request $request, SupportTicket $ticket): JsonResponse
    {
        $validated = $request->validate([
            'reply'  => ['required', 'string', 'min:5', 'max:3000'],
            'status' => ['sometimes', 'in:open,in_progress,resolved,closed'],
        ]);

        $ticket->update([
            'admin_reply' => $validated['reply'],
            'replied_by'  => $request->user()->id,
            'replied_at'  => Carbon::now(),
            'status'      => $validated['status'] ?? 'in_progress',
        ]);

        return response()->json([
            'message' => 'Reply sent.',
            'ticket'  => $ticket->fresh(['user', 'repliedBy']),
        ]);
    }

    /**
     * Update ticket status only (admin).
     */
    public function updateStatus(Request $request, SupportTicket $ticket): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', 'in:open,in_progress,resolved,closed'],
        ]);

        $ticket->update(['status' => $validated['status']]);

        return response()->json(['message' => 'Status updated.', 'ticket' => $ticket]);
    }

    /**
     * Delete a ticket (admin).
     */
    public function destroy(SupportTicket $ticket): JsonResponse
    {
        $ticket->delete();
        return response()->json(['message' => 'Ticket deleted.']);
    }
}
