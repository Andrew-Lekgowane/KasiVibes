'use client'

import React from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { OrderCard } from '@/components/orders/OrderCard'
import { useMyOrders } from '@/hooks/useOrders'

export default function CustomerOrdersPage(): React.JSX.Element {
  const { data, loading, page, setPage } = useMyOrders()
  const orders = data?.data ?? []

  return (
    <DashboardLayout title="My Orders">
      <div className="space-y-5">
        <div className="sticky-page-summary flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-500">
            {data ? `${data.total} total order${data.total !== 1 ? 's' : ''}` : ''}
          </p>
          <Link href="/customer/orders/new" className="w-full sm:w-auto">
            <Button size="sm" className="w-full sm:w-auto">+ New Order</Button>
          </Link>
        </div>

        {loading ? (
          <PageLoader />
        ) : orders.length === 0 ? (
          <EmptyState
            emoji="📦"
            title="No orders found"
            description="Your order history will appear here."
            action={
              <Link href="/customer/orders/new">
                <Button size="sm">Place First Order</Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="space-y-3 pt-1">
              {orders.map((order) => (
                <OrderCard key={order.id} order={order} linkToDetail />
              ))}
            </div>

            {data && (
              <Pagination
                currentPage={data.current_page}
                lastPage={data.last_page}
                total={data.total}
                onPrev={() => setPage(page - 1)}
                onNext={() => setPage(page + 1)}
              />
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
