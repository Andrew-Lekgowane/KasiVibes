'use client'

import React from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'

interface DriverPaymentWarningCardProps {
  level: 'none' | 'near_limit' | 'blocked'
  message: string | null
  thresholdPercent?: number
  balanceOutstanding?: number
  paymentThreshold?: number
  onSubmitPayment?: () => void
  actionLabel?: string
}

function fmt(n: number) {
  return `R ${(n ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function DriverPaymentWarningCard({
  level,
  message,
  thresholdPercent,
  balanceOutstanding,
  paymentThreshold,
  onSubmitPayment,
  actionLabel = 'Submit EFT Proof',
}: DriverPaymentWarningCardProps): React.JSX.Element | null {
  if (!message || level === 'none') return null

  const blocked = level === 'blocked'

  return (
    <Card className={blocked ? 'border-red-100 bg-red-50/80' : 'border-yellow-100 bg-yellow-50/80'}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className={['text-sm font-bold', blocked ? 'text-red-800' : 'text-yellow-900'].join(' ')}>
            {blocked ? 'Payment limit reached' : 'Getting close to payment limit'}
          </p>
          <p className={['mt-1 text-sm', blocked ? 'text-red-700' : 'text-yellow-800'].join(' ')}>
            {message}
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          {thresholdPercent !== undefined && balanceOutstanding !== undefined && paymentThreshold !== undefined && (
            <div className="text-left text-xs font-semibold text-gray-500 sm:text-right">
              <p>{thresholdPercent}% used</p>
              <p>{fmt(balanceOutstanding)} / {fmt(paymentThreshold)}</p>
            </div>
          )}

          {onSubmitPayment && (
            <Button
              size="sm"
              className="w-full sm:w-auto"
              onClick={onSubmitPayment}
            >
              {actionLabel}
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}
