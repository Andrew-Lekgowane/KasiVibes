'use client'

import React, { useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { OrderCard } from '@/components/orders/OrderCard'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Card'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useDriverOrders } from '@/hooks/useOrders'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { OrderStatus } from '@/lib/types'
import toast from 'react-hot-toast'

type PendingAction = { orderId: number; status: 'in_progress' | 'delivered' } | null

export default function DriverMyOrdersPage(): React.JSX.Element {
  const { data, loading, refresh } = useDriverOrders()

  const [pending,   setPending]   = useState<PendingAction>(null)
  const [actioning, setActioning] = useState(false)

  const orders  = data?.data ?? []
  const active  = orders.filter((o) => ['accepted', 'in_progress'].includes(o.status))
  const history = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status))

  async function confirmAction(): Promise<void> {
    if (!pending) return
    setActioning(true)
    try {
      await driverApi.updateStatus(pending.orderId, { status: pending.status })
      toast.success(pending.status === 'in_progress' ? 'Delivery started!' : 'Order marked as delivered!')
      setPending(null)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActioning(false)
    }
  }

  function renderActions(orderId: number, status: OrderStatus): React.ReactNode {
    if (status === 'accepted') {
      return (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setPending({ orderId, status: 'in_progress' })}
        >
          Start Delivery
        </Button>
      )
    }
    if (status === 'in_progress') {
      return (
        <Button
          size="sm"
          onClick={() => setPending({ orderId, status: 'delivered' })}
        >
          Mark Delivered
        </Button>
      )
    }
    return null
  }

  return (
    <DashboardLayout title="My Deliveries">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {data ? `${data.total} total delivery${data.total !== 1 ? 'ies' : ''}` : ''}
          </p>
          <Button variant="secondary" size="sm" onClick={refresh}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : orders.length === 0 ? (
          <EmptyState
            emoji="🚚"
            title="No deliveries yet"
            description="Accept an order from the Available Orders page to get started."
          />
        ) : (
          <>
            {active.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
                  Active ({active.length})
                </h3>
                <div className="space-y-3">
                  {active.map((order) => (
                    <OrderCard
                      key={order.id}
                      order={order}
                      actions={renderActions(order.id, order.status)}
                    />
                  ))}
                </div>
              </section>
            )}

            {history.length > 0 && (
              <section>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
                  History ({history.length})
                </h3>
                <div className="space-y-3">
                  {history.map((order) => (
                    <OrderCard key={order.id} order={order} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        open={pending !== null}
        title={pending?.status === 'delivered' ? 'Mark as delivered?' : 'Start delivery?'}
        message={
          pending?.status === 'delivered'
            ? 'Only confirm once the customer has physically received the water. This cannot be undone.'
            : 'This will notify the customer that you are on your way.'
        }
        confirmLabel={pending?.status === 'delivered' ? 'Yes, Delivered' : 'Yes, Start'}
        loading={actioning}
        onConfirm={() => void confirmAction()}
        onCancel={() => setPending(null)}
      />
    </DashboardLayout>
  )
}
