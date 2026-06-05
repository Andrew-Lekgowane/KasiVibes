'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { SupportModal } from '@/components/support/SupportModal'
import { supportApi, getErrorMessage } from '@/lib/api'
import type { PaginatedResponse, SupportTicket, SupportStatus, SupportPriority } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<SupportStatus, { color: 'blue' | 'yellow' | 'green' | 'gray'; label: string }> = {
  open:        { color: 'blue',   label: 'Open'        },
  in_progress: { color: 'yellow', label: 'In Progress'  },
  resolved:    { color: 'green',  label: 'Resolved'     },
  closed:      { color: 'gray',   label: 'Closed'       },
}

const PRIORITY_BADGE: Record<SupportPriority, { color: 'green' | 'yellow' | 'red'; label: string }> = {
  low:    { color: 'green',  label: 'Low'    },
  medium: { color: 'yellow', label: 'Medium' },
  high:   { color: 'red',    label: 'High'   },
}

// ─── Ticket card ─────────────────────────────────────────────────────────────

function TicketCard({ ticket }: { ticket: SupportTicket }) {
  const [expanded, setExpanded] = useState(false)
  const sb = STATUS_BADGE[ticket.status]
  const pb = PRIORITY_BADGE[ticket.priority]

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <Badge color={sb.color}>{sb.label}</Badge>
          <Badge color={pb.color}>{pb.label}</Badge>
          <span className="text-sm font-medium text-gray-800 truncate">{ticket.subject}</span>
        </div>
        <span className="text-xs text-gray-400 shrink-0">
          {formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })}
        </span>
      </div>

      {/* Message preview */}
      <p className="text-sm text-gray-500 line-clamp-2 mb-2">{ticket.message}</p>

      {/* Admin reply */}
      {ticket.admin_reply && (
        <div className="mt-3 rounded-lg bg-water-50 border border-water-100 p-3">
          <p className="text-xs font-semibold text-water-600 mb-1">Support Reply</p>
          <p className={['text-sm text-gray-700 whitespace-pre-wrap', !expanded ? 'line-clamp-3' : ''].join(' ')}>
            {ticket.admin_reply}
          </p>
          {ticket.admin_reply.length > 200 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-xs text-water-500 hover:underline mt-1"
            >
              {expanded ? 'Show less' : 'Read more'}
            </button>
          )}
          {ticket.replied_at && (
            <p className="text-xs text-gray-400 mt-1">
              Replied {formatDistanceToNow(new Date(ticket.replied_at), { addSuffix: true })}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CustomerSupportPage(): React.JSX.Element {
  const [data,    setData]    = useState<PaginatedResponse<SupportTicket> | null>(null)
  const [loading, setLoading] = useState(true)
  const [page,    setPage]    = useState(1)
  const [open,    setOpen]    = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await supportApi.myTickets(page)
      setData(res)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { void load() }, [load])

  const items = data?.data ?? []

  return (
    <DashboardLayout title="Support">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <p className="text-sm text-gray-500">Submit a ticket and we'll get back to you shortly.</p>
          <Button size="sm" onClick={() => setOpen(true)}>
            + New Ticket
          </Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <EmptyState
            emoji="🎧"
            title="No support tickets yet"
            description="If you have a question or issue, open a ticket and our team will help."
          />
        ) : (
          <Card>
            <div className="space-y-3">
              {items.map((ticket) => (
                <TicketCard key={ticket.id} ticket={ticket} />
              ))}
            </div>

            {data && (
              <div className="mt-4">
                <Pagination
                  currentPage={data.current_page}
                  lastPage={data.last_page}
                  total={data.total}
                  onPrev={() => setPage((p) => p - 1)}
                  onNext={() => setPage((p) => p + 1)}
                />
              </div>
            )}
          </Card>
        )}
      </div>

      <SupportModal
        open={open}
        onClose={() => setOpen(false)}
        onSubmitted={() => { setOpen(false); void load() }}
      />
    </DashboardLayout>
  )
}
