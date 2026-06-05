'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { Feedback, FeedbackType, PaginatedResponse } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────

const TYPE_OPTIONS: SelectOption[] = [
  { value: '',           label: 'All Types'     },
  { value: 'feedback',   label: '💬 Feedback'   },
  { value: 'suggestion', label: '💡 Suggestions' },
  { value: 'bug',        label: '🐛 Bug Reports' },
]

const TYPE_BADGE: Record<FeedbackType, { color: 'blue' | 'yellow' | 'red'; label: string }> = {
  feedback:   { color: 'blue',   label: '💬 Feedback'   },
  suggestion: { color: 'yellow', label: '💡 Suggestion'  },
  bug:        { color: 'red',    label: '🐛 Bug'         },
}

const ROLE_COLOR: Record<string, 'blue' | 'orange' | 'gray'> = {
  admin: 'blue', driver: 'orange', customer: 'gray',
}

// ─── Feedback card ────────────────────────────────────────────────────────────

function FeedbackCard({
  item,
  onMarkRead,
  onDelete,
}: {
  item: Feedback
  onMarkRead: () => void
  onDelete: () => void
}) {
  const [deleting, setDeleting] = useState(false)
  const [marking,  setMarking]  = useState(false)

  const tb = TYPE_BADGE[item.type]

  async function handleMarkRead() {
    setMarking(true)
    try { await onMarkRead() } finally { setMarking(false) }
  }

  async function handleDelete() {
    setDeleting(true)
    try { await onDelete() } finally { setDeleting(false) }
  }

  return (
    <div className={['rounded-xl border p-4 transition-colors', item.is_read ? 'bg-white border-gray-100' : 'bg-water-50/40 border-water-100'].join(' ')}>
      {/* Header row */}
      <div className="flex items-start justify-between gap-3 flex-wrap mb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge color={tb.color}>{tb.label}</Badge>
          {!item.is_read && (
            <span className="inline-block w-2 h-2 rounded-full bg-water-500" title="Unread" />
          )}
          {item.user && (
            <>
              <span className="text-sm font-medium text-gray-800">{item.user.name}</span>
              <Badge color={ROLE_COLOR[item.user.role] ?? 'gray'}>{item.user.role}</Badge>
            </>
          )}
        </div>
        <span className="text-xs text-gray-400 shrink-0">
          {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
        </span>
      </div>

      {/* Message */}
      <p className="text-sm text-gray-700 whitespace-pre-wrap leading-relaxed">{item.message}</p>

      {/* Actions */}
      <div className="flex gap-2 mt-3">
        {!item.is_read && (
          <Button size="sm" variant="secondary" loading={marking} onClick={() => void handleMarkRead()}>
            Mark as Read
          </Button>
        )}
        <Button size="sm" variant="danger" loading={deleting} onClick={() => void handleDelete()}>
          Delete
        </Button>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminFeedbackPage(): React.JSX.Element {
  const [data,       setData]       = useState<PaginatedResponse<Feedback> | null>(null)
  const [loading,    setLoading]    = useState(true)
  const [typeFilter, setTypeFilter] = useState('')
  const [page,       setPage]       = useState(1)
  const [unread,     setUnread]     = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [res, countRes] = await Promise.all([
        adminApi.feedbacks({ type: typeFilter || undefined, page }),
        adminApi.feedbackUnreadCount(),
      ])
      setData(res)
      setUnread(countRes.count)
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [typeFilter, page])

  useEffect(() => { void load() }, [load])

  async function markRead(id: number) {
    try {
      await adminApi.markFeedbackRead(id)
      setData((prev) => prev
        ? { ...prev, data: prev.data.map((f) => f.id === id ? { ...f, is_read: true } : f) }
        : prev)
      setUnread((n) => Math.max(0, n - 1))
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  async function deleteFeedback(id: number) {
    try {
      await adminApi.deleteFeedback(id)
      toast.success('Deleted.')
      void load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    }
  }

  const items = data?.data ?? []

  return (
    <DashboardLayout title="Feedback Inbox">
      <div className="space-y-4">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <Select
              value={typeFilter}
              options={TYPE_OPTIONS}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1) }}
              className="w-44"
            />
            {unread > 0 && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-water-600 bg-water-50 border border-water-100 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-water-500 inline-block" />
                {unread} unread
              </span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => void load()}>Refresh</Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : items.length === 0 ? (
          <EmptyState
            emoji="📭"
            title="No feedback yet"
            description="When users submit feedback or suggestions, they'll appear here."
          />
        ) : (
          <Card>
            <div className="space-y-3">
              {items.map((item) => (
                <FeedbackCard
                  key={item.id}
                  item={item}
                  onMarkRead={() => markRead(item.id)}
                  onDelete={() => deleteFeedback(item.id)}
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
    </DashboardLayout>
  )
}
