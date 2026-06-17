'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { authApi, getErrorMessage } from '@/lib/api'
import { saveAuth } from '@/lib/auth'
import { redirectByRole } from '@/lib/auth'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

type Role = 'customer' | 'driver'

interface FormState {
  name: string
  email: string
  phone: string
  password: string
  password_confirmation: string
  role: Role
  default_location_name: string
  vehicle_plate: string
  vehicle_capacity_liters: string
}

export default function RegisterPage() {
  const router  = useRouter()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors]   = useState<Record<string, string>>({})

  const [form, setForm] = useState<FormState>({
    name:                    '',
    email:                   '',
    phone:                   '',
    password:                '',
    password_confirmation:   '',
    role:                    'customer',
    default_location_name:   '',
    vehicle_plate:           '',
    vehicle_capacity_liters: '',
  })

  function set(field: keyof FormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function validate(): boolean {
    const e: Record<string, string> = {}
    if (!form.name)     e.name     = 'Name is required.'
    if (!form.email)    e.email    = 'Email is required.'
    if (!form.phone)    e.phone    = 'Phone number is required.'
    if (!form.password) e.password = 'Password is required.'
    if (form.password.length < 8) e.password = 'Password must be at least 8 characters.'
    if (form.password !== form.password_confirmation) {
      e.password_confirmation = 'Passwords do not match.'
    }
    if (form.role === 'customer' && !form.default_location_name.trim()) {
      e.default_location_name = 'Place or area name is required.'
    }
    if (form.role === 'driver') {
      if (!form.vehicle_plate)           e.vehicle_plate           = 'Vehicle plate is required.'
      if (!form.vehicle_capacity_liters) e.vehicle_capacity_liters = 'Vehicle capacity is required.'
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
        name:                    form.name,
        email:                   form.email,
        phone:                   form.phone,
        password:                form.password,
        password_confirmation:   form.password_confirmation,
        role:                    form.role,
        default_location_name:   form.role === 'customer' ? form.default_location_name.trim() : undefined,
        vehicle_plate:           form.role === 'driver' ? form.vehicle_plate : undefined,
        vehicle_capacity_liters: form.role === 'driver' ? Number(form.vehicle_capacity_liters) : undefined,
      })

      if (form.role === 'driver') {
        toast.success('Registration submitted! Awaiting admin approval.')
        router.push('/login')
      } else {
        saveAuth(data.token, data.user)
        toast.success('Welcome to WaterDrops!')
        window.location.href = redirectByRole(data.user.role)
      }
    } catch (err) {
      const msg = getErrorMessage(err)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <div className="mb-7">
        <p className="mb-3 inline-flex water-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
          Get started
        </p>
        <h2 className="text-3xl font-black leading-tight text-navy-950">Create your account</h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          Join WaterDrops as a customer or approved delivery driver.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Role selector */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-water-50 rounded-lg ring-1 ring-water-100">
          {(['customer', 'driver'] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => set('role', r)}
              className={[
                'py-2 rounded-md text-sm font-medium transition-colors capitalize',
                form.role === r
                  ? 'bg-white text-water-700 shadow-sm'
                  : 'text-gray-500 hover:text-navy-900',
              ].join(' ')}
            >
              {r === 'customer' ? 'Customer' : 'Driver'}
            </button>
          ))}
        </div>

        <Input label="Full Name"     value={form.name}  error={errors.name}  onChange={(e) => set('name', e.target.value)}  required />
        <Input label="Email"  type="email"  value={form.email} error={errors.email} onChange={(e) => set('email', e.target.value)} required />
        <Input label="Phone"  type="tel"    value={form.phone} error={errors.phone} onChange={(e) => set('phone', e.target.value)} placeholder="+27 71 234 5678" required />
        <Input label="Password" type="password" value={form.password} error={errors.password} onChange={(e) => set('password', e.target.value)} required />
        <Input label="Confirm Password" type="password" value={form.password_confirmation} error={errors.password_confirmation} onChange={(e) => set('password_confirmation', e.target.value)} required />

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
            <Input label="Tank Capacity (Litres)" type="number" value={form.vehicle_capacity_liters} error={errors.vehicle_capacity_liters} onChange={(e) => set('vehicle_capacity_liters', e.target.value)} placeholder="e.g. 5000" min="500" required />
          </div>
        )}

        <Button type="submit" loading={loading} size="lg" className="w-full">
          {form.role === 'driver' ? 'Submit Driver Application' : 'Create Account'}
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
