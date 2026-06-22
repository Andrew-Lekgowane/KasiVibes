'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { authApi, getErrorFields, getErrorMessage } from '@/lib/api'
import type { ForgotPasswordResponse } from '@/lib/types'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

interface RecoveryForm {
  identifier: string
  last_order_amount: string
  last_order_date: string
  last_order_liters: string
}

type RecoveryAccountType = 'customer' | 'driver'

export default function ForgotPasswordPage(): React.JSX.Element {
  const [form, setForm] = useState<RecoveryForm>({
    identifier: '',
    last_order_amount: '',
    last_order_date: '',
    last_order_liters: '',
  })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null)
  const [accountType, setAccountType] = useState<RecoveryAccountType | null>(null)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})

  function set(field: keyof RecoveryForm, value: string): void {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function resetLookup(): void {
    setAccountType(null)
    setResult(null)
    setError('')
    setFieldErrors({})
    setForm((current) => ({
      ...current,
      last_order_amount: '',
      last_order_date: '',
      last_order_liters: '',
    }))
  }

  async function handleLookup(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)

    try {
      const account = await authApi.recoveryAccount({ identifier: form.identifier })

      if (account.account_type === 'customer') {
        const data = await authApi.forgotPassword({ identifier: form.identifier })
        setResult(data)
        toast.success('Customer account verified.')
        return
      }

      setAccountType(account.account_type)
      toast.success(account.message)
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
      setFieldErrors(getErrorFields(err))
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  async function handleDriverSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    setFieldErrors({})
    setLoading(true)

    try {
      const data = await authApi.forgotPassword(form)
      setResult(data)
      toast.success('Driver account verified.')
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
      setFieldErrors(getErrorFields(err))
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  if (result) {
    return (
      <>
        <div className="mb-6">
          <p className="mb-2 inline-flex water-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
            Check recovery
          </p>
          <h2 className="text-2xl font-black leading-tight text-navy-950 sm:text-3xl">Reset link prepared</h2>
          <p className="mt-2 text-sm leading-6 text-gray-500">{result.message}</p>
        </div>

        {result.reset_url && (
          <Link
            href={result.reset_url}
            className="mb-4 inline-flex w-full items-center justify-center rounded-lg bg-water-600 px-4 py-3 text-sm font-bold text-white shadow-water transition hover:bg-water-500"
          >
            Open reset form
          </Link>
        )}

        <p className="rounded-lg border border-water-100 bg-water-50 px-4 py-3 text-sm leading-6 text-gray-600">
          Customer recovery uses the customer number. Driver recovery uses the driver number and latest order details before the reset link appears.
        </p>

        <p className="mt-6 text-center text-sm text-gray-500">
          Remembered it?{' '}
          <Link href="/login" className="font-semibold text-water-700 hover:underline">
            Sign in
          </Link>
        </p>
      </>
    )
  }

  return (
    <>
      <div className="mb-6">
        <p className="mb-2 inline-flex water-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
          Password help
        </p>
        <h2 className="text-2xl font-black leading-tight text-navy-950 sm:text-3xl">Recover your password</h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          Start with your customer number or driver number. The system will ask for the right information after it checks the number.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={accountType === 'driver' ? handleDriverSubmit : handleLookup} className="space-y-4">
        <Input
          label="Customer or driver number"
          type="text"
          autoComplete="username"
          value={form.identifier}
          error={fieldErrors.identifier}
          onChange={(e) => set('identifier', e.target.value)}
          placeholder="WD-C-000001 or WD-D-000001"
          readOnly={accountType === 'driver'}
          required
        />

        {accountType === 'driver' && (
          <>
            <div className="rounded-lg border border-water-100 bg-water-50 px-4 py-3 text-sm leading-6 text-gray-600">
              Driver account found. Enter the latest order details to continue.
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Last order amount (R)"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={form.last_order_amount}
                error={fieldErrors.last_order_amount}
                onChange={(e) => set('last_order_amount', e.target.value)}
                placeholder="50.00"
                required
              />
              <Input
                label="Last order date"
                type="date"
                value={form.last_order_date}
                error={fieldErrors.last_order_date}
                onChange={(e) => set('last_order_date', e.target.value)}
                required
              />
            </div>

            <Input
              label="Amount of litres"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              value={form.last_order_liters}
              error={fieldErrors.last_order_liters}
              onChange={(e) => set('last_order_liters', e.target.value)}
              placeholder="500"
              required
            />
          </>
        )}

        <div className="flex flex-col gap-2 sm:flex-row">
          {accountType === 'driver' && (
            <Button type="button" variant="secondary" className="sm:w-auto" onClick={resetLookup}>
              Change Number
            </Button>
          )}
          <Button type="submit" loading={loading} className="flex-1" size="lg">
            {accountType === 'driver' ? 'Verify Driver Details' : 'Continue'}
          </Button>
        </div>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Back to{' '}
        <Link href="/login" className="font-semibold text-water-700 hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
