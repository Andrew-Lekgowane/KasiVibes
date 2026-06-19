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
import type { AuditLog, PaginatedResponse } from '@/lib/types'
import { formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

const ACTION_OPTIONS: SelectOption[] = [
  { value: '', label: 'All Actions' },
  { value: 'admin.created', label: 'Admin Created' },
  { value: 'admin.type_changed', label: 'Admin Type Changed' },
  { value: 'driver.approved', label: 'Driver Approved' },
  { value: 'payment.approved', label: 'Payment Approved' },
]

const ACTION_BADGE: Record<string, { label: string; color: 'blue' | 'green' | 'orange' | 'gray' }> = {
  'admin.created': { label: 'Admin', color: 'blue' },
  'admin.type_changed': { label: 'Admin Type', color: 'blue' },
  'driver.approved': { label: 'Driver', color: 'green' },
  'payment.approved': { label: 'Payment', color: 'orange' },
}

function actionBadge(log: AuditLog) {
  return ACTION_BADGE[log.action] ?? { label: log.action, color: 'gray' as const }
}

function AuditLogRow({ log }: { log: AuditLog }) {
  const badge = actionBadge(log)

  return (
    <div className="rounded-lg border border-water-100 bg-white p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge color={badge.color}>{badge.label}</Badge>
            {log.actor_admin_type && <Badge color={log.actor_admin_type === 'Super Admin' ? 'blue' : 'gray'}>{log.actor_admin_type}</Badge>}
          </div>
          <p className="mt-2 font-semibold text-gray-800">{log.description}</p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
            <span>Actor: {log.actor_name ?? 'Unknown'}</span>
            {log.target_label && <span>Target: {log.target_label}</span>}
          </div>
        </div>
        <span className="shrink-0 text-xs text-gray-400">
          {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
        </span>
      </div>
    </div>
  )
}

export default function AdminAuditLogsPage(): React.JSX.Element {
  const [data, setData] = useState<PaginatedResponse<AuditLog> | null>(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      setData(await adminApi.auditLogs({
        search: search.trim() || undefined,
        action: action || undefined,
        page,
      }))
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [action, page, search])

  useEffect(() => { void load() }, [load])

  const logs = data?.data ?? []

  return (
    <DashboardLayout title="Audit Logs">
      <div className="space-y-4">
        <Card>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
              <label className="relative w-full sm:w-80">
                <span className="sr-only">Search audit logs</span>
                <input
                  value={search}
                  placeholder="Search actor, target, or description..."
                  onChange={(event) => { setSearch(event.target.value); setPage(1) }}
                  className="h-11 w-full rounded-lg border border-water-100 bg-white px-3 text-sm text-gray-700 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-water-400 focus:ring-2 focus:ring-water-100"
                />
              </label>
              <Select
                value={action}
                options={ACTION_OPTIONS}
                onChange={(event) => { setAction(event.target.value); setPage(1) }}
                className="h-11 w-full sm:w-48"
              />
            </div>
            <Button variant="secondary" onClick={() => void load()}>Refresh</Button>
          </div>
        </Card>

        {loading ? (
          <PageLoader />
        ) : logs.length === 0 ? (
          <EmptyState
            title="No audit logs"
            description="Tracked admin actions will appear here."
          />
        ) : (
          <Card>
            <div className="space-y-3">
              {logs.map((log) => <AuditLogRow key={log.id} log={log} />)}
            </div>
            <Pagination
              currentPage={data?.current_page ?? 1}
              lastPage={data?.last_page ?? 1}
              total={data?.total}
              onPrev={() => setPage((current) => current - 1)}
              onNext={() => setPage((current) => current + 1)}
            />
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
