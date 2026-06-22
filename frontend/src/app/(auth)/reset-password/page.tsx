'use client'

import React, { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'
import { authApi, getErrorMessage } from '@/lib/api'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

interface FormState {
  identifier: string
  token: string
  password: string
  password_confirmation: string
}

function ResetPasswordForm(): React.JSX.Element {
  const searchParams = useSearchParams()
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState<FormState>(() => ({
    identifier: searchParams.get('identifier') ?? '',
    token: searchParams.get('token') ?? '',
    password: '',
    password_confirmation: '',
  }))

  function set(field: keyof FormState, value: string): void {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const data = await authApi.resetPassword(form)
      setDone(true)
      toast.success(data.message)
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <>
        <div className="mb-6">
          <p className="mb-2 inline-flex water-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
            Password reset
          </p>
          <h2 className="text-2xl font-black leading-tight text-navy-950 sm:text-3xl">Your password is updated</h2>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            Sign in again with your new password. Existing sessions for this account have been cleared.
          </p>
        </div>

        <Link
          href="/login"
          className="inline-flex w-full items-center justify-center rounded-lg bg-water-600 px-4 py-3 text-sm font-bold text-white shadow-water transition hover:bg-water-500"
        >
          Sign in
        </Link>
      </>
    )
  }

  return (
    <>
      <div className="mb-6">
        <p className="mb-2 inline-flex water-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
          New password
        </p>
        <h2 className="text-2xl font-black leading-tight text-navy-950 sm:text-3xl">Choose a new password</h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          Use the same customer number or driver number you entered for recovery.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Customer or driver number"
          type="text"
          autoComplete="username"
          value={form.identifier}
          onChange={(e) => set('identifier', e.target.value)}
          placeholder="WD-C-000001 or WD-D-000001"
          required
        />
        <Input
          label="Reset token"
          type="text"
          autoComplete="one-time-code"
          value={form.token}
          onChange={(e) => set('token', e.target.value)}
          required
        />
        <Input
          label="New password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => set('password', e.target.value)}
          required
        />
        <Input
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          value={form.password_confirmation}
          onChange={(e) => set('password_confirmation', e.target.value)}
          required
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Reset Password
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-500">
        Need a new link?{' '}
        <Link href="/forgot-password" className="font-semibold text-water-700 hover:underline">
          Start recovery
        </Link>
      </p>
    </>
  )
}

export default function ResetPasswordPage(): React.JSX.Element {
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Loading reset form...</p>}>
      <ResetPasswordForm />
    </Suspense>
  )
}
