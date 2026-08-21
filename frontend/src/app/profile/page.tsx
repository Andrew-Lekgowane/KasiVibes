'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'
import { Copy } from 'lucide-react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Badge } from '@/components/ui/Badge'
import type { BadgeColor } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useAuth } from '@/context/AuthContext'
import { authApi, getErrorFields, getErrorMessage } from '@/lib/api'
import type { UserRole } from '@/lib/types'

interface ProfileForm {
  name: string
  email: string
  phone: string
  default_location_name: string
  vehicle_plate: string
  vehicle_capacity_liters: string
}

const roleBadgeColor: Record<UserRole, BadgeColor> = {
  admin: 'blue',
  supplier: 'green',
  driver: 'orange',
  customer: 'gray',
}

function isSyntheticEmail(email: string, role: UserRole): boolean {
  return role !== 'admin' && email.endsWith('@phone.waterdrops.local')
}

export default function ProfilePage(): React.JSX.Element {
  const router = useRouter()
  const { user, loading, setUser } = useAuth()
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [form, setForm] = useState<ProfileForm>({
    name: '',
    email: '',
    phone: '',
    default_location_name: '',
    vehicle_plate: '',
    vehicle_capacity_liters: '',
  })

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login')
    }
  }, [loading, user, router])

  useEffect(() => {
    if (!user) return

    setForm({
      name: user.name ?? '',
      email: isSyntheticEmail(user.email, user.role) ? '' : user.email,
      phone: user.phone ?? '',
      default_location_name: user.default_location_name ?? '',
      vehicle_plate: user.driver_profile?.vehicle_plate ?? '',
      vehicle_capacity_liters: user.driver_profile?.vehicle_capacity_liters
        ? String(user.driver_profile.vehicle_capacity_liters)
        : '',
    })
  }, [user])

  function set(field: keyof ProfileForm, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: '' }))
  }

  async function copyAccountNumber(accountNumber: string, label: 'customer' | 'driver'): Promise<void> {
    try {
      await navigator.clipboard.writeText(accountNumber)
      toast.success(`${label === 'driver' ? 'Driver' : 'Customer'} number copied.`)
    } catch {
      toast.error(`Could not copy ${label} number.`)
    }
  }

  function validate(): boolean {
    if (!user) return false

    const nextErrors: Record<string, string> = {}

    if (!form.name.trim()) nextErrors.name = 'Name is required.'
    if (user.role === 'admin' && !form.email.trim()) nextErrors.email = 'Email address is required.'
    if (user.role !== 'admin' && !form.phone.trim()) nextErrors.phone = 'Cell number is required.'
    if (user.role === 'customer' && !form.default_location_name.trim()) {
      nextErrors.default_location_name = 'Place or area name is required.'
    }
    if (user.role === 'driver') {
      if (!form.vehicle_plate.trim()) nextErrors.vehicle_plate = 'Vehicle plate is required.'
      if (!form.vehicle_capacity_liters) nextErrors.vehicle_capacity_liters = 'Vehicle capacity is required.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  async function saveProfile(): Promise<void> {
    if (!user || !validate()) return

    setSaving(true)
    try {
      const updated = await authApi.updateProfile({
        name: form.name.trim(),
        email: user.role === 'admin' ? form.email.trim() : undefined,
        phone: form.phone.trim() || null,
        default_location_name: user.role === 'customer' ? form.default_location_name.trim() : undefined,
        vehicle_plate: user.role === 'driver' ? form.vehicle_plate.trim() : undefined,
        vehicle_capacity_liters: user.role === 'driver' ? Number(form.vehicle_capacity_liters) : undefined,
      })

      setUser(updated)
      toast.success('Profile updated.')
    } catch (err) {
      setErrors(getErrorFields(err))
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading || !user) {
    return (
      <DashboardLayout title="Profile">
        <PageLoader />
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout title="Profile">
      <div className="mx-auto max-w-3xl space-y-5 pb-6">
        <Card>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-water-500 to-navy-700 text-lg font-bold text-white shadow-water">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold text-navy-950">{user.name}</h2>
                <p className="text-sm text-gray-500">
                  {user.role === 'admin' ? user.email : user.phone || 'No cell number saved'}
                </p>
                {user.role === 'customer' && user.customer_number && (
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-water-700">
                    Customer No. {user.customer_number}
                  </p>
                )}
                {user.role === 'driver' && user.driver_profile?.driver_number && (
                  <p className="mt-1 text-xs font-bold uppercase tracking-[0.12em] text-water-700">
                    Driver No. {user.driver_profile.driver_number}
                  </p>
                )}
              </div>
            </div>
            <Badge color={roleBadgeColor[user.role]}>{user.role}</Badge>
          </div>
        </Card>

        <Card>
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-gray-800">Account Details</h3>
              <p className="mt-1 text-sm text-gray-500">
                Keep your profile accurate so the right contact and delivery details stay attached to your account.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                value={form.name}
                error={errors.name}
                onChange={(e) => set('name', e.target.value)}
                required
              />
              {user.role === 'admin' ? (
                <Input
                  label="Email Address"
                  type="email"
                  value={form.email}
                  error={errors.email}
                  onChange={(e) => set('email', e.target.value)}
                  required
                />
              ) : (
                <Input
                  label="Cell Number"
                  type="tel"
                  value={form.phone}
                  error={errors.phone}
                  onChange={(e) => set('phone', e.target.value)}
                  placeholder="071 234 5678"
                  required
                />
              )}
            </div>

            {user.role === 'customer' && (
              <div className="space-y-4">
                {user.customer_number && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="customer_number" className="text-sm font-semibold text-navy-900">
                      Customer Number
                    </label>
                    <div className="relative">
                      <input
                        id="customer_number"
                        value={user.customer_number}
                        readOnly
                        className="w-full rounded-lg border border-water-100 bg-white px-3 py-2.5 pr-24 text-sm text-navy-900 shadow-sm transition-colors focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                      />
                      <button
                        type="button"
                        aria-label="Copy customer number"
                        title="Copy customer number"
                        className="absolute inset-y-1 right-1 flex items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-gray-500 transition-colors hover:bg-water-50 hover:text-water-700 focus:outline-none focus:ring-2 focus:ring-water-400"
                        onClick={() => void copyAccountNumber(user.customer_number ?? '', 'customer')}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-gray-500">
                      Use this number if you need to recover your account.
                    </p>
                  </div>
                )}
                <Input
                  label="Place / Area Name"
                  value={form.default_location_name}
                  error={errors.default_location_name}
                  onChange={(e) => set('default_location_name', e.target.value)}
                  placeholder="e.g. Praktiseer, Alverton, Ga-Motodi"
                  required
                />
              </div>
            )}

            {user.role === 'driver' && (
              <div className="space-y-4 rounded-lg border border-gray-100 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-water-700">Driver Profile</p>
                  {user.driver_profile && (
                    <Badge color={user.driver_profile.is_approved ? 'green' : 'yellow'}>
                      {user.driver_profile.is_approved ? 'Approved' : 'Pending approval'}
                    </Badge>
                  )}
                </div>
                {user.driver_profile?.driver_number && (
                  <div className="flex flex-col gap-1">
                    <label htmlFor="driver_number" className="text-sm font-semibold text-navy-900">
                      Driver Number
                    </label>
                    <div className="relative">
                      <input
                        id="driver_number"
                        value={user.driver_profile.driver_number}
                        readOnly
                        className="w-full rounded-lg border border-water-100 bg-white px-3 py-2.5 pr-24 text-sm text-navy-900 shadow-sm transition-colors focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                      />
                      <button
                        type="button"
                        aria-label="Copy driver number"
                        title="Copy driver number"
                        className="absolute inset-y-1 right-1 flex items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-gray-500 transition-colors hover:bg-water-50 hover:text-water-700 focus:outline-none focus:ring-2 focus:ring-water-400"
                        onClick={() => void copyAccountNumber(user.driver_profile?.driver_number ?? '', 'driver')}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy
                      </button>
                    </div>
                    <p className="text-xs text-gray-500">
                      Use this number with your latest order details if you need to recover your account.
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Vehicle Plate"
                    value={form.vehicle_plate}
                    error={errors.vehicle_plate}
                    onChange={(e) => set('vehicle_plate', e.target.value)}
                    placeholder="e.g. ABC 123 GP"
                    required
                  />
                  <Input
                    label="Tank Capacity (Litres)"
                    type="number"
                    value={form.vehicle_capacity_liters}
                    error={errors.vehicle_capacity_liters}
                    onChange={(e) => set('vehicle_capacity_liters', e.target.value)}
                    min="100"
                    required
                  />
                </div>
              </div>
            )}

            {user.role === 'admin' && (
              <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
                Admin access is controlled by the seeded admin accounts. Public registration cannot create admins.
              </div>
            )}

            <Button loading={saving} onClick={() => void saveProfile()}>
              Save Profile
            </Button>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  )
}
