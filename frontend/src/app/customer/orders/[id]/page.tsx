'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge'
import { orderApi, getErrorMessage } from '@/lib/api'
import type { Order } from '@/lib/types'
import toast from 'react-hot-toast'

// ─── Status timeline step ────────────────────────────────────────────────────

const STATUS_STEPS = ['pending', 'accepted', 'in_progress', 'delivered'] as const
type TimelineStatus = (typeof STATUS_STEPS)[number]

const STEP_LABELS: Record<TimelineStatus, string> = {
  pending:     'Order Placed',
  accepted:    'Driver Assigned',
  in_progress: 'En Route',
  delivered:   'Delivered',
}

function StatusTimeline({ currentStatus }: { currentStatus: string }): React.JSX.Element {
  const isCancelled = currentStatus === 'cancelled'
  const activeIndex = STATUS_STEPS.indexOf(currentStatus as TimelineStatus)

  if (isCancelled) {
    return (
      <div className="flex items-center gap-2 text-sm text-red-500 font-medium">
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        Order Cancelled
      </div>
    )
  }

  return (
    <div className="flex w-full items-start">
      {STATUS_STEPS.map((step, i) => {
        const done    = i <= activeIndex
        const current = i === activeIndex

        return (
          <React.Fragment key={step}>
            <div className="flex min-w-0 flex-1 flex-col items-center gap-1">
              <div
                className={[
                  'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors sm:h-7 sm:w-7 sm:text-xs',
                  done
                    ? current
                      ? 'bg-water-600 text-white ring-2 ring-water-100 sm:ring-4'
                      : 'bg-green-500 text-white'
                    : 'bg-gray-100 text-gray-400',
                ].join(' ')}
              >
                {done && !current ? (
                  <svg className="h-3 w-3 sm:h-4 sm:w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  i + 1
                )}
              </div>
              <span className={['max-w-[4.75rem] text-center text-[10px] leading-tight sm:max-w-none sm:text-xs sm:whitespace-nowrap', done ? 'text-gray-700 font-medium' : 'text-gray-400'].join(' ')}>
                {STEP_LABELS[step]}
              </span>
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <div className={['mt-2.5 h-px w-5 shrink-0 sm:mt-3.5 sm:h-0.5 sm:flex-1 sm:w-auto sm:mx-1', i < activeIndex ? 'bg-green-400' : 'bg-gray-100'].join(' ')} />
            )}
          </React.Fragment>
        )
      })}
    </div>
  )
}

function itemLabel(item: NonNullable<Order['items']>[number]): string {
  const quantitySuffix = item.quantity && item.quantity > 1 ? ` x ${item.quantity}` : ''
  if (item.product_name && item.water_size) {
    const supplierName = item.supplier_name ?? item.brand_name
    return `${supplierName ? `${supplierName} ` : ''}${item.product_name} ${item.water_size}${quantitySuffix}`
  }
  if (item.brand_name && item.water_size) {
    return `${item.brand_name} ${item.water_size}${quantitySuffix}`
  }
  if (item.quantity_label) return `${item.quantity_label}${quantitySuffix}`
  if (item.quantity_liters && item.quantity_liters > 0) return `${item.quantity_liters.toLocaleString()} L`
  return 'Selected option'
}

function orderQuantityLabel(order: Order): string {
  if (order.items && order.items.length === 1) return itemLabel(order.items[0])
  if (order.water_type === 'purified_water' && order.items && order.items.length > 1) {
    return `${order.items.length} products`
  }
  if (order.quantity_liters > 0) return `${order.quantity_liters.toLocaleString()} L`
  return 'Selected option'
}

