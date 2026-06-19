'use client'

import React from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { CompactStatGrid, EmptyState, SectionHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { OrderCard } from '@/components/orders/OrderCard'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useMyOrders } from '@/hooks/useOrders'
import { useAuth } from '@/context/AuthContext'

export default function CustomerDashboard(): React.JSX.Element {
  const { user }              = useAuth()
  const { data, loading }     = useMyOrders()

  const orders    = data?.data ?? []
  const pending   = orders.filter((o) => o.status === 'pending').length
  const active    = orders.filter((o) => ['accepted', 'in_progress'].includes(o.status)).length
  const delivered = orders.filter((o) => o.status === 'delivered').length
  const stats = [
    {
      label: 'Pending Orders',
      mobileLabel: 'Pending',
      value: pending,
      color: 'yellow' as const,
    },
    {
      label: 'Active Deliveries',
      mobileLabel: 'Active',
      value: active,
      color: 'blue' as const,
    },
    {
      label: 'Delivered',
      mobileLabel: 'Delivered',
      value: delivered,
      color: 'green' as const,
    },
  ]

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        <div className="sticky-page-summary space-y-4">
          {/* Welcome banner */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold text-gray-800">
                Welcome back, {user?.name?.split(' ')[0]}
              </h2>
              <p className="text-sm text-gray-500 mt-0.5">Track your water deliveries below.</p>
            </div>
            <Link href="/customer/orders/new" className="w-full sm:w-auto">
              <Button className="order-water-attention w-full sm:w-auto">
                <span aria-hidden="true">🚰</span>
                Order Water Now
              </Button>
            </Link>
          </div>

          {/* Stats */}
          <CompactStatGrid items={stats} className="grid-cols-3" />
        </div>

        {/* Recent orders */}
        <div>
          <SectionHeader
            title="Recent Orders"
            action={
              <Link href="/customer/orders" className="text-sm text-water-600 hover:underline">
                View all
              </Link>
            }
          />

          {loading ? (
            <PageLoader />
          ) : orders.length === 0 ? (
            <EmptyState
              emoji="💧"
              title="No orders yet"
              description="Place your first water delivery and a driver will pick it up."
              action={
                <Link href="/customer/orders/new">
                  <Button className="order-water-attention">
                    <span aria-hidden="true">🚰</span>
                    Order Water Now
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {orders.slice(0, 6).map((order) => (
                <OrderCard key={order.id} order={order} linkToDetail />
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
