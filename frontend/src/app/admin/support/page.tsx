'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { PaginatedResponse, SupportTicket, SupportStatus, SupportPriority } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS: SelectOption[] = [
  { value: '',            label: 'All Statuses'  },
  { value: 'open',        label: '🔵 Open'        },
  { value: 'in_progress', label: '🟡 In Progress' },
  { value: 'resolved',    label: '🟢 Resolved'    },
  { value: 'closed',      label: '⚫ Closed'       },
]

const PRIORITY_OPTIONS: SelectOption[] = [
  { value: '',       label: 'All Priorities' },
  { value: 'high',   label: '🔴 High'        },
  { value: 'medium', label: '🟡 Medium'      },
  { value: 'low',    label: '🟢 Low'         },
]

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

const STATUS_NEXT: SelectOption[] = [
  { value: 'open',        label: 'Open'        },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved',    label: 'Resolved'    },
  { value: 'closed',      label: 'Closed'      },
]

// ─── Reply Modal ──────────────────────────────────────────────────────────────

function ReplyModal({
  ticket,
  onClose,
  onDone,
}: {
  ticket: SupportTicket
  onClose: () => void
  onDone: () => void
}) {
  const [reply,   setReply]   = useState(ticket.admin_reply ?? '')
  const [status,  setStatus]  = useState<string>(ticket.status)
  const [saving,  setSaving]  = useState(false)

  async function handleSave() {
    if (reply.trim().length < 5) {
      toast.error('Reply must be at least 5 characters.')
      return
    }
    setSaving(true)
    try {
      await adminApi.replyToTicket(ticket.id, reply.trim(), status)
      toast.success('Reply sent.')
      onDone()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Reply — #${ticket.id}`} maxWidth="md">
      <div className="space-y-4">
        {/* Ticket info */}
        <div className="rounded-lg bg-gray-50 border border-gray-100 p-3 space-y-1">
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Original Message</p>
          <p className="text-sm font-medium text-gray-800">{ticket.subject}</p>
          <p className="text-sm text-gray-600 whitespace-pre-wrap">{ticket.message}</p>
          {ticket.user && (
            <p className="text-xs text-gray-400 pt-1">
              From: <span className="font-medium">{ticket.user.name}</span> ({ticket.user.role})
            </p>
          )}
        </div>

        {/* Reply textarea */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Your Reply</label>
          <textarea
            rows={5}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            placeholder="Type your reply here…"
            maxLength={3000}
            className="w-full px-3 py-2.5 text-sm border border-gray-300 rounded-lg resize-none
                       focus:outline-none focus:ring-2 focus:ring-water-500 focus:border-water-500
                       placeholder:text-gray-300"
          />
          <p className="text-right text-xs text-gray-300 mt-1">{reply.length} / 3000</p>
        </div>

        {/* Status after reply */}
        <Select
          label="Set status to"
          value={status}
          options={STATUS_NEXT}
          onChange={(e) => setStatus(e.target.value)}
        />

        <div className="flex gap-2">
          <Button className="flex-1" loading={saving} onClick={() => void handleSave()}>
            Send Reply
          </Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Ticket row ───────────────────────────────────────────────────────────────

function TicketRow({
  ticket,
  onReply,
  onStatusChange,
  onDelete,
}: {
  ticket: SupportTicket
  onReply: () => void
  onStatusChange: (status: string) => void
  onDelete: () => void
}) {
  const [statusSaving,  setStatusSaving]  = useState(false)
  const [deleting,      setDeleting]      = useState(false)

  const sb = STATUS_BADGE[ticket.status]
  const pb = PRIORITY_BADGE[ticket.priority]

  async function handleStatusChange(val: string) {
    setStatusSaving(true)
    try { await onStatusChange(val) } finally { setStatusSaving(false) }
  }

  async function handleDelete() {
    setDeleting(true)
    try { await onDelete() } finally { setDeleting(false) }
  }

  return (
    <div className={[
      'rounded-xl border p-4 transition-colors',
      ticket.status === 'open' ? 'bg-water-50/40 border-water-100' : 'bg-white border-gray-100',
    ].join(' ')}>
      {/* Top row */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="text-xs text-gray-400 shrink-0">#{ticket.id}</span>
          <Badge color={sb.color}>{sb.label}</Badge>
          <Badge color={pb.color}>{pb.label}</Badge>
          {ticket.user && (
            <>
              <span className="text-sm font-medium text-gray-800">{ticket.user.name}</span>
              <Badge color={ticket.user.role === 'driver' ? 'orange' : 'gray'}>{ticket.user.role}</Badge>
            </>
          )}
        </div>
        <span className="text-xs text-gray-400 shrink-0">
          {formatDistanceToNow(new Date(ticket.created_at), { addSuffix: true })}
        </span>
      </div>

      {/* Subject + message */}
      <p className="text-sm font-semibold text-gray-800 mb-1">{ticket.subject}</p>
      <p className="text-sm text-gray-600 line-clamp-2 mb-3">{ticket.message}</p>

      {/* Existing reply preview */}
      {ticket.admin_reply && (
        <div className="mb-3 rounded-lg bg-green-50 border border-green-100 p-2.5">
          <p className="text-xs font-semibold text-green-600 mb-1">Your previous reply</p>
          <p className="text-sm text-gray-600 line-clamp-2">{ticket.admin_reply}</p>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-2 flex-wrap items-center">
        <Button size="sm" onClick={onReply}>
          {ticket.admin_reply ? 'Edit Reply' : 'Reply'}
        </Button>

        <select
          value={ticket.status}
          disabled={statusSaving}
          onChange={(e) => void handleStatusChange(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-700 focus:outline-none focus:ring-2 focus:ring-water-500 disabled:opacity-50"
        >
          {STATUS_NEXT.map((s) => (
            <option key={s.value} value={s.value}>{s.label as string}</option>
          ))}
        </select>

        <Button size="sm" variant="danger" loading={deleting} onClick={() => void handleDelete()}>
          Delete
        </Button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminSupportPage(): React.JSX.Element {
  const [data,           setData]           = useState<PaginatedResponse<SupportTicket> | null>(null)
  const [loading,        setLoading]        = useState(true)
  const [statusFilter,   setStatusFilter]   = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [page,           setPage]           = useState(1)
  const [openCount,      setOpenCount]      = useState(0)
  const [replyTarget,    setReplyTarget]    = useState<SupportTicket | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, countRes] = await Promise.all([
        adminApi.supportTickets({
          status:   statusFilter   || undefined,
          priority: priorityFilter || undefined,
          page,
        }),
        adminApi.supportOpenCount(),
      ])
      setData(res)
      setOpenCount(countRes.count)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [statusFilter, priorityFilter, page])

  useEffect(() => { void load() }, [load])

  async function handleStatusChange(id: number, status: string) {
    try {
      await adminApi.updateTicketStatus(id, status)
      setData((prev) => prev
        ? { ...prev, data: prev.data.map((t) => t.id === id ? { ...t, status: status as SupportStatus } : t) }
        : prev)
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  async function handleDelete(id: number) {
    try {
      await adminApi.deleteTicket(id)
      toast.success('Ticket deleted.')
      void load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const items = data?.data ?? []

  return (
    <DashboardLayout title="Support Inbox">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              value={statusFilter}
              options={STATUS_OPTIONS}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
              className="w-40"
            />
            <Select
              value={priorityFilter}
              options={PRIORITY_OPTIONS}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(1) }}
              className="w-40"
            />
            {openCount > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-water-600 bg-water-50 border border-water-100 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-water-500 inline-block" />
                {openCount} open
              </span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>Refresh</Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <EmptyState
            emoji="🎧"
            title="No support tickets"
            description="When users submit support requests, they'll appear here."
          />
        ) : (
          <Card>
            <div className="space-y-3">
              {items.map((ticket) => (
                <TicketRow
                  key={ticket.id}
                  ticket={ticket}
                  onReply={() => setReplyTarget(ticket)}
                  onStatusChange={(status) => handleStatusChange(ticket.id, status)}
                  onDelete={() => handleDelete(ticket.id)}
                />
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

      {replyTarget && (
        <ReplyModal
          ticket={replyTarget}
          onClose={() => setReplyTarget(null)}
          onDone={() => { setReplyTarget(null); void load() }}
        />
      )}
    </DashboardLayout>
  )
}
