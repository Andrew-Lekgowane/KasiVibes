'use client'

import React, { useEffect, useMemo, useState } from 'react'

interface NavigationModalProps {
  originLat?: number
  originLng?: number
  destinationLat: number
  destinationLng: number
  originLabel?: string
  destinationLabel?: string
  onClose: () => void
}

interface Point {
  lat: number
  lng: number
}

interface RouteStep {
  instruction: string
  distance: number
}

interface RouteInfo {
  distance: number
  duration: number
  coordinates: Point[]
  steps: RouteStep[]
}

interface OsrmStep {
  distance: number
  maneuver?: {
    modifier?: string
    type?: string
    instruction?: string
  }
  name?: string
}

interface OsrmRouteResponse {
  routes?: Array<{
    distance: number
    duration: number
    geometry?: {
      coordinates?: Array<[number, number]>
    }
    legs?: Array<{
      steps?: OsrmStep[]
    }>
  }>
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`
  }
  return `${Math.round(meters)} m`
}

function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60))
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60)
    const remaining = minutes % 60
    return remaining > 0 ? `${hours} hr ${remaining} min` : `${hours} hr`
  }
  return `${minutes} min`
}

function makeInstruction(step: OsrmStep): string {
  if (step.maneuver?.instruction) {
    return step.maneuver.instruction
  }

  const modifier = step.maneuver?.modifier
  const type = step.maneuver?.type
  const road = step.name ? ` onto ${step.name}` : ''

  if (type === 'depart') return `Start${road}`
  if (type === 'arrive') return 'Arrive at the delivery location'
  if (modifier) return `${modifier.charAt(0).toUpperCase()}${modifier.slice(1)}${road}`
  return road ? `Continue${road}` : 'Continue'
}

export function NavigationModal({
  originLat,
  originLng,
  destinationLat,
  destinationLng,
  originLabel = 'Current Location',
  destinationLabel = 'Delivery Location',
  onClose,
}: NavigationModalProps): React.JSX.Element {
  const initialOrigin = originLat != null && originLng != null ? { lat: originLat, lng: originLng } : null
  const [origin, setOrigin] = useState<Point | null>(initialOrigin)
  const [route, setRoute] = useState<RouteInfo | null>(null)
  const [notice, setNotice] = useState<string>('Getting route...')

  const destination = useMemo<Point>(() => ({
    lat: destinationLat,
    lng: destinationLng,
  }), [destinationLat, destinationLng])

  useEffect(() => {
    if (origin) return

    if (!navigator.geolocation) {
      setNotice('Delivery location is shown. This browser cannot provide the driver location for routing.')
      return
    }

    setNotice('Allow location access to calculate the driving route.')
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setOrigin({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        })
      },
      () => {
        setNotice('Delivery location is shown. Allow location access to calculate the driving route.')
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    )
  }, [origin])

  useEffect(() => {
    if (!origin) return

    const routeOrigin = origin
    let cancelled = false
    const controller = new AbortController()

    async function loadRoute(): Promise<void> {
      setNotice('Calculating driving route...')
      try {
        const url = 'https://router.project-osrm.org/route/v1/driving/'
          + `${routeOrigin.lng},${routeOrigin.lat};${destination.lng},${destination.lat}`
          + '?overview=full&geometries=geojson&steps=true'

        const response = await fetch(url, { signal: controller.signal })
        if (!response.ok) {
          throw new Error('Route request failed')
        }

        const data = await response.json() as OsrmRouteResponse
        const firstRoute = data.routes?.[0]
        if (!firstRoute) {
          throw new Error('No route found')
        }

        const coordinates = firstRoute.geometry?.coordinates?.map(([lng, lat]) => ({ lat, lng })) ?? []
        const steps = firstRoute.legs?.flatMap((leg) => leg.steps ?? [])
          .map((step) => ({
            instruction: makeInstruction(step),
            distance: step.distance,
          }))
          .filter((step) => step.instruction.trim().length > 0)
          .slice(0, 12) ?? []

        if (!cancelled) {
          setRoute({
            distance: firstRoute.distance,
            duration: firstRoute.duration,
            coordinates,
            steps,
          })
          setNotice('')
        }
      } catch (error) {
        if (!cancelled && !(error instanceof DOMException && error.name === 'AbortError')) {
          setRoute(null)
          setNotice('Delivery location is shown. Route calculation is currently unavailable.')
        }
      }
    }

    void loadRoute()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [destination.lat, destination.lng, origin])

  const routePoints = route?.coordinates.length ? route.coordinates : [origin, destination].filter(Boolean) as Point[]
  const visiblePoints = routePoints.length > 0 ? routePoints : [destination]
  const latValues = visiblePoints.map((point) => point.lat)
  const lngValues = visiblePoints.map((point) => point.lng)
  const minLat = Math.min(...latValues, destination.lat) - 0.01
  const maxLat = Math.max(...latValues, destination.lat) + 0.01
  const minLng = Math.min(...lngValues, destination.lng) - 0.01
  const maxLng = Math.max(...lngValues, destination.lng) + 0.01

  const mapUrl =
    'https://www.openstreetmap.org/export/embed.html'
    + `?bbox=${minLng},${minLat},${maxLng},${maxLat}`
    + `&layer=mapnik&marker=${destination.lat},${destination.lng}`

  function toSvgPoint(point: Point): string {
    const x = ((point.lng - minLng) / (maxLng - minLng)) * 100
    const y = (1 - ((point.lat - minLat) / (maxLat - minLat))) * 100
    return `${x},${y}`
  }

  const routePolyline = route?.coordinates.map(toSvgPoint).join(' ') ?? ''
  const originPoint = origin ? toSvgPoint(origin) : null
  const destinationPoint = toSvgPoint(destination)

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-0 px-0">
      <div className="w-full h-screen bg-white overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-200 bg-slate-50 px-4 py-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-900 truncate">Live Navigation</p>
              <p className="text-xs text-gray-500 truncate">
                {route ? `${formatDistance(route.distance)} - ${formatDuration(route.duration)}` : notice}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-gray-500 hover:bg-gray-200 hover:text-gray-900 transition shrink-0"
            aria-label="Close navigation"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Map container */}
        <div className="flex-1 overflow-hidden relative">
          <iframe
            title={destinationLabel}
            src={mapUrl}
            className="absolute inset-0 h-full w-full border-0"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <svg
            className="pointer-events-none absolute inset-0 h-full w-full"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {routePolyline && (
              <polyline
                points={routePolyline}
                fill="none"
                stroke="#2563eb"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {originPoint && (
              <circle cx={originPoint.split(',')[0]} cy={originPoint.split(',')[1]} r="1.4" fill="#2563eb" />
            )}
            <circle cx={destinationPoint.split(',')[0]} cy={destinationPoint.split(',')[1]} r="1.6" fill="#dc2626" />
          </svg>
        </div>

        {/* Footer info */}
        <div className="border-t border-gray-200 bg-gray-50 px-4 py-3 shrink-0">
          <div className="space-y-3">
            <div className="text-sm min-w-0">
              <p className="text-gray-600 truncate">
                {origin ? (
                  <>
                    <span className="font-medium">{originLabel}</span> →{' '}
                  </>
                ) : null}
                <span className="font-medium">{destinationLabel}</span>
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Coordinates: {destinationLat.toFixed(6)}, {destinationLng.toFixed(6)}
              </p>
            </div>
            {route?.steps.length ? (
              <ol className="max-h-36 overflow-y-auto space-y-1 border-t border-gray-200 pt-2 text-xs text-gray-600">
                {route.steps.map((step, index) => (
                  <li key={`${step.instruction}-${index}`} className="flex gap-2">
                    <span className="font-semibold text-gray-400">{index + 1}.</span>
                    <span className="flex-1">{step.instruction}</span>
                    <span className="text-gray-400">{formatDistance(step.distance)}</span>
                  </li>
                ))}
              </ol>
            ) : notice ? (
              <p className="border-t border-gray-200 pt-2 text-xs text-gray-500">{notice}</p>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
