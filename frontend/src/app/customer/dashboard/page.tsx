'use client'

import React from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { StatCard, EmptyState, SectionHeader } from '@/components/ui/Card'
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

  return (
    <DashboardLayout title="Dashboard">
      <div className="space-y-6">
        {/* Welcome banner */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">
              Welcome back, {user?.name?.split(' ')[0]} 👋
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">Track your water deliveries below.</p>
          </div>
          <Link href="/customer/orders/new">
            <Button>+ New Order</Button>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard
            label="Pending Orders"
            value={pending}
            color="yellow"
            icon={
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <StatCard
            label="Active Deliveries"
            value={active}
            color="blue"
            icon={
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            }
          />
          <StatCard
            label="Delivered"
            value={delivered}
            color="green"
            icon={
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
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
              {orders.slice(0, 5).map((order) => (
                <OrderCard key={order.id} order={order} linkToDetail />
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
