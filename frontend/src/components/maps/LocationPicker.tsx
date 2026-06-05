'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Loader } from '@googlemaps/js-api-loader'

interface LocationPickerProps {
  onLocationSelect: (lat: number, lng: number, address: string) => void
  error?: string
  defaultLat?: number
  defaultLng?: number
}

export function LocationPicker({
  onLocationSelect,
  error,
  defaultLat = -26.2041,  // Default: Johannesburg, SA
  defaultLng = 28.0473,
}: LocationPickerProps) {
  const mapRef      = useRef<HTMLDivElement>(null)
  const markerRef   = useRef<google.maps.Marker | null>(null)
  const geocoderRef = useRef<google.maps.Geocoder | null>(null)
  const [loaded, setLoaded]       = useState(false)
  const [mapError, setMapError]   = useState<string | null>(null)
  const [address, setAddress]     = useState('')

  const reverseGeocode = useCallback(
    async (lat: number, lng: number) => {
      if (!geocoderRef.current) return ''
      try {
        const result = await geocoderRef.current.geocode({ location: { lat, lng } })
        return result.results[0]?.formatted_address ?? `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      } catch {
        return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
      }
    },
    []
  )

  useEffect(() => {
    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY
    if (!apiKey) {
      setMapError('Google Maps API key is not configured.')
      return
    }

    const loader = new Loader({ apiKey, version: 'weekly', libraries: ['geocoding'] })

    loader.load().then(() => {
      if (!mapRef.current) return

      const map = new google.maps.Map(mapRef.current, {
        center:    { lat: defaultLat, lng: defaultLng },
        zoom:      13,
        mapTypeControl: false,
        streetViewControl: false,
      })

      geocoderRef.current = new google.maps.Geocoder()

      const marker = new google.maps.Marker({
        position:  { lat: defaultLat, lng: defaultLng },
        map,
        draggable: true,
        title:     'Drag to your delivery location',
      })
      markerRef.current = marker

      const handlePositionChange = async (lat: number, lng: number) => {
        const addr = await reverseGeocode(lat, lng)
        setAddress(addr)
        onLocationSelect(lat, lng, addr)
      }

      // Click on map
      map.addListener('click', async (e: google.maps.MapMouseEvent) => {
        if (!e.latLng) return
        const lat = e.latLng.lat()
        const lng = e.latLng.lng()
        marker.setPosition(e.latLng)
        await handlePositionChange(lat, lng)
      })

      // Drag marker
      marker.addListener('dragend', async () => {
        const pos = marker.getPosition()
        if (!pos) return
        await handlePositionChange(pos.lat(), pos.lng())
      })

      setLoaded(true)
    }).catch(() => {
      setMapError('Failed to load Google Maps. Check your API key.')
    })
  }, [defaultLat, defaultLng, onLocationSelect, reverseGeocode])

  if (mapError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
        {mapError}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="text-sm font-medium text-gray-700">
        Delivery Location <span className="text-gray-400">(click or drag pin)</span>
      </label>
      <div
        ref={mapRef}
        className="w-full h-56 rounded-lg border border-gray-200 bg-gray-100"
        style={{ minHeight: '220px' }}
      />
      {address && (
        <p className="text-xs text-gray-500 flex items-center gap-1">
          <svg className="h-3.5 w-3.5 text-water-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5.05 4.05a7 7 0 119.9 9.9L10 18.9l-4.95-4.95a7 7 0 010-9.9zM10 11a2 2 0 100-4 2 2 0 000 4z" clipRule="evenodd" />
          </svg>
          {address}
        </p>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
