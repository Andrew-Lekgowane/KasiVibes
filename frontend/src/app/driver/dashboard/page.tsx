'use client'

import React, { useCallback, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { CompactStatGrid, EmptyState, SectionHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { OrderCard } from '@/components/orders/OrderCard'
import { DriverPaymentWarningCard } from '@/components/payments/DriverPaymentWarningCard'
import { SubmitPaymentModal } from '@/components/payments/SubmitPaymentModal'
import { useAvailableOrders, useDriverOrders } from '@/hooks/useOrders'
import { useAuth } from '@/context/AuthContext'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { DriverPaymentStats } from '@/lib/types'
import toast from 'react-hot-toast'

type PendingAction =
  | { type: 'accept';    orderId: number }
  | { type: 'release';   orderId: number }
  | { type: 'start';     orderId: number }
  | { type: 'complete';  orderId: number }
  | null

const ACTION_CONFIG: Record<
  'accept' | 'release' | 'start' | 'complete',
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
  complete: {
    title:        'Confirm delivered?',
    message:      'Confirm only after you have delivered the water. This closes the active job so you can take another order.',
    confirmLabel: 'Yes, Delivered',
    variant:      'primary',
  },
}

export default function DriverDashboard(): React.JSX.Element {
  const { user } = useAuth()
  const driverApproved = Boolean(user?.driver_profile?.is_approved)

  const {
    data: available,
    loading: loadingAvailable,
    page: availablePage,
    setPage: setAvailablePage,
    refresh: refreshAvailable,
  } = useAvailableOrders(driverApproved)
  const { data: mine,      refresh: refreshMine      } = useDriverOrders(driverApproved)

  const myOrders   = mine?.data ?? []
  const active     = myOrders.filter((o) => ['accepted', 'in_progress'].includes(o.status))
  const delivered  = myOrders.filter((o) => o.status === 'delivered').length
  const totalAvail = available?.total ?? 0

  const [pending,   setPending]   = useState<PendingAction>(null)
  const [actioning, setActioning] = useState(false)
  const [paymentStats, setPaymentStats] = useState<DriverPaymentStats | null>(null)
  const [showSubmitPayment, setShowSubmitPayment] = useState(false)

  const loadPaymentStats = useCallback(() => {
    if (!driverApproved) {
      setPaymentStats(null)
      return
    }

    driverApi.paymentStats()
      .then(setPaymentStats)
      .catch(() => {
        // Dashboard warnings are helpful, but order actions still surface hard policy errors.
      })
  }, [driverApproved])

  React.useEffect(() => { loadPaymentStats() }, [loadPaymentStats])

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
      } else if (pending.type === 'start') {
        await driverApi.updateStatus(pending.orderId, { status: 'in_progress' })
        toast.success('Delivery started!')
        refreshMine()
      } else {
        await driverApi.confirmDelivery(pending.orderId)
        toast.success('Delivery confirmed. You can accept another order.')
        refreshAvailable()
        refreshMine()
        loadPaymentStats()
      }
      setPending(null)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setActioning(false)
    }
  }

  const cfg = pending ? ACTION_CONFIG[pending.type] : null
  const stats = [
    {
      label: 'Available',
      value: totalAvail,
      color: 'yellow' as const,
    },
    {
      label: 'Active',
      value: active.length,
      color: 'blue' as const,
    },
    {
      label: 'Delivered',
      value: delivered,
      color: 'green' as const,
    },
  ]

  return (
    <DashboardLayout title="Driver Dashboard">
      <div className="space-y-6">
        <div className="sticky-page-summary space-y-3">
          {/* Welcome */}
          <div>
            <h2 className="text-xl font-semibold text-gray-800">
              Hello, {user?.name?.split(' ')[0]}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {!driverApproved
                ? 'Your driver account is waiting for admin approval.'
                : totalAvail > 0
                ? `${totalAvail} order${totalAvail > 1 ? 's' : ''} available to accept.`
                : 'No available orders right now.'}
            </p>
          </div>

          {!driverApproved && (
            <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-3">
              <p className="text-sm font-semibold text-yellow-900">Admin approval pending</p>
              <p className="mt-1 text-sm text-yellow-800">
                You can sign in now, but accepting and managing delivery orders unlocks after an admin approves your driver account.
              </p>
            </div>
          )}

          {paymentStats && (
            <DriverPaymentWarningCard
              level={paymentStats.payment_warning_level}
              message={paymentStats.payment_warning_message}
              thresholdPercent={paymentStats.threshold_percent}
              balanceOutstanding={paymentStats.balance_outstanding}
              paymentThreshold={paymentStats.payment_threshold}
              onSubmitPayment={() => setShowSubmitPayment(true)}
              actionLabel={paymentStats.payment_warning_level === 'blocked' ? 'Pay Now' : 'Submit Payment'}
            />
          )}

          {/* Stats */}
          {driverApproved && <CompactStatGrid items={stats} className="grid-cols-3" />}
        </div>

        {/* Active deliveries */}
        {driverApproved && active.length > 0 && (
          <div>
            <SectionHeader title="Active Deliveries" />
            <div className="space-y-3">
              {active.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  showNavigation
                  showCreatedTime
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
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          {order.customer_delivery_confirmed_at && (
                            <span className="rounded-lg border border-green-100 bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
                              Customer confirmed
                            </span>
                          )}
                          <Button
                            size="sm"
                            onClick={() => request({ type: 'complete', orderId: order.id })}
                          >
                            Confirm Delivered
                          </Button>
                        </div>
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

          {!driverApproved ? (
            <EmptyState
              title="Approval required"
              description="Available orders will appear here after your driver account is approved."
            />
          ) : loadingAvailable ? (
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
                  showCreatedTime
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

      <SubmitPaymentModal
        open={showSubmitPayment}
        onClose={() => setShowSubmitPayment(false)}
        onDone={() => {
          setShowSubmitPayment(false)
          loadPaymentStats()
        }}
        balanceOwed={paymentStats?.balance_outstanding ?? 0}
        pendingAmount={paymentStats?.total_pending_amount ?? 0}
      />
    </DashboardLayout>
  )
}
