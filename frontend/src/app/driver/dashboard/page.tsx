'use client'

import React, { useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard, EmptyState, SectionHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { OrderCard } from '@/components/orders/OrderCard'
import { useAvailableOrders, useDriverOrders } from '@/hooks/useOrders'
import { useAuth } from '@/context/AuthContext'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { DriverPaymentStats, OrderStatus } from '@/lib/types'
import toast from 'react-hot-toast'

type PendingAction =
  | { type: 'accept';    orderId: number }
  | { type: 'release';   orderId: number }
  | { type: 'start';     orderId: number }
  | { type: 'delivered'; orderId: number }
  | null

const ACTION_CONFIG: Record<
  'accept' | 'release' | 'start' | 'delivered',
  { title: string; message: string; confirmLabel: string; variant: 'primary' | 'danger' }
> = {
  accept: {
    title:        'Accept this order?',
    message:      'You will be responsible for delivering this order. Make sure you can fulfil it before accepting.',
    confirmLabel: 'Yes, Accept',
    variant:      'primary',
  },
  release: {
    title:        'Release this order?',
    message:      'The order will go back to the available pool and other drivers will be able to accept it.',
    confirmLabel: 'Yes, Release',
    variant:      'danger',
  },
  start: {
    title:        'Start delivery?',
    message:      'This will mark the order as in progress and notify the customer that you are on your way.',
    confirmLabel: 'Yes, Start Delivery',
    variant:      'primary',
  },
  delivered: {
    title:        'Mark as delivered?',
    message:      'Only confirm once the customer has physically received the water. This action cannot be undone.',
    confirmLabel: 'Yes, Delivered',
    variant:      'primary',
  },
}

export default function DriverDashboard(): React.JSX.Element {
  const { user } = useAuth()

  const {
    data: available,
    loading: loadingAvailable,
    page: availablePage,
    setPage: setAvailablePage,
    refresh: refreshAvailable,
  } = useAvailableOrders()
  const { data: mine,      loading: loadingMine,      refresh: refreshMine      } = useDriverOrders()

  const myOrders   = mine?.data ?? []
  const active     = myOrders.filter((o) => ['accepted', 'in_progress'].includes(o.status))
  const delivered  = myOrders.filter((o) => o.status === 'delivered').length
  const totalAvail = available?.total ?? 0

  const [pending,   setPending]   = useState<PendingAction>(null)
  const [actioning, setActioning] = useState(false)
  const [paymentStats, setPaymentStats] = useState<DriverPaymentStats | null>(null)

  React.useEffect(() => {
    driverApi.paymentStats()
      .then(setPaymentStats)
      .catch(() => {
        // Dashboard warnings are helpful, but order actions still surface hard policy errors.
      })
  }, [])

  function request(action: PendingAction) {
    setPending(action)
  }

  async function confirm(): Promise<void> {
    if (!pending) return
    setActioning(true)
    try {
      if (pending.type === 'accept') {
        await driverApi.acceptOrder(pending.orderId)
        toast.success('Order accepted!')
        refreshAvailable()
        refreshMine()
      } else if (pending.type === 'release') {
        await driverApi.releaseOrder(pending.orderId)
        toast.success('Order released back to available pool.')
        refreshAvailable()
        refreshMine()
      } else {
        const status: OrderStatus = pending.type === 'start' ? 'in_progress' : 'delivered'
        await driverApi.updateStatus(pending.orderId, { status })
        toast.success(pending.type === 'start' ? 'Delivery started!' : 'Order marked as delivered!')
        refreshMine()
      }
      setPending(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActioning(false)
    }
  }

  const cfg = pending ? ACTION_CONFIG[pending.type] : null

  return (
    <DashboardLayout title="Driver Dashboard">
      <div className="space-y-6">
        <div className="sticky-page-summary space-y-4">
          {/* Welcome */}
          <div>
            <h2 className="text-xl font-semibold text-gray-800">
              Hello, {user?.name?.split(' ')[0]}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {totalAvail > 0
                ? `${totalAvail} order${totalAvail > 1 ? 's' : ''} available to accept.`
                : 'No available orders right now.'}
            </p>
          </div>

          {paymentStats?.payment_warning_message && (
            <Card className={paymentStats.payment_warning_level === 'blocked' ? 'border-red-100 bg-red-50/80' : 'border-yellow-100 bg-yellow-50/80'}>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className={['text-sm font-bold', paymentStats.payment_warning_level === 'blocked' ? 'text-red-800' : 'text-yellow-900'].join(' ')}>
                    {paymentStats.payment_warning_level === 'blocked' ? 'Payment limit reached' : 'Getting close to payment limit'}
                  </p>
                  <p className={['mt-1 text-sm', paymentStats.payment_warning_level === 'blocked' ? 'text-red-700' : 'text-yellow-800'].join(' ')}>
                    {paymentStats.payment_warning_message}
                  </p>
                </div>
                <div className="text-right text-xs font-semibold text-gray-500">
                  <p>{paymentStats.threshold_percent}% used</p>
                  <p>
                    {`R ${paymentStats.balance_outstanding.toFixed(2)}`} / {`R ${paymentStats.payment_threshold.toFixed(2)}`}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Available Orders"  value={totalAvail}    color="yellow" />
            <StatCard label="Active Deliveries" value={active.length} color="blue"   />
            <StatCard label="Delivered"         value={delivered}     color="green"  />
          </div>
        </div>

        {/* Active deliveries */}
        {active.length > 0 && (
          <div>
            <SectionHeader title="Active Deliveries" />
            <div className="space-y-3">
              {active.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showNavigation
                  actions={
                    <>
                      {order.status === 'accepted' && (
                        <>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => request({ type: 'start', orderId: order.id })}
                          >
                            Start Delivery
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => request({ type: 'release', orderId: order.id })}
                          >
                            Release Order
                          </Button>
                        </>
                      )}
                      {order.status === 'in_progress' && (
                        <Button
                          size="sm"
                          onClick={() => request({ type: 'delivered', orderId: order.id })}
                        >
                          Mark Delivered
                        </Button>
                      )}
                    </>
                  }
                />
              ))}
            </div>
          </div>
        )}

        {/* Available orders */}
        <div>
          <SectionHeader
            title="Available Orders"
            action={
              <Button variant="ghost" size="sm" onClick={refreshAvailable}>
                Refresh
              </Button>
            }
          />

          {loadingAvailable ? (
            <PageLoader />
          ) : (available?.data ?? []).length === 0 ? (
            <EmptyState
              emoji="🚰"
              title="No orders available"
              description="Check back soon — new orders will appear here."
            />
          ) : (
            <div className="space-y-3">
              {(available?.data ?? []).map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  actions={
                    <Button size="sm" onClick={() => request({ type: 'accept', orderId: order.id })}>
                      Accept Order
                    </Button>
                  }
                />
              ))}
              {available && (
                <Pagination
                  currentPage={available.current_page}
                  lastPage={available.last_page}
                  total={available.total}
                  onPrev={() => setAvailablePage(availablePage - 1)}
                  onNext={() => setAvailablePage(availablePage + 1)}
                />
              )}
            </div>
          )}
        </div>
      </div>

      {cfg && (
        <ConfirmModal
          open={pending !== null}
          title={cfg.title}
          message={cfg.message}
          confirmLabel={cfg.confirmLabel}
          variant={cfg.variant}
          loading={actioning}
          onConfirm={() => void confirm()}
          onCancel={() => setPending(null)}
        />
      )}
    </DashboardLayout>
  )
}
