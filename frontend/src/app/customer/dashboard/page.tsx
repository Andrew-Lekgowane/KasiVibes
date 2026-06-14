'use client'

import React from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState, SectionHeader } from '@/components/ui/Card'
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
      className: 'border-yellow-100 bg-yellow-50/70 text-yellow-700',
    },
    {
      label: 'Active Deliveries',
      mobileLabel: 'Active',
      value: active,
      className: 'border-water-100 bg-water-50/80 text-water-700',
    },
    {
      label: 'Delivered',
      mobileLabel: 'Delivered',
      value: delivered,
      className: 'border-green-100 bg-green-50/80 text-green-700',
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
              <Button className="w-full sm:w-auto">+ New Order</Button>
            </Link>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {stats.map((stat) => (
              <div
                key={stat.label}
                className={[
                  'rounded-lg border px-2 py-2.5 text-center shadow-card sm:px-4 sm:py-4',
                  stat.className,
                ].join(' ')}
              >
                <p className="text-lg font-bold leading-none sm:text-2xl">{stat.value}</p>
                <p className="mt-1 text-[10px] font-medium leading-tight text-gray-600 sm:text-sm">
                  <span className="sm:hidden">{stat.mobileLabel}</span>
                  <span className="hidden sm:inline">{stat.label}</span>
                </p>
              </div>
            ))}
          </div>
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
                  <Button>Order Water Now</Button>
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
