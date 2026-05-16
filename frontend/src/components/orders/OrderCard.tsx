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
  showNavigation?: boolean
}

export function OrderCard({ order, actions, linkToDetail = false, showNavigation = false }: OrderCardProps): React.JSX.Element {
  const navigationUrl = showNavigation && order.lat != null && order.lng != null && order.status === 'in_progress'
    ? `https://www.google.com/maps?q=${order.lat},${order.lng}`
    : null
  const detailUrl = linkToDetail ? `/customer/orders/${order.id}` : null

  return (
    <Card className="hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        {/* Left — order info */}
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            {detailUrl ? (
              <Link
                href={detailUrl}
                className="font-semibold text-blue-600 hover:underline"
              >
                Order #{order.id}
              </Link>
            ) : (
              <span className="font-semibold text-gray-800">Order #{order.id}</span>
            )}
            <OrderStatusBadge status={order.status} />
          </div>

          <p className="text-sm text-gray-600 mb-1">
            <span className="font-medium">{order.quantity_liters.toLocaleString()} L</span>
            {order.items && order.items.length > 1 && (
              <span className="text-gray-400"> ({order.items.length} tanks: {order.items.map((it) => `${it.quantity_liters.toLocaleString()} L`).join(' + ')})</span>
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

          <p className="text-sm text-gray-500 truncate max-w-xs">
            {order.address || 'No delivery address provided'}
          </p>

          {order.notes && (
            <p className="text-xs text-gray-400 mt-1 italic truncate max-w-xs">
              &ldquo;{order.notes}&rdquo;
            </p>
          )}
        </div>

        {/* Right — meta */}
        <div className="text-right text-xs text-gray-400 shrink-0">
          <p>{format(new Date(order.created_at), 'dd MMM yyyy')}</p>
          {order.driver && (
            <p className="mt-1 text-gray-500">
              Driver:{' '}
              <span className="font-medium text-gray-700">{order.driver.name}</span>
            </p>
          )}
          {order.customer && (
            <p className="mt-1 text-gray-500">
              Customer:{' '}
              <span className="font-medium text-gray-700">{order.customer.name}</span>
            </p>
          )}
        </div>
      </div>

      {(navigationUrl || actions || detailUrl) && (
        <div className="mt-4 flex gap-2 flex-wrap">
          {navigationUrl && (
            <a
              href={navigationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              Navigate
            </a>
          )}
          {detailUrl && (
            <Link
              href={detailUrl}
              className="inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 transition"
            >
              View
            </Link>
          )}
          {actions}
        </div>
      )}
    </Card>
  )
}
