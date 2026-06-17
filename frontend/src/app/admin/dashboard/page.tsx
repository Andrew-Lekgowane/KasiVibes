'use client'

import React, { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { CompactStatGrid } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import {
  Table,
  TableBody,
  TableCell,
  TableCheckbox,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge'
import { useAdminStats } from '@/hooks/useAdminStats'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { Order } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

export default function AdminDashboard(): React.JSX.Element {
  const { stats, loading } = useAdminStats()

  const [recentOrders,        setRecentOrders]        = useState<Order[]>([])
  const [loadingRecentOrders, setLoadingRecentOrders] = useState(true)
  const [recentSearch, setRecentSearch] = useState('')
  const [selectedRecentOrderIds, setSelectedRecentOrderIds] = useState<number[]>([])
  const [bulkDeletingRecent, setBulkDeletingRecent] = useState(false)

  const loadRecentOrders = useCallback(() => {
    setLoadingRecentOrders(true)
    adminApi.orders({ page: 1 })
      .then((res) => setRecentOrders(res.data.slice(0, 6)))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoadingRecentOrders(false))
  }, [])

  useEffect(() => { loadRecentOrders() }, [loadRecentOrders])
  useEffect(() => { setSelectedRecentOrderIds([]) }, [recentSearch])

  const visibleRecentOrders = recentSearch.trim()
    ? recentOrders.filter((order) => {
      const needle = recentSearch.trim().toLowerCase()
      return [
        String(order.id),
        order.customer?.name ?? '',
        order.driver?.name ?? '',
        order.address ?? '',
        order.status,
      ].some((value) => value.toLowerCase().includes(needle))
    })
    : recentOrders
  const visibleRecentOrderIds = visibleRecentOrders.map((order) => order.id)
  const selectedRecentOrderCount = selectedRecentOrderIds.length
  const allVisibleRecentSelected = visibleRecentOrderIds.length > 0 && visibleRecentOrderIds.every((id) => selectedRecentOrderIds.includes(id))
  const someVisibleRecentSelected = !allVisibleRecentSelected && visibleRecentOrderIds.some((id) => selectedRecentOrderIds.includes(id))

  function toggleVisibleRecentOrders(checked: boolean) {
    setSelectedRecentOrderIds((current) => {
      const withoutVisible = current.filter((id) => !visibleRecentOrderIds.includes(id))
      return checked ? [...withoutVisible, ...visibleRecentOrderIds] : withoutVisible
    })
  }

  function toggleRecentOrderSelection(orderId: number, checked: boolean) {
    setSelectedRecentOrderIds((current) => (
      checked
        ? Array.from(new Set([...current, orderId]))
        : current.filter((id) => id !== orderId)
    ))
  }

  async function cancelSelectedRecentOrders(): Promise<void> {
    const selected = visibleRecentOrders.filter((order) => (
      selectedRecentOrderIds.includes(order.id) && !['delivered', 'cancelled'].includes(order.status)
    ))

    if (selected.length === 0) {
      toast.error('Select at least one active order to cancel.')
      return
    }

    setBulkDeletingRecent(true)
    try {
      await Promise.all(selected.map((order) => (
        adminApi.updateOrderStatus(order.id, { status: 'cancelled', note: 'Bulk cancelled by admin' })
      )))
      toast.success(`${selected.length} order${selected.length === 1 ? '' : 's'} cancelled.`)
      setSelectedRecentOrderIds([])
      loadRecentOrders()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setBulkDeletingRecent(false)
    }
  }

  return (
    <DashboardLayout title="Admin Dashboard">
      <div className="space-y-7">
        <div className="sticky-page-summary space-y-3">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">System Overview</h2>
            <p className="mt-0.5 text-sm text-gray-500">Platform-wide statistics at a glance.</p>
          </div>

          {stats && (
            <>
            {/* Pending drivers alert */}
            {stats.pending_drivers > 0 && (
              <div className="flex flex-col gap-2 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4 sm:py-3">
                <div className="flex items-center gap-3">
                  <span className="text-yellow-500">
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                  </span>
                  <p className="text-sm font-medium text-yellow-800">
                    {stats.pending_drivers} driver application{stats.pending_drivers !== 1 ? 's' : ''} waiting for review
                  </p>
                </div>
                <Link href="/admin/drivers">
                  <Button size="sm" variant="secondary">Review Now</Button>
                </Link>
              </div>
            )}

            <CompactStatGrid
              className="grid-cols-3 sm:grid-cols-4 lg:grid-cols-8"
              items={[
                { label: 'Total Orders', value: stats.total_orders, color: 'gray', mobileLabel: 'Orders' },
                { label: 'Pending', value: stats.pending_orders, color: 'yellow' },
                { label: 'Active', value: stats.active_orders, color: 'blue' },
                { label: 'Delivered', value: stats.delivered_orders, color: 'green' },
                { label: 'Cancelled', value: stats.cancelled_orders, color: 'red' },
                { label: 'Customers', value: stats.total_customers, color: 'blue' },
                { label: 'Drivers', value: stats.total_drivers, color: 'gray' },
                { label: 'Pending Approvals', value: stats.pending_drivers, color: stats.pending_drivers > 0 ? 'red' : 'green', mobileLabel: 'Approvals' },
              ]}
            />
            </>
          )}
        </div>

        {loading || !stats ? (
          <PageLoader />
        ) : (
          <>

            {/* Recent orders */}
            <section aria-labelledby="recent-heading">
              <div className="flex items-center justify-between mb-3">
                <h3 id="recent-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-400">
                  Recent Orders
                </h3>
                <Link href="/admin/orders">
                  <Button size="sm" variant="ghost">View All</Button>
                </Link>
              </div>

              {loadingRecentOrders ? (
                <div className="text-sm text-gray-400 py-4 text-center">Loading…</div>
              ) : recentOrders.length === 0 ? (
                <div className="text-sm text-gray-400 py-4 text-center">No orders yet.</div>
              ) : (
                <Table
                  minWidth="720px"
                  toolbar={
                    <TableToolbar
                      searchValue={recentSearch}
                      searchPlaceholder="Search ID, customer or driver..."
                      onSearchChange={setRecentSearch}
                      primaryActions={[
                        {
                          label: 'Delete Selected',
                          variant: 'danger',
                          icon: 'trash',
                          count: selectedRecentOrderCount,
                          disabled: selectedRecentOrderCount === 0 || bulkDeletingRecent,
                          onClick: () => void cancelSelectedRecentOrders(),
                        },
                      ]}
                      secondaryActions={[
                        {
                          label: 'View',
                          icon: 'grid',
                          onClick: () => { window.location.href = '/admin/orders' },
                        },
                      ]}
                    />
                  }
                  footer={
                    <TablePaginationFooter
                      currentPage={1}
                      lastPage={1}
                      total={visibleRecentOrders.length}
                      perPage={6}
                      itemLabel="orders"
                      onPrev={() => undefined}
                      onNext={() => undefined}
                    />
                  }
                >
                  <TableHead
                    columns={[
                      {
                        key: 'select',
                        label: (
                          <TableCheckbox
                            checked={allVisibleRecentSelected}
                            indeterminate={someVisibleRecentSelected}
                            label="Select visible recent orders"
                            onChange={toggleVisibleRecentOrders}
                          />
                        ),
                        className: 'w-12 px-3',
                      },
                      'ID',
                      'Customer',
                      'Driver',
                      'Qty',
                      'Status',
                      'Date',
                    ]}
                  />
                  <TableBody>
                    {visibleRecentOrders.map((order) => (
                      <TableRow key={order.id} selected={selectedRecentOrderIds.includes(order.id)}>
                        <TableCell className="w-12 px-3">
                          <TableCheckbox
                            checked={selectedRecentOrderIds.includes(order.id)}
                            label={`Select order ${order.id}`}
                            onChange={(checked) => toggleRecentOrderSelection(order.id, checked)}
                          />
                        </TableCell>
                        <TableCell className="font-mono text-xs text-gray-400">#{order.id}</TableCell>
                        <TableCell className="font-medium text-gray-800">{order.customer?.name ?? '—'}</TableCell>
                        <TableCell className="text-gray-500">{order.driver?.name ?? <Badge color="yellow">Unassigned</Badge>}</TableCell>
                        <TableCell>{order.quantity_liters.toLocaleString()} L</TableCell>
                        <TableCell><OrderStatusBadge status={order.status} /></TableCell>
                        <TableCell className="text-xs text-gray-400">
                          {format(new Date(order.created_at), 'dd MMM yy')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
