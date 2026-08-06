import React from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import { Card } from '@/components/ui/Card'
import { OrderStatusBadge } from './OrderStatusBadge'
import type { Order } from '@/lib/types'

interface OrderCardProps {
  order: Order
  actions?: React.ReactNode
  /** When true, the order ID becomes a link to the customer detail page */
  linkToDetail?: boolean
  /** Reveals exact delivery navigation only while a driver is actively delivering. */
  showNavigation?: boolean
  /** Shows created time with the date for driver-facing order lists. */
  showCreatedTime?: boolean
  /** Shows a link to live tracking after the driver starts delivery. */
  showTrackingLink?: boolean
}

function getGoogleMapsUrl(destinationLat: number, destinationLng: number, originLat?: number, originLng?: number): string {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destinationLat},${destinationLng}`,
    travelmode: 'driving',
  })

  if (originLat != null && originLng != null) {
    params.set('origin', `${originLat},${originLng}`)
  }

  return `https://www.google.com/maps/dir/?${params.toString()}`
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

export function OrderCard({
  order,
  actions,
  linkToDetail = false,
  showNavigation = false,
  showCreatedTime = false,
  showTrackingLink = false,
}: OrderCardProps): React.JSX.Element {
  const destinationLat = order.lat != null ? Number(order.lat) : null
  const destinationLng = order.lng != null ? Number(order.lng) : null
  const originLat = order.driver?.driver_profile?.current_lat != null ? Number(order.driver.driver_profile.current_lat) : null
  const originLng = order.driver?.driver_profile?.current_lng != null ? Number(order.driver.driver_profile.current_lng) : null

  const hasDestination =
    destinationLat !== null
    && destinationLng !== null
    && !Number.isNaN(destinationLat)
    && !Number.isNaN(destinationLng)

  const hasOrigin =
    originLat !== null
    && originLng !== null
    && !Number.isNaN(originLat)
    && !Number.isNaN(originLng)

  const canRevealExactLocation = showNavigation && order.status === 'in_progress'
  const canNavigate = canRevealExactLocation && hasDestination
  const canShowCustomerName = Boolean(order.customer && (linkToDetail || order.status === 'in_progress'))
  const canTrack = showTrackingLink
    && Boolean(order.driver_id)
    && order.status === 'in_progress'
  
  const detailUrl = linkToDetail ? `/customer/orders/${order.id}` : null
  const trackingUrl = canTrack ? `/customer/orders/${order.id}/tracking` : null

  function openGoogleMaps(): void {
    if (!canNavigate || destinationLat === null || destinationLng === null) return

    const url = getGoogleMapsUrl(
      destinationLat,
      destinationLng,
      hasOrigin ? originLat : undefined,
      hasOrigin ? originLng : undefined
    )

    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <Card className="hover:shadow-water">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        {/* Left — order info */}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {detailUrl ? (
              <Link
                href={detailUrl}
                className="font-semibold text-water-600 hover:underline"
              >
                Order #{order.id}
              </Link>
            ) : (
              <span className="font-semibold text-gray-800">Order #{order.id}</span>
            )}
            <OrderStatusBadge status={order.status} />
          </div>

          <p className="text-sm leading-6 text-gray-600 mb-1">
            <span className="font-medium">{orderQuantityLabel(order)}</span>
            {order.items && order.items.length > 1 && (
              <span className="text-gray-400"> ({order.items.length} options: {order.items.map(itemLabel).join(' + ')})</span>
            )}
            {order.price != null && (
              <span className="text-green-700 font-semibold"> · R {Number(order.price).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            )}
            {' · '}
            <span className="capitalize">{order.delivery_type === 'asap' ? 'ASAP' : 'Scheduled'}</span>
            {order.scheduled_at && (
              <span className="text-gray-400">
                {' — '}{format(new Date(order.scheduled_at), 'dd MMM yyyy, HH:mm')}
              </span>
            )}
          </p>

          <p className="max-w-full truncate text-sm font-medium text-gray-600 sm:max-w-xs">
            <span className="font-semibold text-gray-500">Place/Area: </span>
            {order.address || 'No place/area provided'}
          </p>

          {canRevealExactLocation && hasDestination && (
            <p className="text-xs text-gray-400 mt-1">
              Coordinates: {destinationLat.toFixed(6)}, {destinationLng.toFixed(6)}
            </p>
          )}

          {canRevealExactLocation && order.notes && (
            <p className="text-xs text-gray-400 mt-1 italic truncate max-w-xs">
              &ldquo;{order.notes}&rdquo;
            </p>
          )}
        </div>

        {/* Right — meta */}
        <div className="text-left text-xs text-gray-400 shrink-0 sm:text-right">
          <p>{format(new Date(order.created_at), showCreatedTime ? 'dd MMM yyyy, HH:mm' : 'dd MMM yyyy')}</p>
          {order.driver && (
            <p className="mt-1 text-gray-500">
              Driver:{' '}
              <span className="font-medium text-gray-700">{order.driver.name}</span>
            </p>
          )}
          {canShowCustomerName && order.customer && (
            <p className="mt-1 text-gray-500">
              Customer:{' '}
              <span className="font-medium text-gray-700">{order.customer.name}</span>
            </p>
          )}
        </div>
      </div>

      {(canNavigate || actions || detailUrl || trackingUrl) && (
        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {canNavigate && (
            <button
              type="button"
              onClick={openGoogleMaps}
              className="order-water-attention inline-flex w-full items-center justify-center rounded-lg border border-water-200 bg-white px-3 py-2 text-sm font-semibold text-water-700 transition hover:bg-water-50 sm:w-auto"
            >
              Navigate
            </button>
          )}
          {detailUrl && (
            <Link
              href={detailUrl}
              className="inline-flex w-full items-center justify-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition sm:w-auto"
            >
              View
            </Link>
          )}
          {trackingUrl && (
            <Link
              href={trackingUrl}
              className="inline-flex w-full items-center justify-center rounded-lg border border-water-200 bg-water-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-water-700 sm:w-auto"
            >
              Track Driver
            </Link>
          )}
          {actions}
        </div>
      )}
    </Card>
  )
}