function waterTypeLabel(order: Order): string {
  return order.water_type === 'purified_water' ? 'Purified Water' : 'Clean Drinkable Water'
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function OrderDetailPage(): React.JSX.Element {
  const params = useParams()
  const router = useRouter()
  const id     = Number(params?.id)

  const [order,   setOrder]   = useState<Order | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [cancelConfirm, setCancelConfirm] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [deliveryConfirm, setDeliveryConfirm] = useState(false)
  const [confirmingDelivery, setConfirmingDelivery] = useState(false)

  const fetchOrder = useCallback(async (): Promise<void> => {
    if (!id) return
    setLoading(true)
    try {
      const result = await orderApi.getById(id)
      setOrder(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
      router.push('/customer/orders')
    } finally {
      setLoading(false)
    }
  }, [id, router])

  useEffect(() => { void fetchOrder() }, [fetchOrder])

  if (loading) return <DashboardLayout title="Order Details"><PageLoader /></DashboardLayout>
  if (!order)  return <DashboardLayout title="Order Details"><p className="text-gray-500">Order not found.</p></DashboardLayout>

  const showDriverPhone = order.status !== 'delivered' && order.status !== 'cancelled'

  return (
    <DashboardLayout title={`Order #${order.id}`}>
      <div className="mx-auto max-w-2xl space-y-5 pb-6">

        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800">Order #{order.id}</h2>
            <p className="text-sm text-gray-400 mt-0.5">
              Placed {format(new Date(order.created_at), 'dd MMM yyyy, HH:mm')}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <OrderStatusBadge status={order.status} />
            {['pending', 'accepted', 'preparing', 'ready'].includes(order.status) && !order.driver_id && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => setCancelConfirm(true)}
              >
                Cancel Order
              </Button>
            )}
            {['in_progress', 'delivered'].includes(order.status) && !order.customer_delivery_confirmed_at && (
              <Button
                size="sm"
                onClick={() => setDeliveryConfirm(true)}
              >
                Confirm Delivery
              </Button>
            )}
            {order.driver_id && order.status === 'in_progress' && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => router.push(`/customer/orders/${order.id}/tracking`)}
              >
                Track Driver
              </Button>
            )}
          </div>
        </div>

        {/* Timeline */}
        <Card>
          <h3 className="mb-3 text-sm font-semibold text-gray-700 sm:mb-4">Delivery Progress</h3>
          <StatusTimeline currentStatus={order.status} />
        </Card>

        {/* Order info */}
        <Card>
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Order Details</h3>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-gray-400">Water Type</dt>
              <dd className="font-medium text-gray-800">{waterTypeLabel(order)}</dd>
            </div>
            <div>
              <dt className="text-gray-400">Total Quantity</dt>
              <dd className="font-medium text-gray-800">{orderQuantityLabel(order)}</dd>
            </div>
            {order.price_list_category_name && order.water_type !== 'purified_water' && (
              <div>
                <dt className="text-gray-400">Price List</dt>
                <dd className="font-medium text-gray-800">{order.price_list_category_name}</dd>
              </div>
            )}
            <div>
              <dt className="text-gray-400">Delivery Type</dt>
              <dd className="font-medium text-gray-800 capitalize">
                {order.delivery_type === 'asap' ? 'ASAP' : 'Scheduled'}
              </dd>
            </div>
            {order.items && order.items.length > 0 && (
              <div className="sm:col-span-2">
                <dt className="text-gray-400 mb-1">Order Breakdown</dt>
                <dd>
                  <ul className="space-y-1">
                    {order.items.map((item, i) => (
                      <li key={i} className="flex justify-between text-sm bg-gray-50 rounded px-3 py-1.5">
                        <span className="text-gray-700">
                          {order.water_type === 'purified_water' ? 'Product' : 'Option'} {i + 1}: {itemLabel(item)}
                        </span>
                        <span className="font-medium text-green-700">
                          R {Number(item.price).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            {order.price != null && (
              <div>
                <dt className="text-gray-400">Price</dt>
                <dd className="font-bold text-green-700">
                  R {Number(order.price).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </dd>
              </div>
            )}
            {order.scheduled_at && (
              <div className="sm:col-span-2">
                <dt className="text-gray-400">Scheduled For</dt>
                <dd className="font-medium text-gray-800">
                  {format(new Date(order.scheduled_at), 'dd MMM yyyy, HH:mm')}
                </dd>
              </div>
            )}
            <div className="sm:col-span-2">
              <dt className="text-gray-400">Place/Area</dt>
              <dd className="font-medium text-gray-800">
                {order.address ?? (
                  order.customer?.saved_locations?.find((loc) =>
                    Number(loc.latitude) === Number(order.lat) && Number(loc.longitude) === Number(order.lng)
                  )?.name ?? 'No delivery address provided'
                )}
              </dd>
            </div>
            {order.notes && (
              <div className="sm:col-span-2">
                <dt className="text-gray-400">Notes</dt>
                <dd className="text-gray-600 italic">&ldquo;{order.notes}&rdquo;</dd>
              </div>
            )}
          </dl>
        </Card>

        {/* Driver info */}
        {order.driver && (
          <Card>
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Your Driver</h3>
            <div className="flex items-center gap-4">
              <div className="h-10 w-10 rounded-full bg-water-600 flex items-center justify-center text-white font-semibold shrink-0">
                {order.driver.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-gray-800">{order.driver.name}</p>
                {showDriverPhone && order.driver.phone && (
                  <p className="text-sm text-gray-400">{order.driver.phone}</p>
                )}
                {order.driver.driver_profile && (
                  <div className="flex gap-2 mt-1">
                    <Badge color="gray">{order.driver.driver_profile.vehicle_plate}</Badge>
                    <Badge color="blue">
                      {order.driver.driver_profile.vehicle_capacity_liters.toLocaleString()} L tank
                    </Badge>
                  </div>
                )}
              </div>
            </div>
          </Card>
        )}

        {/* Status log */}
        {order.status_logs && order.status_logs.length > 0 && (
          <Card>
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Activity Log</h3>
            <ol className="space-y-3">
              {order.status_logs.map((log) => (
                <li key={log.id} className="flex gap-3 text-sm">
                  <div className="mt-0.5">
                    <div className="h-2 w-2 rounded-full bg-water-500 mt-1.5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <OrderStatusBadge status={log.status} />
                      {log.changedBy && (
                        <span className="text-gray-400 text-xs">by {log.changedBy.name}</span>
                      )}
                    </div>
                    {log.note && <p className="text-gray-500 mt-0.5 italic">{log.note}</p>}
                    <p className="text-gray-300 text-xs mt-0.5">
                      {format(new Date(log.created_at), 'dd MMM yyyy, HH:mm')}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        )}

        <ConfirmModal
          open={cancelConfirm}
          title="Cancel this order?"
          message="Cancelling will mark this order as cancelled and notify the driver/admin. This cannot be undone."
          confirmLabel="Yes, Cancel Order"
          variant="danger"
          loading={cancelling}
          onConfirm={async () => {
            if (!order) return
            setCancelling(true)
            try {
              await orderApi.cancel(order.id)
              toast.success('Order cancelled successfully.')
              await fetchOrder()
            } catch (err) {
              toast.error(getErrorMessage(err))
            } finally {
              setCancelling(false)
              setCancelConfirm(false)
            }
          }}
          onCancel={() => setCancelConfirm(false)}
        />

        <ConfirmModal
          open={deliveryConfirm}
          title="Confirm delivery?"
          message="Confirm only after you have received the complete order. This records your confirmation for admin review."
          confirmLabel="Yes, Confirm Delivery"
          loading={confirmingDelivery}
          onConfirm={async () => {
            if (!order) return
            setConfirmingDelivery(true)
            try {
              await orderApi.confirmDelivery(order.id)
              toast.success('Delivery confirmation recorded. Thank you!')
              await fetchOrder()
            } catch (err) {
              toast.error(getErrorMessage(err))
            } finally {
              setConfirmingDelivery(false)
              setDeliveryConfirm(false)
            }
          }}
          onCancel={() => setDeliveryConfirm(false)}
        />

        <Button variant="secondary" onClick={() => router.push('/customer/orders')}>
          ← Back to Orders
        </Button>
      </div>
    </DashboardLayout>
  )
}
