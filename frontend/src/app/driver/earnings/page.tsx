'use client'

import React, { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { PlatformPaymentAccountCard } from '@/components/payments/PlatformPaymentAccountCard'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { DriverEarnings } from '@/lib/types'

function fmt(amount: number) {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function DriverEarningsPage(): React.JSX.Element {
  const router = useRouter()
  const [data, setData]       = useState<DriverEarnings | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [breakdownPage, setBreakdownPage] = useState(1)

  useEffect(() => {
    driverApi.getEarnings()
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [])

  const breakdownPageSize = 6
  const breakdown = data?.breakdown ?? []
  const breakdownLastPage = Math.max(1, Math.ceil(breakdown.length / breakdownPageSize))
  const currentBreakdownPage = Math.min(breakdownPage, breakdownLastPage)
  const pagedBreakdown = breakdown.slice(
    (currentBreakdownPage - 1) * breakdownPageSize,
    currentBreakdownPage * breakdownPageSize,
  )

  return (
    <DashboardLayout title="Earnings">
      <div className="max-w-2xl mx-auto space-y-6">

        {loading && <PageLoader />}
        {error   && <p className="text-red-500 text-sm">{error}</p>}

        {data && (
          <>
            {/* ── Platform fee — ALWAYS visible ── */}
            {(() => {
              // Fallback for older API responses (before payment sync).
              const paid        = data.platform_fee_paid        ?? 0
              const pending     = data.platform_fee_pending     ?? 0
              const outstanding = data.platform_fee_outstanding ?? data.platform_fee_owed
              const allSettled  = data.all_settled ?? (data.platform_fee_owed > 0 && outstanding <= 0)

              // The hero card shifts colour based on status:
              //   all settled → green   | partly paid → amber   | nothing paid yet → red
              const heroColor = allSettled
                ? { bg: 'bg-green-50', text: 'text-green-600', bold: 'text-green-700' }
                : paid > 0
                  ? { bg: 'bg-amber-50', text: 'text-amber-600', bold: 'text-amber-700' }
                  : { bg: 'bg-red-50',   text: 'text-red-500',   bold: 'text-red-700'   }

              return (
                <Card>
                  <div className="flex items-start gap-4">
                    <div className={`p-3 rounded-xl ${heroColor.bg} shrink-0`}>
                      <svg className={`h-6 w-6 ${heroColor.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                      </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${heroColor.text}`}>
                        {allSettled ? 'Platform Commission — Paid & Approved' : 'Platform Commission Outstanding'}
                      </p>
                      <p className="text-3xl font-bold text-gray-900">{fmt(outstanding)}</p>
                      <p className="text-sm text-gray-500 mt-1">
                        {data.total_deliveries} deliver{data.total_deliveries === 1 ? 'y' : 'ies'} ×{' '}
                        {data.commission_percent}% commission
                      </p>

                      {/* Payment-sync summary — mirrors the Payments page so the
                          driver always sees that confirmed submissions have
                          actually reduced what they owe. */}
                      <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-gray-50 border border-gray-100 px-2 py-1.5">
                          <p className="text-gray-400">Gross owed</p>
                          <p className="font-semibold text-gray-700">{fmt(data.platform_fee_owed)}</p>
                        </div>
                        <div className="rounded-lg bg-green-50 border border-green-100 px-2 py-1.5">
                          <p className="text-green-600">Paid &amp; approved</p>
                          <p className="font-semibold text-green-700">{fmt(paid)}</p>
                        </div>
                        <div className="rounded-lg bg-yellow-50 border border-yellow-100 px-2 py-1.5">
                          <p className="text-yellow-700">Pending review</p>
                          <p className="font-semibold text-yellow-800">{fmt(pending)}</p>
                        </div>
                      </div>

                      {allSettled ? (
                        <p className="text-xs text-green-600 mt-2 font-medium">
                          You&apos;re all caught up — every rand owed has been paid and approved by the admin.
                        </p>
                      ) : (
                        <p className="text-xs text-gray-400 mt-2">
                          {pending > 0
                            ? `You have ${fmt(pending)} awaiting admin review — it will be deducted once approved.`
                            : 'This amount is owed to the platform from your delivery earnings.'}
                        </p>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })()}

            {data.payment_warning_message && (
              <Card className={data.payment_warning_level === 'blocked' ? 'border-red-100 bg-red-50/80' : 'border-yellow-100 bg-yellow-50/80'}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className={['text-sm font-bold', data.payment_warning_level === 'blocked' ? 'text-red-800' : 'text-yellow-900'].join(' ')}>
                      {data.payment_warning_level === 'blocked' ? 'Payment limit reached' : 'Getting close to payment limit'}
                    </p>
                    <p className={['mt-1 text-sm', data.payment_warning_level === 'blocked' ? 'text-red-700' : 'text-yellow-800'].join(' ')}>
                      {data.payment_warning_message}
                    </p>
                  </div>
                  <div className="text-right text-xs font-semibold text-gray-500">
                    <p>{data.threshold_percent}% used</p>
                    <p>{fmt(data.platform_fee_outstanding ?? data.platform_fee_owed)} / {fmt(data.payment_threshold ?? 0)}</p>
                  </div>
                </div>
              </Card>
            )}

            <PlatformPaymentAccountCard
              amount={fmt(data.platform_fee_outstanding ?? data.platform_fee_owed)}
              reference="Your driver name or phone number"
            />

            <div className="flex justify-end">
              <Button onClick={() => router.push('/driver/payments')}>
                Go to My Payments
              </Button>
            </div>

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
                value={fmt(data.total_earnings)}
                color="green"
                icon={
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                }
              />
              <StatCard
                label="Net (after commission)"
                value={fmt(data.net_earnings)}
                color={data.net_earnings >= 0 ? 'green' : 'red'}
                icon={
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                }
              />
            </div>

            {/* ── Earnings breakdown ── */}
            <Card padding={false}>
              <div className="px-5 pt-5 pb-3 border-b border-gray-100">
                <h3 className="font-semibold text-gray-800">Earnings Breakdown by Volume</h3>
                <p className="text-sm text-gray-400 mt-0.5">Based on delivered orders</p>
              </div>

              {data.breakdown.length === 0 ? (
                <div className="px-5 py-8 text-center text-gray-400 text-sm">
                  No delivered orders yet.
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {pagedBreakdown.map((row) => (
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
                  {breakdownLastPage > 1 && (
                    <div className="px-5 pb-3">
                      <Pagination
                        currentPage={currentBreakdownPage}
                        lastPage={breakdownLastPage}
                        total={breakdown.length}
                        onPrev={() => setBreakdownPage((page) => Math.max(1, page - 1))}
                        onNext={() => setBreakdownPage((page) => Math.min(breakdownLastPage, page + 1))}
                      />
                    </div>
                  )}

                  {/* Total row */}
                  <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                    <span className="text-sm font-semibold text-gray-700">Total Gross</span>
                    <span className="text-sm font-bold text-gray-900">
                      {fmt(data.total_earnings)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                    <span className="text-sm text-red-500">Platform commission ({data.commission_percent}%)</span>
                    <span className="text-sm font-semibold text-red-500">
                      − {fmt(data.platform_fee_owed)}
                    </span>
                  </div>
                  {/* Commission ↔ Payments sync lines — these come from the
                      DriverPayment table so the driver can see that admin-
                      approved payments have actually reduced their owed total. */}
                  {(data.platform_fee_paid ?? 0) > 0 && (
                    <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                      <span className="text-sm text-green-700">Paid &amp; approved by admin</span>
                      <span className="text-sm font-semibold text-green-700">
                        + {fmt(data.platform_fee_paid ?? 0)}
                      </span>
                    </div>
                  )}
                  {(data.platform_fee_pending ?? 0) > 0 && (
                    <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                      <span className="text-sm text-yellow-700">Pending admin review</span>
                      <span className="text-sm font-semibold text-yellow-700">
                        {fmt(data.platform_fee_pending ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between px-5 py-3 bg-gray-50">
                    <span className="text-sm text-gray-700">Still outstanding to platform</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {fmt(data.platform_fee_outstanding ?? data.platform_fee_owed)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between px-5 py-3.5 bg-green-50 rounded-b-xl">
                    <span className="text-sm font-bold text-green-800">Net Earnings</span>
                    <span className="text-base font-bold text-green-700">
                      {fmt(data.net_earnings)}
                    </span>
                  </div>
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  )
}
