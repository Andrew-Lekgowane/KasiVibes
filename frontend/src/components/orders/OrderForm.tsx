'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import type { SelectOption } from '@/components/ui/Input'
import { LocationPicker } from '@/components/maps/LocationPicker'
import { orderApi, getErrorMessage } from '@/lib/api'
import type { CreateOrderPayload, DeliveryType } from '@/lib/types'

// ─── Constants ────────────────────────────────────────────────────────────────

const QUANTITY_OPTIONS: SelectOption[] = [
  { value: 500,   label: '500 L'    },
  { value: 1000,  label: '1,000 L'  },
  { value: 2000,  label: '2,000 L'  },
  { value: 5000,  label: '5,000 L'  },
  { value: 10000, label: '10,000 L' },
]

const DELIVERY_TYPE_OPTIONS: SelectOption[] = [
  { value: 'asap',      label: 'As Soon As Possible (ASAP)' },
  { value: 'scheduled', label: 'Scheduled Delivery'         },
]

// ─── Form state shape ─────────────────────────────────────────────────────────

interface OrderFormState {
  quantity_liters: number
  delivery_type: DeliveryType
  scheduled_at: string
  address: string
  lat: number
  lng: number
  notes: string
}

const INITIAL_STATE: OrderFormState = {
  quantity_liters: 1000,
  delivery_type:   'asap',
  scheduled_at:    '',
  address:         '',
  lat:             0,
  lng:             0,
  notes:           '',
}

// ─── Component ────────────────────────────────────────────────────────────────

interface OrderFormProps {
  onClose?: () => void
}

export function OrderForm({ onClose }: OrderFormProps): React.JSX.Element {
  const router = useRouter()

  const [loading, setLoading] = useState<boolean>(false)
  const [form,    setForm]    = useState<OrderFormState>(INITIAL_STATE)
  const [errors,  setErrors]  = useState<Partial<Record<keyof OrderFormState | 'location', string>>>({})

  function setField<K extends keyof OrderFormState>(field: K, value: OrderFormState[K]): void {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function validate(): boolean {
    const e: typeof errors = {}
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
        quantity_liters: form.quantity_liters,
        delivery_type:   form.delivery_type,
        address:         form.address,
        lat:             form.lat,
        lng:             form.lng,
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

  return (
    <form onSubmit={(e) => { void handleSubmit(e) }} className="space-y-5">
      <Select
        label="Water Quantity"
        value={form.quantity_liters}
        options={QUANTITY_OPTIONS}
        onChange={(e) => setField('quantity_liters', Number(e.target.value))}
      />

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
        Place Order
      </Button>
    </form>
  )
}
