'use client'

import React, { useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { OrderCard } from '@/components/orders/OrderCard'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Card'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useDriverOrders } from '@/hooks/useOrders'
import { useAuth } from '@/context/AuthContext'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { OrderStatus } from '@/lib/types'
import toast from 'react-hot-toast'

type PendingAction = { orderId: number; action: 'in_progress' | 'release' } | null

export default function DriverMyOrdersPage(): React.JSX.Element {
  const { user } = useAuth()
  const driverApproved = Boolean(user?.driver_profile?.is_approved)
  const { data, loading, refresh } = useDriverOrders(driverApproved)

  const [pending,   setPending]   = useState<PendingAction>(null)
  const [actioning, setActioning] = useState(false)

  const orders  = data?.data ?? []
  const active  = orders.filter((o) => ['accepted', 'in_progress'].includes(o.status))
  const history = orders.filter((o) => ['delivered', 'cancelled'].includes(o.status))

  async function confirmAction(): Promise<void> {
    if (!pending) return
    setActioning(true)
    try {
      if (pending.action === 'release') {
        await driverApi.releaseOrder(pending.orderId)
        toast.success('Order released back to available pool.')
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
    if (status === 'accepted') {
      return (
        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="secondary"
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
        <div className="rounded-lg border border-water-100 bg-water-50 px-3 py-2 text-sm font-medium text-water-700">
          Awaiting customer confirmation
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
          <EmptyState
            title="Approval required"
            description="Your deliveries will appear here after an admin approves your driver account."
          />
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
            : 'Start delivery?'
        }
        message={
          pending?.action === 'release'
            ? 'The order will go back to the available pool and other drivers will be able to accept it.'
            : 'This will notify the customer that you are on your way.'
        }
        confirmLabel={
          pending?.action === 'release'
            ? 'Yes, Release'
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
