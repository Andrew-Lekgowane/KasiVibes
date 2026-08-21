'use client'

import React, { useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { OrderCard } from '@/components/orders/OrderCard'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Card'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useDriverOrders } from '@/hooks/useOrders'
import { DriverApprovalPending } from '@/components/driver/DriverApprovalPending'
import { useAuth } from '@/context/AuthContext'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { OrderStatus } from '@/lib/types'
import toast from 'react-hot-toast'

type PendingAction = { orderId: number; action: 'in_progress' | 'release' | 'complete' } | null

export default function DriverMyOrdersPage(): React.JSX.Element {
  const { user } = useAuth()
  const driverApproved = Boolean(user?.driver_profile?.is_approved)
  const { data, loading, refresh } = useDriverOrders(driverApproved)

  const [pending,   setPending]   = useState<PendingAction>(null)
  const [actioning, setActioning] = useState(false)

  const orders  = data?.data ?? []
  const active  = orders.filter((o) => ['accepted', 'ready', 'in_progress'].includes(o.status))
  const history = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status))

  async function confirmAction(): Promise<void> {
    if (!pending) return
    setActioning(true)
    try {
      if (pending.action === 'release') {
        await driverApi.releaseOrder(pending.orderId)
        toast.success('Order released back to available pool.')
      } else if (pending.action === 'complete') {
        await driverApi.confirmDelivery(pending.orderId)
        toast.success('Delivery confirmed. You can accept another order.')
      } else {
        await driverApi.updateStatus(pending.orderId, { status: pending.action })
        toast.success('Delivery started!')
      }
      setPending(null)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActioning(false)
    }
  }

  function renderActions(orderId: number, status: OrderStatus): React.ReactNode {
    if (status === 'accepted' || status === 'ready') {
      return (
        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="secondary"
            className="order-water-attention"
            onClick={() => setPending({ orderId, action: 'in_progress' })}
          >
            Start Delivery
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPending({ orderId, action: 'release' })}
          >
            Release Order
          </Button>
        </div>
      )
    }
    if (status === 'in_progress') {
      return (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            size="sm"
            className="order-water-attention"
            onClick={() => setPending({ orderId, action: 'complete' })}
          >
            Confirm Delivered
          </Button>
        </div>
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

        {!driverApproved ? (
          <DriverApprovalPending />
        ) : loading ? (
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
                      showNavigation
                      showCreatedTime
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
                    <OrderCard key={order.id} order={order} showNavigation showCreatedTime />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      <ConfirmModal
        open={pending !== null}
        title={
          pending?.action === 'release'
            ? 'Release this order?'
            : pending?.action === 'complete'
            ? 'Confirm delivered?'
            : 'Start delivery?'
        }
        message={
          pending?.action === 'release'
            ? 'The order will go back to the available pool and other drivers will be able to accept it.'
            : pending?.action === 'complete'
            ? 'Confirm only after you have delivered the water. This closes the active job so you can take another order.'
            : 'This will notify the customer that you are on your way.'
        }
        confirmLabel={
          pending?.action === 'release'
            ? 'Yes, Release'
            : pending?.action === 'complete'
            ? 'Yes, Delivered'
            : 'Yes, Start'
        }
        variant={pending?.action === 'release' ? 'danger' : 'primary'}
        loading={actioning}
        onConfirm={() => void confirmAction()}
        onCancel={() => setPending(null)}
      />
    </DashboardLayout>
  )
}
