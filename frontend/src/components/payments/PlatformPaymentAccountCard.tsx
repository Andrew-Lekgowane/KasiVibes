'use client'

import React, { useEffect, useState } from 'react'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import { getStoredUser } from '@/lib/auth'

const ACCOUNT_DETAILS = {
  holder: process.env.NEXT_PUBLIC_PLATFORM_ACCOUNT_HOLDER || 'WaterDrops Platform',
  bank: process.env.NEXT_PUBLIC_PLATFORM_BANK_NAME || 'Capitec Bank',
  accountNumber: process.env.NEXT_PUBLIC_PLATFORM_ACCOUNT_NUMBER || '2557502584',
  branchCode: process.env.NEXT_PUBLIC_PLATFORM_BRANCH_CODE || '470010',
  accountType: process.env.NEXT_PUBLIC_PLATFORM_ACCOUNT_TYPE || 'Business current account',
}

interface PlatformPaymentAccountCardProps {
  amount?: string
  reference?: string
  compact?: boolean
}

function AccountRow({ label, value, canCopy = true }: { label: string; value: string; canCopy?: boolean }) {
  const [copied, setCopied] = useState(false)
  const isPlaceholder = value.toLowerCase().startsWith('add ')

  async function copyValue(): Promise<void> {
    if (!canCopy || isPlaceholder || !navigator.clipboard) return

    await navigator.clipboard.writeText(value)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1200)
  }

  return (
    <div className="rounded-lg border border-water-100 bg-white px-3 py-2">
      <p className="text-xs font-medium text-water-500">{label}</p>
      <div className="mt-0.5 flex items-center justify-between gap-2">
        <p className={['text-sm font-semibold break-words', isPlaceholder ? 'text-gray-400' : 'text-gray-900'].join(' ')}>
          {value}
        </p>
        {canCopy && !isPlaceholder && (
          <button
            type="button"
            onClick={() => void copyValue()}
            className="shrink-0 rounded-md border border-water-100 px-2 py-1 text-xs font-medium text-water-700 hover:bg-water-50"
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
    </div>
  )
}

export function PlatformPaymentAccountCard({ amount, reference, compact = false }: PlatformPaymentAccountCardProps): React.JSX.Element {
  const { user, refreshUser, loading } = useAuth()
  const [storedUser, setStoredUser] = useState(() => getStoredUser())

  useEffect(() => {
    if (!loading && !user && typeof window !== 'undefined') {
      const freshStoredUser = getStoredUser()
      setStoredUser(freshStoredUser)
      if (freshStoredUser) {
        void refreshUser()
      }
    }
  }, [loading, user, refreshUser])

  const authUser = user ?? storedUser
  const resolvedReference = authUser?.driver_profile?.driver_number
    ? authUser.driver_profile.driver_number
    : (reference ?? 'Add driver number')

  return (
    <Card className="border-water-100 bg-water-50/60">
      <div className="flex items-start gap-4">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-water-600 text-white shadow-sm">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
          </svg>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-water-600">Platform Payment Account</p>
              <h3 className="mt-1 text-lg font-bold text-gray-900">Pay commission into this account</h3>
            </div>
            {amount && (
              <div className="rounded-lg bg-white px-3 py-2 text-right shadow-sm">
                <p className="text-xs text-gray-400">Outstanding</p>
                <p className="text-sm font-bold text-gray-900">{amount}</p>
              </div>
            )}
          </div>

          <div className={['mt-4 grid gap-2', compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'].join(' ')}>
            <AccountRow label="Account holder" value={ACCOUNT_DETAILS.holder} />
            <AccountRow label="Bank" value={ACCOUNT_DETAILS.bank} />
            <AccountRow label="Account number" value={ACCOUNT_DETAILS.accountNumber} />
            <AccountRow label="Branch code" value={ACCOUNT_DETAILS.branchCode} />
            <AccountRow label="Account type" value={ACCOUNT_DETAILS.accountType} canCopy={false} />
            <AccountRow label="Payment reference" value={resolvedReference} />
          </div>

          <p className="mt-3 text-xs text-water-700">
            After making payment, submit the amount and proof from My Payments so the admin can approve it.
          </p>
        </div>
      </div>
    </Card>
  )
}
