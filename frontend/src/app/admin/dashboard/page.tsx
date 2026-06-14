'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { StatCard } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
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

  useEffect(() => {
    adminApi.orders({ page: 1 })
      .then((res) => setRecentOrders(res.data.slice(0, 6)))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoadingRecentOrders(false))
  }, [])

  return (
    <DashboardLayout title="Admin Dashboard">
      <div className="space-y-7">
        <div className="sticky-page-summary space-y-4">
          <h2 className="text-xl font-semibold text-gray-800">System Overview</h2>
          <p className="text-sm text-gray-500 mt-0.5">Platform-wide statistics at a glance.</p>

          {stats && (
            <>
            {/* Pending drivers alert */}
            {stats.pending_drivers > 0 && (
              <div className="flex items-center justify-between bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3">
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

            {/* Orders stats */}
            <section aria-labelledby="orders-heading">
              <h3 id="orders-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
                Orders
              </h3>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <StatCard label="Total Orders"   value={stats.total_orders}     color="gray"   />
                <StatCard label="Pending"         value={stats.pending_orders}   color="yellow" />
                <StatCard label="Active"          value={stats.active_orders}    color="blue"   />
                <StatCard label="Delivered"       value={stats.delivered_orders} color="green"  />
                <StatCard label="Cancelled"       value={stats.cancelled_orders} color="red"    />
              </div>
            </section>

            {/* Users stats */}
            <section aria-labelledby="users-heading">
              <h3 id="users-heading" className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
                Users
              </h3>
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <StatCard label="Customers"         value={stats.total_customers} color="blue"   />
                <StatCard label="Drivers"            value={stats.total_drivers}   color="gray"   />
                <StatCard
                  label="Pending Approvals"
                  value={stats.pending_drivers}
                  color={stats.pending_drivers > 0 ? 'red' : 'green'}
                />
              </div>
            </section>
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
                <div className="border border-gray-100 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        {['ID', 'Customer', 'Driver', 'Qty', 'Status', 'Date'].map((h) => (
                          <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-4 py-2.5 font-mono text-gray-400 text-xs">#{order.id}</td>
                          <td className="px-4 py-2.5 font-medium text-gray-800">{order.customer?.name ?? '—'}</td>
                          <td className="px-4 py-2.5 text-gray-500">{order.driver?.name ?? <Badge color="yellow">Unassigned</Badge>}</td>
                          <td className="px-4 py-2.5 text-gray-700">{order.quantity_liters.toLocaleString()} L</td>
                          <td className="px-4 py-2.5"><OrderStatusBadge status={order.status} /></td>
                          <td className="px-4 py-2.5 text-gray-400 text-xs">
                            {format(new Date(order.created_at), 'dd MMM yy')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
