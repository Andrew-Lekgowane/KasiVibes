'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useAuth } from '@/context/AuthContext'
import { driverApi } from '@/lib/api'
import type { Order } from '@/lib/types'

const ACTIVE_ORDER_REFRESH_MS = 30000
const LOCATION_UPDATE_MS = 15000

function pickTrackableOrder(orders: Order[]): Order | null {
  return orders.find((order) => order.status === 'in_progress') ?? null
}

export function DriverLocationReporter(): null {
  const { user } = useAuth()
  const activeOrderIdRef = useRef<number | null>(null)
  const locationTimerRef = useRef<number | null>(null)
  const activeOrderTimerRef = useRef<number | null>(null)
  const sendingRef = useRef(false)

  const enabled = Boolean(user?.role === 'driver' && user.driver_profile?.is_approved)

  const clearTimers = useCallback((): void => {
    if (locationTimerRef.current !== null) {
      window.clearInterval(locationTimerRef.current)
      locationTimerRef.current = null
    }

    if (activeOrderTimerRef.current !== null) {
      window.clearInterval(activeOrderTimerRef.current)
      activeOrderTimerRef.current = null
    }
  }, [])

  const sendCurrentLocation = useCallback((): void => {
    const orderId = activeOrderIdRef.current
    if (!enabled || !orderId || sendingRef.current) return

    if (!('geolocation' in navigator)) {
      console.warn('[WaterDrops Tracking] Geolocation is not supported in this browser.')
      return
    }

    sendingRef.current = true
    navigator.geolocation.getCurrentPosition(
      (position) => {
        void driverApi.updateLocation({
          order_id: orderId,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        })
          .catch((error) => {
            console.warn('[WaterDrops Tracking] Failed to update driver location.', error)
          })
          .finally(() => {
            sendingRef.current = false
          })
      },
      (error) => {
        sendingRef.current = false
        console.warn('[WaterDrops Tracking] Driver location permission or GPS failed.', error)
      },
      {
        enableHighAccuracy: true,
        maximumAge: 10000,
        timeout: 10000,
      },
    )
  }, [enabled])

  const refreshActiveOrder = useCallback(async (): Promise<void> => {
    if (!enabled) {
      activeOrderIdRef.current = null
      return
    }

    try {
      const response = await driverApi.myOrders(1)
      const activeOrder = pickTrackableOrder(response.data ?? [])
      const nextOrderId = activeOrder?.id ?? null
      const changed = activeOrderIdRef.current !== nextOrderId

      activeOrderIdRef.current = nextOrderId

      if (nextOrderId && changed) {
        sendCurrentLocation()
      }
    } catch (error) {
      console.warn('[WaterDrops Tracking] Failed to refresh active driver order.', error)
    }
  }, [enabled, sendCurrentLocation])

  useEffect(() => {
    clearTimers()
    activeOrderIdRef.current = null

    if (!enabled) return undefined

    void refreshActiveOrder()
    activeOrderTimerRef.current = window.setInterval(() => {
      void refreshActiveOrder()
    }, ACTIVE_ORDER_REFRESH_MS)
    locationTimerRef.current = window.setInterval(sendCurrentLocation, LOCATION_UPDATE_MS)

    function handleDriverOrdersChanged(): void {
      void refreshActiveOrder()
    }

    function handleVisibilityChange(): void {
      if (document.visibilityState === 'visible') {
        void refreshActiveOrder()
        sendCurrentLocation()
      }
    }

    window.addEventListener('waterdrops:driver-orders-changed', handleDriverOrdersChanged)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener('waterdrops:driver-orders-changed', handleDriverOrdersChanged)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
      clearTimers()
      activeOrderIdRef.current = null
    }
  }, [clearTimers, enabled, refreshActiveOrder, sendCurrentLocation])

  return null
}
