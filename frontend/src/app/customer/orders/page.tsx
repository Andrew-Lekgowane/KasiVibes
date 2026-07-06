'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { OrderCard } from '@/components/orders/OrderCard'
import { useMyOrders } from '@/hooks/useOrders'
import { getErrorMessage, orderApi } from '@/lib/api'
import toast from 'react-hot-toast'

export default function CustomerOrdersPage(): React.JSX.Element {
  const { data, loading, page, setPage, refresh } = useMyOrders()
  const [deliveryOrderId, setDeliveryOrderId] = useState<number | null>(null)
  const [confirmingDelivery, setConfirmingDelivery] = useState(false)
  const orders = data?.data ?? []

  async function confirmDelivery(): Promise<void> {
    if (deliveryOrderId === null) return

    setConfirmingDelivery(true)
    try {
      await orderApi.confirmDelivery(deliveryOrderId)
      toast.success('Delivery confirmation recorded. Thank you!')
      setDeliveryOrderId(null)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setConfirmingDelivery(false)
    }
  }

  return (
    <DashboardLayout title="My Orders">
      <div className="space-y-5">
        <div className="sticky-page-summary flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-gray-500">
            {data ? `${data.total} total order${data.total !== 1 ? 's' : ''}` : ''}
          </p>
          <Link href="/customer/orders/new" className="w-full sm:w-auto">
            <Button size="sm" className="order-water-attention w-full sm:w-auto">
              <span aria-hidden="true">🚰</span>
              Order Water Now
            </Button>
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
                <Button size="sm" className="order-water-attention">
                  <span aria-hidden="true">🚰</span>
                  Order Water Now
                </Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="space-y-3 pt-1">
              {orders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  linkToDetail
                  showTrackingLink
                  actions={
                    ['in_progress', 'delivered'].includes(order.status) && !order.customer_delivery_confirmed_at ? (
                      <Button size="sm" onClick={() => setDeliveryOrderId(order.id)}>
                        Confirm Delivery
                      </Button>
                    ) : null
                  }
                />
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

      <ConfirmModal
        open={deliveryOrderId !== null}
        title="Confirm delivery?"
        message="Confirm only after you have received the water. This records your confirmation for admin review."
        confirmLabel="Yes, Confirm Delivery"
        loading={confirmingDelivery}
        onConfirm={() => void confirmDelivery()}
        onCancel={() => setDeliveryOrderId(null)}
      />
    </DashboardLayout>
  )
}
