'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, LocateFixed, LoaderCircle, RefreshCw } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { driverApi } from '@/lib/api'
import type { Order } from '@/lib/types'

const ACTIVE_ORDER_REFRESH_MS = 15000
const LOCATION_UPDATE_MS = 10000

type SharingState = 'idle' | 'connecting' | 'sharing' | 'denied' | 'error' | 'unsupported'

function pickTrackableOrder(orders: Order[]): Order | null {
  return orders.find((order) => order.status === 'in_progress') ?? null
}

export function DriverLocationReporter(): React.JSX.Element | null {
  const { user } = useAuth()
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null)
  const [sharingState, setSharingState] = useState<SharingState>('idle')
  const [statusMessage, setStatusMessage] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  const sendingRef = useRef(false)
  const lastSentAtRef = useRef(0)

  const enabled = Boolean(user?.role === 'driver' && user.driver_profile?.is_approved)

  const refreshActiveOrder = useCallback(async (): Promise<void> => {
    if (!enabled) {
      setActiveOrderId(null)
      return
    }

    try {
      const response = await driverApi.myOrders(1)
      setActiveOrderId(pickTrackableOrder(response.data ?? [])?.id ?? null)
    } catch (error) {
      console.warn('[KasiVibes Tracking] Failed to refresh the active delivery.', error)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return undefined

    void refreshActiveOrder()
    const timer = window.setInterval(() => void refreshActiveOrder(), ACTIVE_ORDER_REFRESH_MS)

    function handleDriverOrdersChanged(): void {
      void refreshActiveOrder()
    }

    function handleVisibilityChange(): void {
      if (document.visibilityState === 'visible') void refreshActiveOrder()
    }

    window.addEventListener('kasivibes:driver-orders-changed', handleDriverOrdersChanged)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener('kasivibes:driver-orders-changed', handleDriverOrdersChanged)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [enabled, refreshActiveOrder])

  useEffect(() => {
    sendingRef.current = false
    lastSentAtRef.current = 0

    if (!enabled || !activeOrderId) {
      setSharingState('idle')
      setStatusMessage('')
      return undefined
    }

    if (!('geolocation' in navigator)) {
      setSharingState('unsupported')
      setStatusMessage('This device cannot share GPS location.')
      return undefined
    }

    setSharingState('connecting')
    setStatusMessage('Allow location access to start live tracking.')

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now()
        if (sendingRef.current || now - lastSentAtRef.current < LOCATION_UPDATE_MS) return

        sendingRef.current = true
        void driverApi.updateLocation({
          order_id: activeOrderId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
          .then(() => {
            lastSentAtRef.current = Date.now()
            setSharingState('sharing')
            setStatusMessage(`Order #${activeOrderId} location is live.`)
          })
          .catch((error) => {
            setSharingState('error')
            setStatusMessage('Location could not reach KasiVibes. Tap retry.')
            console.warn('[KasiVibes Tracking] Failed to update driver location.', error)
          })
          .finally(() => {
            sendingRef.current = false
          })
      },
      (error) => {
        setSharingState(error.code === error.PERMISSION_DENIED ? 'denied' : 'error')
        setStatusMessage(
          error.code === error.PERMISSION_DENIED
            ? 'Location access is blocked. Allow it in your browser, then retry.'
            : 'Your GPS location is unavailable. Check location services and retry.',
        )
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000,
      },
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [activeOrderId, enabled, retryKey])

  if (sharingState === 'idle') return null

  const hasError = ['denied', 'error', 'unsupported'].includes(sharingState)

  return (
    <aside
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-3 rounded-lg border border-teal-700 bg-[#0b1020] px-4 py-3 text-white shadow-[0_18px_50px_rgba(11,16,32,0.38)] sm:bottom-6 sm:right-6"
    >
      <span className={[
        'grid h-9 w-9 shrink-0 place-items-center rounded-lg',
        hasError ? 'bg-red-500/20 text-red-200' : 'bg-emerald-400/20 text-emerald-200',
      ].join(' ')}>
        {sharingState === 'connecting' ? (
          <LoaderCircle className="h-5 w-5 animate-spin" />
        ) : hasError ? (
          <AlertCircle className="h-5 w-5" />
        ) : (
          <LocateFixed className="h-5 w-5" />
        )}
      </span>
      <div className="min-w-0">
        <p className="text-xs font-black uppercase text-emerald-200">
          {sharingState === 'sharing' ? 'Live location on' : 'Delivery tracking'}
        </p>
        <p className="mt-0.5 text-xs font-medium leading-5 text-white/80">{statusMessage}</p>
      </div>
      {hasError && sharingState !== 'unsupported' && (
        <button
          type="button"
          onClick={() => setRetryKey((value) => value + 1)}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/10 text-white transition hover:bg-white/20"
          aria-label="Retry live location"
          title="Retry live location"
        >
          <RefreshCw className="h-4 w-4" />
        </button>
      )}
    </aside>
  )
}
