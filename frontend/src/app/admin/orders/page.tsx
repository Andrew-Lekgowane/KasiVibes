'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import {
  Table,
  TableBody,
  TableCell,
  TableCheckbox,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { Order, OrderStatus, OrderStatusLog, PaginatedResponse, User } from '@/lib/types'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_OPTIONS: SelectOption[] = [
  { value: '',            label: 'All Statuses' },
  { value: 'pending',     label: 'Pending'       },
  { value: 'accepted',    label: 'Accepted'      },
  { value: 'preparing',   label: 'Preparing'     },
  { value: 'ready',       label: 'Ready'         },
  { value: 'in_progress', label: 'In Progress'   },
  { value: 'delivered',   label: 'Delivered'     },
  { value: 'cancelled',   label: 'Cancelled'     },
]
const OVERRIDE_OPTIONS: SelectOption[] = STATUS_OPTIONS.filter((o) => o.value !== '')

function DeliveryConfirmation({ value }: { value?: string | null }): React.JSX.Element {
  if (!value) {
    return (
      <span className="inline-flex rounded-full bg-yellow-50 px-2 py-1 text-xs font-semibold text-yellow-700">
        Pending
      </span>
    )
  }

  return (
    <span className="inline-flex rounded-full bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
      {format(new Date(value), 'dd MMM yy HH:mm')}
    </span>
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

// ─── Order Detail Modal ───────────────────────────────────────────────────────

function OrderDetailModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const [order, setOrder]     = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.getOrder(orderId)
      .then(setOrder)
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [orderId])

  return (
    <Modal open onClose={onClose} title={`Order #${orderId}`} maxWidth="lg">
      {loading || !order ? (
        <div className="py-8 text-center text-gray-400 text-sm">Loading…</div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 text-sm">
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Customer</p>
              <p className="font-medium text-gray-800">{order.customer?.name ?? '—'}</p>
              <p className="text-xs text-gray-400">{order.customer?.email}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Driver</p>
              <p className="font-medium text-gray-800">{order.driver?.name ?? 'Unassigned'}</p>
              {order.driver?.driver_profile && (
                <p className="text-xs text-gray-400">{order.driver.driver_profile.vehicle_plate}</p>
              )}
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Status</p>
              <OrderStatusBadge status={order.status} />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Customer Confirmation</p>
              <DeliveryConfirmation value={order.customer_delivery_confirmed_at} />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Driver Confirmation</p>
              <DeliveryConfirmation value={order.driver_delivery_confirmed_at} />
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Quantity</p>
              <p className="text-gray-700">{orderQuantityLabel(order)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Water Type</p>
              <p className="text-gray-700">{waterTypeLabel(order)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Delivery Type</p>
              <p className="capitalize text-gray-700">{order.delivery_type}</p>
            </div>
            {order.items && order.items.length > 0 && (
              <div className="col-span-2">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Order Breakdown</p>
                <div className="space-y-1">
                  {order.items.map((item, index) => (
                    <div key={index} className="flex justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-sm">
                      <span className="text-gray-700">{itemLabel(item)}</span>
                      <span className="font-semibold text-green-700">
                        R {Number(item.price).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {order.scheduled_at && (
              <div>
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Scheduled For</p>
                <p className="text-gray-700">{format(new Date(order.scheduled_at), 'dd MMM yyyy HH:mm')}</p>
              </div>
            )}
            <div className="col-span-2">
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Address</p>
              <p className="text-gray-700">{order.address || '—'}</p>
            </div>
            {order.notes && (
              <div className="col-span-2">
                <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Notes</p>
                <p className="text-gray-700">{order.notes}</p>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-400 uppercase tracking-wider mb-0.5">Created</p>
              <p className="text-gray-500 text-xs">{format(new Date(order.created_at), 'dd MMM yyyy HH:mm')}</p>
            </div>
          </div>

          {(order.status_logs ?? []).length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Status History</p>
              <div className="space-y-1.5">
                {(order.status_logs as OrderStatusLog[]).map((log) => (
                  <div key={log.id} className="flex items-start gap-3 text-xs flex-wrap">
                    <span className="text-gray-300 shrink-0 mt-0.5">
                      {format(new Date(log.created_at), 'dd MMM yy HH:mm')}
                    </span>
                    <OrderStatusBadge status={log.status} />
                    <span className="text-gray-500">
                      by <span className="font-medium text-gray-700">{log.changedBy?.name ?? `#${log.changed_by}`}</span>
                      {log.note ? ` — ${log.note}` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

// ─── Assign Driver Modal ──────────────────────────────────────────────────────

function AssignDriverModal({ order, onClose, onAssigned }: { order: Order; onClose: () => void; onAssigned: () => void }) {
  const [drivers,   setDrivers]   = useState<User[]>([])
  const [driverId,  setDriverId]  = useState<string>('')
  const [loading,   setLoading]   = useState(true)
  const [assigning, setAssigning] = useState(false)

  useEffect(() => {
    adminApi.approvedDrivers()
      .then((list) => { setDrivers(list); if (list.length > 0) setDriverId(String(list[0].id)) })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }, [])

  const driverOptions: SelectOption[] = drivers.map((d) => ({
    value: d.id,
    label: `${d.name} — ${d.driver_profile?.vehicle_plate ?? ''} (${(d.driver_profile?.vehicle_capacity_liters ?? 0).toLocaleString()} L)`,
  }))

  async function assign() {
    if (!driverId) return
    setAssigning(true)
    try {
      await adminApi.assignDriver(order.id, Number(driverId))
      toast.success('Driver assigned successfully.')
      onAssigned()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setAssigning(false)
    }
  }

  return (
    <Modal open onClose={onClose} title={`Assign Driver — Order #${order.id}`} maxWidth="sm">
      <div className="space-y-4">
        {order.driver && (
          <p className="text-sm text-gray-500">
            Currently assigned: <span className="font-medium text-gray-700">{order.driver.name}</span>
          </p>
        )}
        {loading ? (
          <p className="text-sm text-gray-400">Loading drivers…</p>
        ) : drivers.length === 0 ? (
          <p className="text-sm text-gray-400">No approved drivers available.</p>
        ) : (
          <Select label="Select Driver" value={driverId} options={driverOptions} onChange={(e) => setDriverId(e.target.value)} />
        )}
        <div className="flex gap-2 pt-1">
          <Button className="flex-1" loading={assigning} disabled={!driverId || loading} onClick={() => void assign()}>
            Assign Driver
          </Button>
          <Button className="flex-1" variant="secondary" disabled={assigning} onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Order Row Actions ────────────────────────────────────────────────────────

function OrderRowActions({
  order,
  onView,
  onOverride,
  onAssign,
  onTrack,
  onCancel,
  canTrack,
}: {
  order: Order
  onView: () => void
  onOverride: () => void
  onAssign: () => void
  onTrack: () => void
  onCancel: () => void
  canTrack: boolean
}) {
  const active = !['delivered', 'cancelled'].includes(order.status)

  const actions = [
    {
      label: 'View Details',
      variant: 'ghost' as const,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>,
      onClick: onView,
    },
    {
      label: 'Override Status',
      variant: 'secondary' as const,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
      onClick: onOverride,
    },
    {
      label: order.driver ? 'Reassign Driver' : 'Assign Driver',
      variant: 'secondary' as const,
      hidden: !active,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
      onClick: onAssign,
    },
    {
      label: 'Track Driver',
      variant: 'secondary' as const,
      hidden: !canTrack || !order.driver || order.status !== 'in_progress',
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>,
      onClick: onTrack,
    },
    {
      label: 'Cancel Order',
      variant: 'danger' as const,
      hidden: !active,
      icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>,
      onClick: onCancel,
    },
  ]

  const meta = [
    { label: 'Customer', value: order.customer?.name ?? '—' },
    { label: 'Driver',   value: order.driver?.name ?? 'Unassigned' },
    { label: 'Qty',      value: orderQuantityLabel(order) },
    { label: 'Status',   value: <OrderStatusBadge status={order.status} /> },
    { label: 'Type',     value: <span className="capitalize">{order.delivery_type}</span> },
    { label: 'Date',     value: format(new Date(order.created_at), 'dd MMM yyyy') },
  ]

  return (
    <ActionsMenu
      title={`Order #${order.id}`}
      subtitle={order.address ?? 'No address provided'}
      meta={meta}
      actions={actions}
    />
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminOrdersPage(): React.JSX.Element {
  const { user } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [data,         setData]         = useState<PaginatedResponse<Order> | null>(null)
  const [loading,      setLoading]      = useState<boolean>(true)
  const [loadError,    setLoadError]    = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [search,       setSearch]       = useState<string>('')
  const [page,         setPage]         = useState<number>(1)

  const [viewOrderId,   setViewOrderId]   = useState<number | null>(null)
  const [overrideOrder, setOverrideOrder] = useState<Order | null>(null)
  const [newStatus,     setNewStatus]     = useState<OrderStatus>('pending')
  const [overriding,    setOverriding]    = useState<boolean>(false)
  const [assignOrder,   setAssignOrder]   = useState<Order | null>(null)
  const [cancelOrder,   setCancelOrder]   = useState<Order | null>(null)
  const [bulkCancelOrders, setBulkCancelOrders] = useState<Order[] | null>(null)
  const [cancelling,    setCancelling]    = useState(false)
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([])

  const fetchOrders = useCallback(async (): Promise<void> => {
    setLoading(true)
    try {
      const result = await adminApi.orders({ status: statusFilter || undefined, search: search || undefined, page })
      setData(result)
      setLoadError(null)
    } catch (err) {
      const message = getErrorMessage(err)
      setLoadError(message)
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }, [statusFilter, search, page])

  useEffect(() => { void fetchOrders() }, [fetchOrders])
  useEffect(() => { setSelectedOrderIds([]) }, [statusFilter, search, page])
  useEffect(() => {
    const orderParam = searchParams.get('order')
    if (!orderParam) return

    const orderId = Number(orderParam)
    if (Number.isInteger(orderId) && orderId > 0) {
      setViewOrderId(orderId)
    }
  }, [searchParams])

  function openOverride(order: Order) { setOverrideOrder(order); setNewStatus(order.status) }

  async function handleOverride(): Promise<void> {
    if (!overrideOrder) return
    setOverriding(true)
    try {
      await adminApi.updateOrderStatus(overrideOrder.id, { status: newStatus, note: 'Admin override' })
      toast.success('Order status updated.')
      setOverrideOrder(null)
      void fetchOrders()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setOverriding(false)
    }
  }

  async function handleCancel(): Promise<void> {
    if (!cancelOrder) return
    setCancelling(true)
    try {
      await adminApi.updateOrderStatus(cancelOrder.id, { status: 'cancelled', note: 'Cancelled by admin' })
      toast.success(`Order #${cancelOrder.id} cancelled.`)
      setCancelOrder(null)
      void fetchOrders()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  async function handleBulkCancel(): Promise<void> {
    if (!bulkCancelOrders || bulkCancelOrders.length === 0) return
    setCancelling(true)
    try {
      await Promise.all(bulkCancelOrders.map((order) => (
        adminApi.updateOrderStatus(order.id, { status: 'cancelled', note: 'Bulk cancelled by admin' })
      )))
      toast.success(`${bulkCancelOrders.length} order${bulkCancelOrders.length === 1 ? '' : 's'} cancelled.`)
      setBulkCancelOrders(null)
      setSelectedOrderIds([])
      void fetchOrders()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setCancelling(false)
    }
  }

  const orders = data?.data ?? []
  const visibleOrderIds = orders.map((order) => order.id)
  const selectedOrderCount = selectedOrderIds.length
  const canTrackOrders = user?.admin_type === 'Super Admin'
  const allVisibleSelected = visibleOrderIds.length > 0 && visibleOrderIds.every((id) => selectedOrderIds.includes(id))
  const someVisibleSelected = !allVisibleSelected && visibleOrderIds.some((id) => selectedOrderIds.includes(id))

  function toggleVisibleOrders(checked: boolean) {
    setSelectedOrderIds((current) => {
      const withoutVisible = current.filter((id) => !visibleOrderIds.includes(id))
      return checked ? [...withoutVisible, ...visibleOrderIds] : withoutVisible
    })
  }

  function toggleOrderSelection(orderId: number, checked: boolean) {
    setSelectedOrderIds((current) => (
      checked
        ? Array.from(new Set([...current, orderId]))
        : current.filter((id) => id !== orderId)
    ))
  }

  function selectedOrders(): Order[] {
    return orders.filter((order) => selectedOrderIds.includes(order.id))
  }

  function viewSelectedOrder() {
    const selected = selectedOrders()
    if (selected.length !== 1) {
      toast.error('Select one order to view.')
      return
    }
    setViewOrderId(selected[0].id)
  }

  function cancelSelectedOrders() {
    const selected = selectedOrders().filter((order) => !['delivered', 'cancelled'].includes(order.status))
    if (selected.length === 0) {
      toast.error('Select at least one active order to cancel.')
      return
    }
    setBulkCancelOrders(selected)
  }

  function closeOrderDetail(): void {
    setViewOrderId(null)

    if (!searchParams.has('order')) return

    const nextParams = new URLSearchParams(searchParams.toString())
    nextParams.delete('order')
    const query = nextParams.toString()
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false })
  }

  return (
    <DashboardLayout title="Manage Orders">
      <div className="space-y-4">
        {loading ? (
          <PageLoader />
        ) : loadError ? (
          <EmptyState
            emoji="!"
            title="Orders could not be loaded"
            description={loadError}
            action={(
              <Button size="sm" onClick={() => void fetchOrders()}>
                Retry
              </Button>
            )}
          />
        ) : orders.length === 0 ? (
          <EmptyState emoji="📋" title="No orders found" description="Try changing the status filter or search." />
        ) : (
          <Table
            minWidth="980px"
            toolbar={
              <TableToolbar
                searchValue={search}
                searchPlaceholder="Search by ID, customer or address..."
                onSearchChange={(value) => { setSearch(value); setPage(1) }}
                filters={
                  <Select
                    value={statusFilter}
                    options={STATUS_OPTIONS}
                    onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
                    className="h-11 w-full sm:w-44"
                  />
                }
                primaryActions={[
                  {
                    label: 'Delete Selected',
                    variant: 'danger',
                    icon: 'trash',
                    count: selectedOrderCount,
                    disabled: selectedOrderCount === 0 || cancelling,
                    onClick: cancelSelectedOrders,
                  },
                ]}
                secondaryActions={[
                  {
                    label: 'View',
                    icon: 'grid',
                    onClick: () => {
                      if (selectedOrderCount === 1) viewSelectedOrder()
                      else toast.success('Table view is active.')
                    },
                  },
                ]}
              />
            }
            footer={
              <TablePaginationFooter
                currentPage={data?.current_page ?? 1}
                lastPage={data?.last_page ?? 1}
                total={data?.total}
                perPage={data?.per_page}
                onPrev={() => setPage((p) => p - 1)}
                onNext={() => setPage((p) => p + 1)}
              />
            }
          >
            <TableHead
              columns={[
                {
                  key: 'select',
                  label: (
                    <TableCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      label="Select visible orders"
                      onChange={toggleVisibleOrders}
                    />
                  ),
                  className: 'w-12 px-3',
                },
                'ID',
                'Customer',
                'Driver',
                'Qty / Items',
                'Type',
                'Status',
                'Customer Confirm',
                'Driver Confirm',
                'Date',
                'Actions',
              ]}
            />
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id} selected={selectedOrderIds.includes(order.id)}>
                  <TableCell className="w-12 px-3">
                    <TableCheckbox
                      checked={selectedOrderIds.includes(order.id)}
                      label={`Select order ${order.id}`}
                      onChange={(checked) => toggleOrderSelection(order.id, checked)}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-gray-400">#{order.id}</TableCell>
                  <TableCell className="font-medium text-gray-800">{order.customer?.name ?? '—'}</TableCell>
                  <TableCell className="text-gray-500">{order.driver?.name ?? 'Unassigned'}</TableCell>
                  <TableCell>{orderQuantityLabel(order)}</TableCell>
                  <TableCell className="capitalize text-gray-500">{order.delivery_type}</TableCell>
                  <TableCell><OrderStatusBadge status={order.status} /></TableCell>
                  <TableCell><DeliveryConfirmation value={order.customer_delivery_confirmed_at} /></TableCell>
                  <TableCell><DeliveryConfirmation value={order.driver_delivery_confirmed_at} /></TableCell>
                  <TableCell className="text-xs text-gray-400">{format(new Date(order.created_at), 'dd MMM yy')}</TableCell>
                  <TableCell>
                    <OrderRowActions
                      order={order}
                      onView={() => setViewOrderId(order.id)}
                      onOverride={() => openOverride(order)}
                      onAssign={() => setAssignOrder(order)}
                      onTrack={() => router.push(`/admin/orders/${order.id}/tracking`)}
                      onCancel={() => setCancelOrder(order)}
                      canTrack={canTrackOrders}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {viewOrderId !== null && <OrderDetailModal orderId={viewOrderId} onClose={closeOrderDetail} />}

      <Modal open={!!overrideOrder} onClose={() => setOverrideOrder(null)} title={`Override Order #${overrideOrder?.id}`}>
        <div className="space-y-4">
          {overrideOrder && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              Current status: <OrderStatusBadge status={overrideOrder.status} />
            </div>
          )}
          <Select label="New Status" value={newStatus} options={OVERRIDE_OPTIONS} onChange={(e) => setNewStatus(e.target.value as OrderStatus)} />
          <div className="flex gap-2 pt-2">
            <Button className="flex-1" loading={overriding} onClick={() => void handleOverride()}>Apply Change</Button>
            <Button className="flex-1" variant="secondary" onClick={() => setOverrideOrder(null)}>Cancel</Button>
          </div>
        </div>
      </Modal>

      {assignOrder && (
        <AssignDriverModal order={assignOrder} onClose={() => setAssignOrder(null)} onAssigned={() => { setAssignOrder(null); void fetchOrders() }} />
      )}

      <ConfirmModal
        open={cancelOrder !== null}
        title={`Cancel Order #${cancelOrder?.id}?`}
        message="The order will be marked as cancelled. This cannot be undone."
        confirmLabel="Yes, Cancel Order"
        variant="danger"
        loading={cancelling}
        onConfirm={() => void handleCancel()}
        onCancel={() => setCancelOrder(null)}
      />

      <ConfirmModal
        open={bulkCancelOrders !== null}
        title={`Cancel ${bulkCancelOrders?.length ?? 0} selected order${bulkCancelOrders?.length === 1 ? '' : 's'}?`}
        message="Selected active orders will be marked as cancelled. Delivered and already-cancelled orders are skipped."
        confirmLabel="Yes, Cancel Selected"
        variant="danger"
        loading={cancelling}
        onConfirm={() => void handleBulkCancel()}
        onCancel={() => setBulkCancelOrders(null)}
      />
    </DashboardLayout>
  )
}
