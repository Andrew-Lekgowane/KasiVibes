'use client'

import React, { useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { OrderCard } from '@/components/orders/OrderCard'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { useAvailableOrders } from '@/hooks/useOrders'
import { useAuth } from '@/context/AuthContext'
import { driverApi, getErrorMessage } from '@/lib/api'
import toast from 'react-hot-toast'

export default function DriverOrdersPage() {
  const { user } = useAuth()
  const driverApproved = Boolean(user?.driver_profile?.is_approved)
  const { data, loading, page, setPage, refresh } = useAvailableOrders(driverApproved)

  const [pendingId,  setPendingId]  = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)

  function requestAccept(orderId: number) {
    setPendingId(orderId)
  }

  async function confirmAccept(): Promise<void> {
    if (!pendingId) return
    setConfirming(true)
    try {
      await driverApi.acceptOrder(pendingId)
      toast.success('Order accepted! Check your dashboard.')
      setPendingId(null)
      refresh()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setConfirming(false)
    }
  }

  const orders = data?.data ?? []

  return (
    <DashboardLayout title="Available Orders">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">
            {data ? `${data.total} order${data.total !== 1 ? 's' : ''} waiting for a driver` : ''}
          </p>
          <Button variant="secondary" size="sm" onClick={refresh}>
            Refresh
          </Button>
        </div>

        {!driverApproved ? (
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-4 py-5 text-center">
            <p className="text-sm font-semibold text-yellow-900">Admin approval pending</p>
            <p className="mt-1 text-sm text-yellow-800">
              Available orders unlock after an admin approves your driver account.
            </p>
          </div>
        ) : loading ? (
          <PageLoader />
        ) : orders.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <div className="text-5xl mb-4">🚰</div>
            <p>No available orders right now.</p>
            <p className="text-sm mt-1">Check back in a few minutes.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                showCreatedTime
                actions={
                  <Button size="sm" onClick={() => requestAccept(order.id)}>
                    Accept Order
                  </Button>
                }
              />
            ))}
            {data && (
              <Pagination
                currentPage={data.current_page}
                lastPage={data.last_page}
                total={data.total}
                onPrev={() => setPage(page - 1)}
                onNext={() => setPage(page + 1)}
              />
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={pendingId !== null}
        title="Accept this order?"
        message="You will be responsible for delivering this order. Make sure you can fulfil it before accepting."
        confirmLabel="Yes, Accept"
        loading={confirming}
        onConfirm={() => void confirmAccept()}
        onCancel={() => setPendingId(null)}
      />
    </DashboardLayout>
  )
}
