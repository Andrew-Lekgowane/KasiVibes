'use client'

import { useEffect, useMemo, useRef } from 'react'
import L from 'leaflet'
import type { OrderTrackingResponse } from '@/lib/types'

interface TrackingMapProps {
  tracking: OrderTrackingResponse
}

function coordinate(latitude: number | null | undefined, longitude: number | null | undefined): [number, number] | null {
  if (typeof latitude === 'number'
    && typeof longitude === 'number'
    && Number.isFinite(latitude)
    && Number.isFinite(longitude)) {
    return [latitude, longitude]
  }

  return null
}

function markerIcon(label: string, color: string): L.DivIcon {
  return L.divIcon({
    className: '',
    html: [
      `<div style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:${color};color:white;font-weight:800;font-size:13px;border:3px solid white;box-shadow:0 10px 25px rgba(15,23,42,.22);">`,
      label,
      '</div>',
    ].join(''),
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  })
}

export function TrackingMap({ tracking }: TrackingMapProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const initialCenterRef = useRef<[number, number] | null>(null)
  const driverMarkerRef = useRef<L.Marker | null>(null)
  const customerMarkerRef = useRef<L.Marker | null>(null)
  const routeLineRef = useRef<L.Polyline | null>(null)

  const driver = tracking.driver_location
  const customer = tracking.customer_location

  const customerCoordinate = coordinate(customer.latitude, customer.longitude)
  const driverCoordinate = coordinate(driver?.latitude, driver?.longitude)

  const initialCenter = useMemo<[number, number]>(() => {
    const nextCustomerCoordinate = coordinate(customer.latitude, customer.longitude)
    const nextDriverCoordinate = coordinate(driver?.latitude, driver?.longitude)

    if (nextCustomerCoordinate) return nextCustomerCoordinate
    if (nextDriverCoordinate) return nextDriverCoordinate
    return [-24.8679, 30.3308]
  }, [customer.latitude, customer.longitude, driver?.latitude, driver?.longitude])

  if (!initialCenterRef.current) {
    initialCenterRef.current = initialCenter
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: initialCenterRef.current ?? [-24.8679, 30.3308],
      zoom: 13,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      driverMarkerRef.current = null
      customerMarkerRef.current = null
      routeLineRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    const bounds: L.LatLngExpression[] = []

    if (customerCoordinate) {
      const customerLatLng: L.LatLngExpression = customerCoordinate
      bounds.push(customerLatLng)

      if (!customerMarkerRef.current) {
        customerMarkerRef.current = L.marker(customerLatLng, {
          icon: markerIcon('C', '#0A69F2'),
        }).addTo(map)
      } else {
        customerMarkerRef.current.setLatLng(customerLatLng)
      }

      customerMarkerRef.current.bindPopup(customer.address ?? 'Customer delivery location')
    }

    if (driverCoordinate) {
      const driverLatLng: L.LatLngExpression = driverCoordinate
      bounds.push(driverLatLng)

      if (!driverMarkerRef.current) {
        driverMarkerRef.current = L.marker(driverLatLng, {
          icon: markerIcon('D', '#16A34A'),
        }).addTo(map)
      } else {
        driverMarkerRef.current.setLatLng(driverLatLng)
      }

      driverMarkerRef.current.bindPopup(tracking.driver?.name ?? 'Driver')
    } else if (driverMarkerRef.current) {
      driverMarkerRef.current.remove()
      driverMarkerRef.current = null
    }

    if (bounds.length > 1) {
      if (!routeLineRef.current) {
        routeLineRef.current = L.polyline(bounds, {
          color: '#0f766e',
          weight: 4,
          opacity: 0.8,
          dashArray: '8 10',
        }).addTo(map)
      } else {
        routeLineRef.current.setLatLngs(bounds)
      }
      map.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 16 })
    } else if (bounds.length === 1) {
      routeLineRef.current?.remove()
      routeLineRef.current = null
      map.setView(bounds[0], 14)
    } else {
      routeLineRef.current?.remove()
      routeLineRef.current = null
    }
  }, [customer.address, customerCoordinate, driverCoordinate, tracking.driver?.name])

  return (
    <div className="overflow-hidden rounded-lg border border-water-100 bg-water-50">
      <div ref={containerRef} className="h-[360px] w-full sm:h-[460px]" />
    </div>
  )
}
