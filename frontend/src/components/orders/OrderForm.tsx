'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { LocationPicker } from '@/components/maps/LocationPicker'
import { orderApi, getErrorMessage } from '@/lib/api'
import type { CreateOrderPayload, DeliveryType, PublicPricing } from '@/lib/types'

// ─── Constants ────────────────────────────────────────────────────────────────

const DELIVERY_TYPE_OPTIONS: SelectOption[] = [
  { value: 'asap',      label: 'As Soon As Possible (ASAP)' },
  { value: 'scheduled', label: 'Scheduled Delivery'         },
]

function fmt(amount: number) {
  return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// ─── Tank item ────────────────────────────────────────────────────────────────

interface TankItem {
  id: number
  quantity_liters: number
}

// ─── Form state shape ─────────────────────────────────────────────────────────

interface OrderFormState {
  tanks: TankItem[]
  delivery_type: DeliveryType
  scheduled_at: string
  address: string
  lat: number
  lng: number
  notes: string
}

let nextTankId = 1

function makeInitialState(): OrderFormState {
  return {
    tanks:         [{ id: nextTankId++, quantity_liters: 0 }],
    delivery_type: 'asap',
    scheduled_at:  '',
    address:       '',
    lat:           0,
    lng:           0,
    notes:         '',
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface OrderFormProps {
  onClose?: () => void
}

export function OrderForm({ onClose }: OrderFormProps): React.JSX.Element {
  const router = useRouter()

  const [loading, setLoading]             = useState<boolean>(false)
  const [pricing, setPricing]             = useState<PublicPricing | null>(null)
  const [pricingError, setPricingError]   = useState<string | null>(null)
  const [form, setForm]                   = useState<OrderFormState>(makeInitialState)
  const [errors, setErrors]               = useState<Partial<Record<string, string>>>({})

  // Fetch prices from backend on mount
  useEffect(() => {
    orderApi.pricing()
      .then((data) => {
        setPricing(data)
        // Default the first tank to the first tier
        if (data.tiers.length > 0) {
          setForm((prev) => {
            const first = prev.tanks[0]
            if (first && first.quantity_liters === 0) {
              return { ...prev, tanks: [{ ...first, quantity_liters: data.tiers[0] }] }
            }
            return prev
          })
        }
      })
      .catch((e) => setPricingError(getErrorMessage(e)))
  }, [])

  // Build quantity options from backend tiers + prices
  const quantityOptions: SelectOption[] = pricing
    ? pricing.tiers
        .filter((tier) => pricing.prices[String(tier)] !== undefined)
        .map((tier) => ({
          value: tier,
          label: `${tier.toLocaleString()} L — ${fmt(pricing.prices[String(tier)])}`,
        }))
    : []

  // Compute total price
  const totalPrice = pricing
    ? form.tanks.reduce((sum, t) => {
        const p = t.quantity_liters ? pricing.prices[String(t.quantity_liters)] : undefined
        return sum + (p ?? 0)
      }, 0)
    : 0

  const allTanksSelected = form.tanks.every((t) => t.quantity_liters > 0)

  function setField<K extends keyof OrderFormState>(field: K, value: OrderFormState[K]): void {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function setTankSize(tankId: number, qty: number): void {
    setForm((prev) => ({
      ...prev,
      tanks: prev.tanks.map((t) => (t.id === tankId ? { ...t, quantity_liters: qty } : t)),
    }))
  }

  function addTank(): void {
    const defaultTier = pricing && pricing.tiers.length > 0 ? pricing.tiers[0] : 0
    setForm((prev) => ({
      ...prev,
      tanks: [...prev.tanks, { id: nextTankId++, quantity_liters: defaultTier }],
    }))
  }

  function removeTank(tankId: number): void {
    setForm((prev) => ({
      ...prev,
      tanks: prev.tanks.filter((t) => t.id !== tankId),
    }))
  }

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (!form.tanks.length) e.tanks = 'Add at least one tank.'
    form.tanks.forEach((t, i) => {
      if (!t.quantity_liters) e[`tank_${i}`] = 'Select a size for each tank.'
    })
    if (!form.address.trim()) e.address = 'Delivery address is required.'
    if (form.delivery_type === 'scheduled' && !form.scheduled_at) {
      e.scheduled_at = 'A date and time is required for scheduled deliveries.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const payload: CreateOrderPayload = {
        items: form.tanks.map((t) => ({ quantity_liters: t.quantity_liters })),
        delivery_type: form.delivery_type,
        address:       form.address,
        lat:           form.lat,
        lng:           form.lng,
        ...(form.notes         && { notes: form.notes }),
        ...(form.delivery_type === 'scheduled' && { scheduled_at: form.scheduled_at }),
      }

      await orderApi.create(payload)
      toast.success('Order placed successfully!')
      if (onClose) onClose()
      else router.push('/customer/orders')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const minScheduled = new Date()
  minScheduled.setMinutes(minScheduled.getMinutes() + 5)

  if (pricingError) {
    return <p className="text-red-500 text-sm">Failed to load pricing: {pricingError}</p>
  }

  if (!pricing) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <form onSubmit={(e) => { void handleSubmit(e) }} className="space-y-5">

      {/* Tank rows */}
      <div className="space-y-3">
        <label className="block text-sm font-medium text-gray-700">
          Water Tanks {form.tanks.length > 1 && <span className="text-gray-400">({form.tanks.length} tanks)</span>}
        </label>

        {form.tanks.map((tank, idx) => (
          <div key={tank.id} className="flex items-center gap-2">
            <div className="flex-1">
              <Select
                label={form.tanks.length > 1 ? `Tank ${idx + 1}` : undefined}
                value={tank.quantity_liters}
                options={quantityOptions}
                onChange={(e) => setTankSize(tank.id, Number(e.target.value))}
              />
            </div>
            {form.tanks.length > 1 && (
              <button
                type="button"
                onClick={() => removeTank(tank.id)}
                className="mt-1 p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Remove tank"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        ))}

        {errors.tanks && <p className="text-sm text-red-500">{errors.tanks}</p>}

        <button
          type="button"
          onClick={addTank}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Another Tank
        </button>
      </div>

      {/* Price summary */}
      {allTanksSelected && totalPrice > 0 && (
        <div className="rounded-lg bg-blue-50 border border-blue-100 px-4 py-3">
          {form.tanks.length > 1 && (
            <ul className="text-sm text-blue-600 mb-2 space-y-0.5">
              {form.tanks.map((t, i) => {
                const p = pricing.prices[String(t.quantity_liters)] ?? 0
                return (
                  <li key={t.id} className="flex justify-between">
                    <span>Tank {i + 1}: {t.quantity_liters.toLocaleString()} L</span>
                    <span>{fmt(p)}</span>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm text-blue-700 font-medium">
              {form.tanks.length > 1 ? 'Total Price' : 'Delivery Price'}
            </span>
            <span className="text-lg font-bold text-blue-800">{fmt(totalPrice)}</span>
          </div>
          <p className="text-xs text-blue-500 mt-1">
            {form.tanks.length === 1
              ? `Price for ${form.tanks[0].quantity_liters.toLocaleString()} litres of water delivered to your location.`
              : `${form.tanks.length} tanks · ${form.tanks.reduce((s, t) => s + t.quantity_liters, 0).toLocaleString()} litres total.`
            }
          </p>
        </div>
      )}

      <Select
        label="Delivery Type"
        value={form.delivery_type}
        options={DELIVERY_TYPE_OPTIONS}
        onChange={(e) => setField('delivery_type', e.target.value as DeliveryType)}
      />

      {form.delivery_type === 'scheduled' && (
        <Input
          label="Scheduled Date &amp; Time"
          type="datetime-local"
          value={form.scheduled_at}
          error={errors.scheduled_at}
          min={minScheduled.toISOString().slice(0, 16)}
          onChange={(e) => setField('scheduled_at', e.target.value)}
        />
      )}

      <LocationPicker
        onLocationSelect={(lat, lng, address) => {
          setField('lat',     lat)
          setField('lng',     lng)
          setField('address', address)
        }}
        error={errors.location}
      />

      <Input
        label="Delivery Address"
        value={form.address}
        error={errors.address}
        placeholder="e.g. 12 Main Street, Township"
        onChange={(e) => setField('address', e.target.value)}
      />

      <Textarea
        label="Notes (optional)"
        value={form.notes}
        placeholder="Any special instructions for the driver..."
        onChange={(e) => setField('notes', e.target.value)}
      />

      <Button type="submit" loading={loading} size="lg" className="w-full">
        {allTanksSelected && totalPrice > 0 ? `Place Order — ${fmt(totalPrice)}` : 'Place Order'}
      </Button>
    </form>
  )
}
