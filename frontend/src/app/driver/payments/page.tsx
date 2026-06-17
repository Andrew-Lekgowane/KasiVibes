'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, EmptyState, StatCard } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { Pagination } from '@/components/ui/Pagination'
import { PlatformPaymentAccountCard } from '@/components/payments/PlatformPaymentAccountCard'
import { DriverPaymentWarningCard } from '@/components/payments/DriverPaymentWarningCard'
import { SubmitPaymentModal } from '@/components/payments/SubmitPaymentModal'
import { driverApi, getErrorMessage } from '@/lib/api'
import type { DriverPayment, DriverPaymentStats, PaginatedResponse, PayfastStatus, PaymentStatus } from '@/lib/types'
import { format, formatDistanceToNow } from 'date-fns'
import toast from 'react-hot-toast'

function fmt(n: number) {
  return `R ${(n ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const STATUS_BADGE: Record<PaymentStatus, { color: 'yellow' | 'green' | 'red'; label: string }> = {
  pending:   { color: 'yellow', label: 'Pending'   },
  confirmed: { color: 'green',  label: 'Confirmed' },
  rejected:  { color: 'red',    label: 'Rejected'  },
}

// ─── Stars ────────────────────────────────────────────────────────────────────

function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg
          key={i}
          className={['h-4 w-4', i <= count ? 'text-yellow-400' : 'text-gray-200'].join(' ')}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </span>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function DriverPaymentsPage(): React.JSX.Element {
  const [stats, setStats]               = useState<DriverPaymentStats | null>(null)
  const [payments, setPayments]         = useState<PaginatedResponse<DriverPayment> | null>(null)
  const [payfast, setPayfast]           = useState<PayfastStatus | null>(null)
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState<string | null>(null)
  const [page, setPage]                 = useState(1)
  const [showSubmit, setShowSubmit]     = useState(false)
  const [payingOnline, setPayingOnline] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [s, p, pf] = await Promise.all([
        driverApi.paymentStats(),
        driverApi.myPayments(page),
        driverApi.payfastStatus(),
      ])
      setStats(s)
      setPayments(p)
      setPayfast(pf)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get('payfast')
    if (result === 'return') toast.success('PayFast payment received. Your balance will update once confirmation is complete.')
    if (result === 'cancel') toast.error('PayFast payment was cancelled.')
  }, [])

  const items = payments?.data ?? []
  const remainingToPay = Math.max(0, (stats?.balance_outstanding ?? 0) - (stats?.total_pending_amount ?? 0))
  const payfastDisabledReason =
    remainingToPay <= 0
      ? 'You have no payable balance right now.'
      : !payfast?.enabled
        ? payfast?.message
        : undefined

  async function payOnline() {
    if (!stats || !payfast) return
    if (!payfast.enabled) {
      toast.error(payfast.message)
      return
    }
    if (!payfast.configured) {
      toast.error('Online payments are not fully configured yet. Please use EFT or try again later.')
      return
    }
    if (remainingToPay <= 0) {
      toast.error('You have no payable balance right now.')
      return
    }

    setPayingOnline(true)
    try {
      const init = await driverApi.initiatePayfastPayment(remainingToPay)
      const form = document.createElement('form')
      form.method = 'POST'
      form.action = init.action_url
      form.style.display = 'none'

      Object.entries(init.fields).forEach(([name, value]) => {
        const input = document.createElement('input')
        input.type = 'hidden'
        input.name = name
        input.value = value
        form.appendChild(input)
      })

      document.body.appendChild(form)
      form.submit()
    } catch (e) {
      toast.error(getErrorMessage(e))
      setPayingOnline(false)
    }
  }

  return (
    <DashboardLayout title="My Payments">
      <div className="max-w-2xl mx-auto space-y-6">

        {loading && <PageLoader />}
        {error && <p className="text-red-500 text-sm">{error}</p>}

        {stats && (
          <>
            {/* ── Balance card ── */}
            <Card>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-red-500 mb-1">
                    Balance Outstanding
                  </p>
                  <p className="text-3xl font-bold text-gray-900">{fmt(stats.balance_outstanding)}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {stats.total_deliveries} deliver{stats.total_deliveries === 1 ? 'y' : 'ies'} · {fmt(stats.total_owed)} total owed · {fmt(stats.total_confirmed_paid)} paid
                  </p>
                  {stats.last_confirmed_at && (
                    <p className="text-xs text-gray-400 mt-1">
                      Last confirmed payment: {format(new Date(stats.last_confirmed_at), 'dd MMM yyyy')}
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button
                    variant="secondary"
                    onClick={() => void payOnline()}
                    loading={payingOnline}
                    disabled={remainingToPay <= 0 || !payfast?.enabled}
                    title={payfastDisabledReason}
                  >
                    Pay Online
                  </Button>
                  <Button
                    onClick={() => setShowSubmit(true)}
                    disabled={stats.balance_outstanding <= 0}
                    title={stats.balance_outstanding <= 0 ? 'You have no outstanding balance' : undefined}
                    className="shadow-water"
                  >
                    Submit EFT Proof
                  </Button>
                </div>
              </div>
            </Card>

            <DriverPaymentWarningCard
              level={stats.payment_warning_level}
              message={stats.payment_warning_message}
              thresholdPercent={stats.threshold_percent}
              balanceOutstanding={stats.balance_outstanding}
              paymentThreshold={stats.payment_threshold}
              onSubmitPayment={() => setShowSubmit(true)}
            />

            {payfast && (!payfast.enabled || (payfast.enabled && !payfast.configured)) && (
              <Card className={payfast.enabled ? 'border-water-100 bg-water-50/70' : 'border-yellow-100 bg-yellow-50/70'}>
                <p className={['text-sm font-bold', payfast.enabled ? 'text-water-900' : 'text-yellow-900'].join(' ')}>
                  {payfast.enabled ? 'PayFast online payments enabled' : 'PayFast online payments unavailable'}
                </p>
                <p className={['mt-1 text-sm', payfast.enabled ? 'text-water-800' : 'text-yellow-800'].join(' ')}>
                  {payfast.enabled && !payfast.configured
                    ? 'The admin has enabled PayFast, but the payment credentials still need to be configured on the server.'
                    : payfast.message}
                </p>
              </Card>
            )}

            <PlatformPaymentAccountCard
              amount={fmt(stats.balance_outstanding)}
              reference="Your driver name or phone number"
            />

            {/* ── Cooperation score ── */}
            <Card>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                    Cooperation Score
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold text-gray-900">{stats.cooperation_score}</span>
                    <div>
                      <Stars count={stats.rating_stars} />
                      <p className="text-sm text-gray-500">{stats.rating_label}</p>
                    </div>
                  </div>
                </div>
                <div className="text-right text-sm text-gray-500 space-y-0.5">
                  <p>{stats.total_deliveries} total deliveries</p>
                  <p>{stats.confirmed_count} confirmed payment{stats.confirmed_count !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </Card>

            {/* ── Quick stats ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard label="Total Paid" value={fmt(stats.total_confirmed_paid)} color="green" />
              <StatCard label="Pending" value={fmt(stats.total_pending_amount)} color="yellow" />
              <StatCard label="All-time Owed" value={fmt(stats.total_owed)} color="red" />
              <StatCard label="Submissions" value={stats.total_submitted} color="blue" />
            </div>

            {/* ── Latest payment status ── */}
            {stats.latest_payment && (
              <Card>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">Latest Submission</h3>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Badge color={STATUS_BADGE[stats.latest_payment.status].color}>
                      {STATUS_BADGE[stats.latest_payment.status].label}
                    </Badge>
                    <span className="text-lg font-bold text-gray-900">{fmt(stats.latest_payment.amount)}</span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {formatDistanceToNow(new Date(stats.latest_payment.created_at), { addSuffix: true })}
                  </span>
                </div>
                {stats.latest_payment.admin_note && (
                  <div className="mt-2 rounded-lg bg-water-50 border border-water-100 p-2">
                    <p className="text-xs font-semibold text-water-600 mb-0.5">Admin note</p>
                    <p className="text-xs text-gray-600">{stats.latest_payment.admin_note}</p>
                  </div>
                )}
              </Card>
            )}

            {/* ── Payment history ── */}
            <Card padding={false}>
              <div className="px-5 pt-5 pb-3 border-b border-gray-100">
                <h3 className="font-semibold text-gray-800">Payment History</h3>
                <p className="text-sm text-gray-400 mt-0.5">All submissions you&apos;ve made</p>
              </div>

              {items.length === 0 ? (
                <EmptyState
                  emoji="💳"
                  title="No payments yet"
                  description="Once you submit a payment, it will appear here."
                />
              ) : (
                <div className="divide-y divide-gray-50">
                  {items.map((p) => {
                    const sb = STATUS_BADGE[p.status]
                    return (
                      <div key={p.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <span className="text-sm font-bold text-gray-900">{fmt(p.amount)}</span>
                            <Badge color={sb.color}>{sb.label}</Badge>
                            {p.payment_method === 'payfast' && <Badge color="blue">PayFast</Badge>}
                          </div>
                          {p.driver_note && (
                            <p className="text-xs text-gray-500 italic truncate">&ldquo;{p.driver_note}&rdquo;</p>
                          )}
                          {p.admin_note && (
                            <p className="text-xs text-water-500 mt-0.5">Admin: {p.admin_note}</p>
                          )}
                        </div>
                        <span className="text-xs text-gray-400 shrink-0">
                          {format(new Date(p.created_at), 'dd MMM yyyy')}
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}

              {payments && payments.last_page > 1 && (
                <div className="px-5 py-3 border-t border-gray-100">
                  <Pagination
                    currentPage={payments.current_page}
                    lastPage={payments.last_page}
                    total={payments.total}
                    onPrev={() => setPage((p) => p - 1)}
                    onNext={() => setPage((p) => p + 1)}
                  />
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      <SubmitPaymentModal
        open={showSubmit}
        onClose={() => setShowSubmit(false)}
        onDone={() => { setShowSubmit(false); void load() }}
        balanceOwed={stats?.balance_outstanding ?? 0}
        pendingAmount={stats?.total_pending_amount ?? 0}
      />
    </DashboardLayout>
  )
}
