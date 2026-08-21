'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { Card, EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { OrderStatusBadge } from '@/components/orders/OrderStatusBadge'
import { getErrorMessage, orderApi } from '@/lib/api'
import type { OrderTrackingResponse } from '@/lib/types'
import toast from 'react-hot-toast'

const TrackingMap = dynamic(
  () => import('@/components/tracking/TrackingMap').then((mod) => mod.TrackingMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[360px] items-center justify-center rounded-lg border border-water-100 bg-water-50 text-sm text-gray-400 sm:h-[460px]">
        Loading map...
      </div>
    ),
  },
)

interface OrderTrackingViewProps {
  orderId: number
  backHref: string
  backLabel: string
}

function metricValue(value: string | null | undefined, fallback: string): string {
  return value && value.trim() !== '' ? value : fallback
}

export function OrderTrackingView({ orderId, backHref, backLabel }: OrderTrackingViewProps): React.JSX.Element {
  const [tracking, setTracking] = useState<OrderTrackingResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let timeoutId: number | undefined

    async function loadTracking(): Promise<void> {
      try {
        const result = await orderApi.tracking(orderId)
        if (cancelled) return

        setTracking(result)
        setError(null)

        if (!['delivered', 'cancelled'].includes(result.status)) {
          timeoutId = window.setTimeout(
            loadTracking,
            Math.max(10, result.next_refresh_seconds || 15) * 1000,
          )
        }
      } catch (err) {
        if (cancelled) return
        const message = getErrorMessage(err)
        setError(message)
        toast.error(message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadTracking()

    return () => {
      cancelled = true
      if (timeoutId) window.clearTimeout(timeoutId)
    }
  }, [orderId])

  if (loading) return <PageLoader />

  if (error) {
    return (
      <EmptyState
        emoji="!"
        title="Tracking could not be loaded"
        description={error}
        action={(
          <Link href={backHref}>
            <Button size="sm" variant="secondary">{backLabel}</Button>
          </Link>
        )}
      />
    )
  }

  if (!tracking) {
    return (
      <EmptyState
        emoji="📍"
        title="No tracking data"
        description="Tracking will appear once the driver starts sharing their location."
      />
    )
  }

  const hasDriverLocation = Boolean(tracking.driver_location)
  const trackingEnded = !tracking.is_tracking_active
  const trackingNotStarted = !['in_progress', 'delivered', 'cancelled'].includes(tracking.status)

  return (
    <div className="mx-auto max-w-5xl space-y-4 pb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-gray-400">Order #{tracking.order_id}</p>
          <h2 className="text-xl font-semibold text-gray-800">Live Driver Tracking</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={tracking.status} />
          <Link href={backHref}>
            <Button size="sm" variant="secondary">{backLabel}</Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">ETA</p>
          <p className="mt-1 text-2xl font-bold text-navy-950">
            {metricValue(tracking.eta?.text, hasDriverLocation ? 'Calculating...' : 'Waiting')}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Distance</p>
          <p className="mt-1 text-2xl font-bold text-navy-950">
            {metricValue(tracking.distance?.text, hasDriverLocation ? 'Calculating...' : 'Waiting')}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Driver</p>
          <p className="mt-1 text-lg font-semibold text-navy-950">
            {tracking.driver?.name ?? 'Not assigned'}
          </p>
          {tracking.driver_location?.is_stale && (
            <p className="mt-1 text-xs font-medium text-yellow-700">Location is a little stale</p>
          )}
        </Card>
      </div>

      {trackingEnded ? (
        <EmptyState
          emoji="✓"
          title={trackingNotStarted ? 'Tracking starts after delivery begins' : 'Tracking has ended'}
          description={trackingNotStarted
            ? 'The Track Driver option becomes available once the driver taps Start Delivery.'
            : 'Live tracking stops automatically once the order is delivered, cancelled, or no longer active.'}
        />
      ) : !hasDriverLocation ? (
        <EmptyState
          emoji="📍"
          title="Waiting for driver location"
          description="The map will update automatically once the driver grants location permission and starts sending GPS updates."
        />
      ) : (
        <TrackingMap tracking={tracking} />
      )}

      <p className="text-xs text-gray-400">
        Updates refresh about every {tracking.next_refresh_seconds || 15} seconds while tracking is active.
      </p>
    </div>
  )
}
