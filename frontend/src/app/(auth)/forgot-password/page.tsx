'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { authApi, getErrorMessage } from '@/lib/api'
import type { ForgotPasswordResponse } from '@/lib/types'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

export default function ForgotPasswordPage(): React.JSX.Element {
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<ForgotPasswordResponse | null>(null)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const data = await authApi.forgotPassword({ identifier })
      setResult(data)
      toast.success('Password recovery started.')
    } catch (err) {
      const msg = getErrorMessage(err)
      setError(msg)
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
          Phone-only accounts need a recovery message channel configured by the system owner. In local development, the reset link appears here.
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
          Enter the cell number for a customer or driver account, or the email address for an admin account.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Cell number or admin email"
          type="text"
          autoComplete="username"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="071 234 5678 or admin@email.com"
          required
        />
        <Button type="submit" loading={loading} className="w-full" size="lg">
          Send Reset Link
        </Button>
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
