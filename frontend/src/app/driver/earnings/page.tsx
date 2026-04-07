'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard, EmptyState } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { DriverEarnings } from '@/lib/types'

function fmt(amount: number) {
  return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function DriverEarningsPage(): React.JSX.Element {
  const [data, setData]       = useState<DriverEarnings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  useEffect(() => {
    driverApi.getEarnings()
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [])

  return (
    <DashboardLayout title="Earnings">
      <div className="max-w-2xl mx-auto space-y-6">

        {loading && <PageLoader />}
        {error   && <p className="text-red-500 text-sm">{error}</p>}

        {data && (
          <>
            {/* ── Platform fee — ALWAYS visible ── */}
            <Card>
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-xl bg-red-50 shrink-0">
                  <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wider text-red-500 mb-1">
                    Platform Fee Owed
                  </p>
                  <p className="text-3xl font-bold text-gray-900">{fmt(data.platform_fee_owed)}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {data.total_deliveries} deliver{data.total_deliveries === 1 ? 'y' : 'ies'} ×{' '}
                    {fmt(data.platform_fee_per_delivery)} per delivery
                  </p>
                  <p className="text-xs text-gray-400 mt-2">
                    This amount is owed to WaterDrop for use of the platform.
                  </p>
                </div>
              </div>
            </Card>

            {/* ── Stats row ── */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <StatCard
                label="Total Deliveries"
                value={data.total_deliveries}
                color="blue"
                icon={
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M5 13l4 4L19 7" />
                  </svg>
                }
              />
              <StatCard
                label="Gross Earnings"
                value={data.has_pricing ? fmt(data.total_earnings ?? 0) : '—'}
                color="green"
                icon={
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
              />
              <StatCard
                label="Net (after platform fee)"
                value={data.has_pricing ? fmt(data.net_earnings ?? 0) : '—'}
                color={data.has_pricing && (data.net_earnings ?? 0) >= 0 ? 'green' : 'red'}
                icon={
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                }
              />
            </div>

            {/* ── Earnings breakdown — only if pricing is set ── */}
            {data.has_pricing ? (
              <Card padding={false}>
                <div className="px-5 pt-5 pb-3 border-b border-gray-100">
                  <h3 className="font-semibold text-gray-800">Earnings Breakdown by Volume</h3>
                  <p className="text-sm text-gray-400 mt-0.5">Based on your configured prices</p>
                </div>

                {data.breakdown.length === 0 ? (
                  <div className="px-5 py-8 text-center text-gray-400 text-sm">
                    No delivered orders yet.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {data.breakdown.map((row) => (
                      <div key={row.quantity} className="flex items-center justify-between px-5 py-3">
                        <div>
                          <p className="text-sm font-medium text-gray-800">
                            {row.quantity.toLocaleString()} L
                          </p>
                          <p className="text-xs text-gray-400">
                            {row.count} order{row.count !== 1 ? 's' : ''} × {fmt(row.unit_price)}
                          </p>
                        </div>
                        <span className="text-sm font-semibold text-green-700">
                          {fmt(row.subtotal)}
                        </span>
                      </div>
                    ))}

                    {/* Total row */}
                    <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                      <span className="text-sm font-semibold text-gray-700">Total Gross</span>
                      <span className="text-sm font-bold text-gray-900">
                        {fmt(data.total_earnings ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                      <span className="text-sm text-red-500">Platform fee ({data.total_deliveries} × {fmt(data.platform_fee_per_delivery)})</span>
                      <span className="text-sm font-semibold text-red-500">
                        − {fmt(data.platform_fee_owed)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-5 py-3.5 bg-green-50 rounded-b-xl">
                      <span className="text-sm font-bold text-green-800">Net Earnings</span>
                      <span className="text-base font-bold text-green-700">
                        {fmt(data.net_earnings ?? 0)}
                      </span>
                    </div>
                  </div>
                )}
              </Card>
            ) : (
              /* No pricing set — nudge to configure */
              <EmptyState
                emoji="💰"
                title="Set your delivery prices to track earnings"
                description="Your platform fee is always tracked. Add pricing to also see your gross and net earnings per volume tier."
                action={
                  <Link href="/driver/pricing">
                    <Button>Configure Prices</Button>
                  </Link>
                }
              />
            )}

            {/* Configure / edit pricing shortcut */}
            {data.has_pricing && (
              <div className="flex justify-end">
                <Link href="/driver/pricing">
                  <Button variant="secondary" size="sm">Edit Prices</Button>
                </Link>
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
