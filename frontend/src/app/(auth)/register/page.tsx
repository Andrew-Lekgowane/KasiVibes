'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Store, Truck, UserRound } from 'lucide-react'
import toast from 'react-hot-toast'
import { authApi, getErrorFields, getErrorMessage } from '@/lib/api'
import { saveAuth } from '@/lib/auth'
import { redirectByRole } from '@/lib/auth'
import { Input, Textarea } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

type Role = 'customer' | 'supplier' | 'driver'

const roleOptions: Array<{
  value: Role
  label: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { value: 'customer', label: 'Customer', icon: UserRound },
  { value: 'supplier', label: 'Supplier', icon: Store },
  { value: 'driver', label: 'Driver', icon: Truck },
]

interface FormState {
  name: string
  phone: string
  password: string
  password_confirmation: string
  role: Role
  default_location_name: string
  vehicle_plate: string
  vehicle_capacity_liters: string
  business_name: string
  business_description: string
  business_address: string
  store_name: string
}

export default function RegisterPage() {
  const router  = useRouter()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors]   = useState<Record<string, string>>({})

  const [form, setForm] = useState<FormState>({
    name:                    '',
    phone:                   '',
    password:                '',
    password_confirmation:   '',
    role:                    'customer',
    default_location_name:   '',
    vehicle_plate:           '',
    vehicle_capacity_liters: '',
    business_name:           '',
    business_description:    '',
    business_address:        '',
    store_name:              '',
  })

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((current) => {
      if (!current[field]) return current
      const next = { ...current }
      delete next[field]
      return next
    })
  }

  function selectRole(role: Role): void {
    setForm((prev) => ({ ...prev, role }))
    setErrors({})
  }

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (!form.name.trim())  e.name  = 'Name is required.'
    if (!form.phone.trim()) e.phone = 'Cell number is required.'
    if (!form.password) e.password = 'Password is required.'
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.'
    if (form.password !== form.password_confirmation) {
      e.password_confirmation = 'Passwords do not match.'
    }
    if (form.role === 'customer' && !form.default_location_name.trim()) {
      e.default_location_name = 'Place or area name is required.'
    }
    if (form.role === 'driver') {
      const capacity = Number(form.vehicle_capacity_liters)
      if (!form.vehicle_plate.trim()) e.vehicle_plate = 'Vehicle plate is required.'
      if (!Number.isInteger(capacity) || capacity < 100) {
        e.vehicle_capacity_liters = 'Vehicle capacity must be at least 100 litres.'
      }
    }
    if (form.role === 'supplier') {
      if (!form.business_name.trim()) e.business_name = 'Business name is required.'
      if (!form.business_address.trim()) e.business_address = 'Business address is required.'
    }
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const data = await authApi.register({
        name:                    form.name.trim(),
        phone:                   form.phone.trim(),
        password:                form.password,
        password_confirmation:   form.password_confirmation,
        role:                    form.role,
        default_location_name:   form.role === 'customer' ? form.default_location_name.trim() : undefined,
        vehicle_plate:           form.role === 'driver' ? form.vehicle_plate.trim() : undefined,
        vehicle_capacity_liters: form.role === 'driver' ? Number(form.vehicle_capacity_liters) : undefined,
        business_name:           form.role === 'supplier' ? form.business_name.trim() : undefined,
        business_description:    form.role === 'supplier' ? form.business_description.trim() : undefined,
        business_address:        form.role === 'supplier' ? form.business_address.trim() : undefined,
        store_name:              form.role === 'supplier' ? form.store_name.trim() || undefined : undefined,
      })

      if (form.role === 'driver') {
        toast.success('Registration submitted! Awaiting admin approval.')
        router.replace('/login')
      } else {
        saveAuth(data.token, data.user)
        toast.success(form.role === 'supplier'
          ? 'Supplier account created. Your store is pending approval.'
          : 'Welcome to KasiVibes!')
        window.location.href = redirectByRole(data.user)
      }
    } catch (err) {
      const msg = getErrorMessage(err)
      setErrors(getErrorFields(err))
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="mb-7">
        <p className="mb-3 inline-flex vibe-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
          Get started
        </p>
        <h2 className="text-3xl font-black leading-tight text-navy-950">Create your account</h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">Shop nearby, sell through your local store, or deliver across the kasi.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="mb-2 text-xs font-bold uppercase text-gray-500">Register as</p>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-water-50 p-1 ring-1 ring-water-100" role="group" aria-label="Account type">
          {roleOptions.map((option) => {
            const Icon = option.icon
            return (
            <button
              key={option.value}
              type="button"
              onClick={() => selectRole(option.value)}
              aria-pressed={form.role === option.value}
              className={[
                'flex min-h-16 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-xs font-bold transition-colors sm:text-sm',
                form.role === option.value
                  ? 'bg-white text-water-700 shadow-sm'
                  : 'text-gray-500 hover:text-navy-900',
              ].join(' ')}
            >
              <Icon className="h-4 w-4" />
              {option.label}
            </button>
            )
          })}
          </div>
        </div>

        <Input label="Full Name" value={form.name} error={errors.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" required />
        <Input label="Cell Number" type="tel" value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} placeholder="071 234 5678" autoComplete="tel" required />
        <Input label="Password" type="password" value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} autoComplete="new-password" required />
        <Input label="Confirm Password" type="password" value={form.password_confirmation} error={errors.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} autoComplete="new-password" required />

        {form.role === 'customer' && (
          <Input
            label="Place / Area Name"
            value={form.default_location_name}
            error={errors.default_location_name}
            onChange={(e) => set('default_location_name', e.target.value)}
            placeholder="e.g. Praktiseer, Alverton, Ga-Motodi"
            className="placeholder:text-gray-500"
            required
          />
        )}

        {form.role === 'driver' && (
          <div className="pt-2 border-t border-gray-100 space-y-4">
            <p className="text-xs text-water-700 font-bold uppercase tracking-[0.16em]">Vehicle Details</p>
            <Input label="Vehicle Plate" value={form.vehicle_plate} error={errors.vehicle_plate} onChange={(e) => set('vehicle_plate', e.target.value)} placeholder="e.g. ABC 123 GP" required />
            <Input label="Tank Capacity (Litres)" type="number" value={form.vehicle_capacity_liters} error={errors.vehicle_capacity_liters} onChange={(e) => set('vehicle_capacity_liters', e.target.value)} placeholder="e.g. 5000" min="100" required />
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Driver applications require admin approval before deliveries become available.</p>
          </div>
        )}

        {form.role === 'supplier' && (
          <div className="space-y-4 border-t border-gray-100 pt-2">
            <p className="text-xs font-bold uppercase text-water-700">Store details</p>
            <Input label="Business Name" value={form.business_name} error={errors.business_name} onChange={(event) => set('business_name', event.target.value)} placeholder="e.g. Kasi Fresh Foods" required />
            <Input label="Store Name" value={form.store_name} error={errors.store_name} onChange={(event) => set('store_name', event.target.value)} placeholder="Leave blank to use the business name" />
            <Input label="Business Address" value={form.business_address} error={errors.business_address} onChange={(event) => set('business_address', event.target.value)} placeholder="Street and area" required />
            <Textarea label="What do you sell?" value={form.business_description} error={errors.business_description} onChange={(event) => set('business_description', event.target.value)} placeholder="Tell customers what makes your store useful." />
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">Supplier stores remain private until an admin approves the account.</p>
          </div>
        )}

        <Button type="submit" loading={loading} size="lg" className="w-full">
          {form.role === 'driver' ? 'Submit Driver Application' : form.role === 'supplier' ? 'Create Store Account' : 'Create Account'}
        </Button>
      </form>

      <p className="text-center text-sm text-gray-500 mt-6">
        Already have an account?{' '}
        <Link href="/login" className="text-water-700 font-semibold hover:underline">
          Sign In
        </Link>
      </p>
    </>
  )
}
