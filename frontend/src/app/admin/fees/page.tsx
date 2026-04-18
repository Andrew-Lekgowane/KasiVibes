'use client'

import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { AdminDriverFees } from '@/lib/types'

function fmt(amount: number) {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// ─── Commission percent edit modal ───────────────────────────────────────────

interface CommissionModalProps {
  open: boolean
  onClose: () => void
  currentPercent: number
  onSave: (percent: number) => Promise<void>
}

function CommissionModal({ open, onClose, currentPercent, onSave }: CommissionModalProps) {
  const [input,  setInput]  = useState(String(currentPercent))
  const [saving, setSaving] = useState(false)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => { if (open) { setInput(String(currentPercent)); setTimeout(() => ref.current?.select(), 50) } }, [open, currentPercent])

  async function commit() {
    const num = parseFloat(input)
    if (isNaN(num) || num < 0 || num > 100) { toast.error('Enter a valid percentage (0–100)'); return }
    setSaving(true)
    try { await onSave(num); onClose() } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit Commission Percent" maxWidth="sm">
      <div className="space-y-4">
        <p className="text-sm text-gray-500 -mt-1">
          This percentage is taken from each delivery price as the platform commission.
        </p>

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1.5 uppercase tracking-wider">
            Commission (%)
          </label>
          <div className="relative">
            <input
              ref={ref}
              type="number"
              min="0"
              max="100"
              step="0.1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void commit(); if (e.key === 'Escape') onClose() }}
              className="w-full pr-8 pl-4 py-2.5 text-sm border border-gray-200 rounded-lg
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium select-none">%</span>
          </div>
          <p className="text-xs text-gray-400 mt-1.5">Current: {currentPercent}%</p>
        </div>

        <div className="flex gap-2 pt-1">
          <Button className="flex-1" loading={saving} onClick={() => void commit()}>Save</Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminFeesPage(): React.JSX.Element {
  const [data, setData]           = useState<AdminDriverFees | null>(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)

  // Commission edit modal
  const [editCommission, setEditCommission] = useState(false)

  function load() {
    setLoading(true)
    adminApi.driverFees()
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  async function saveCommission(percent: number) {
    try {
      await adminApi.updateSettings({ commission_percent: percent })
      toast.success(`Commission updated to ${percent}%`)
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
      throw e
    }
  }

  return (
    <DashboardLayout title="Platform Fees">
      <div className="space-y-6">
        {loading && <PageLoader />}
        {error   && <p className="text-red-500 text-sm">{error}</p>}

        {data && (
          <>
            {/* ── Commission config card ── */}
            <Card>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                    Platform Commission
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold text-gray-900">{data.commission_percent}%</span>
                    <span className="text-sm text-gray-400">of each delivery</span>
                    <button
                      onClick={() => setEditCommission(true)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit commission percent"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">
                    Applied to all drivers on every delivery.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">Total Outstanding</p>
                  <p className="text-2xl font-bold text-red-600">{fmt(data.total_outstanding)}</p>
                  <p className="text-xs text-gray-400">{data.drivers.length} driver{data.drivers.length !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </Card>

            {/* ── Stats ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <StatCard
                label="Total Outstanding"
                value={fmt(data.total_outstanding)}
                color="red"
                icon={<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>}
              />
              <StatCard
                label="Approved Drivers"
                value={data.drivers.length}
                color="blue"
                icon={<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
              />
            </div>

            {/* ── Driver table ── */}
            <Card padding={false}>
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-gray-800">Driver Fee Breakdown</h3>
                <p className="text-sm text-gray-400 mt-0.5">
                  Commission owed per driver, sorted by highest amount owed.
                </p>
              </div>

              {data.drivers.length === 0 ? (
                <div className="px-5 py-10 text-center text-gray-400 text-sm">No approved drivers yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead>
                      <tr className="border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wider">
                        <th className="px-5 py-3 text-left font-medium">Driver</th>
                        <th className="px-5 py-3 text-left font-medium">Vehicle</th>
                        <th className="px-5 py-3 text-right font-medium">Deliveries</th>
                        <th className="px-5 py-3 text-right font-medium">Gross Revenue</th>
                        <th className="px-5 py-3 text-right font-medium">Commission Owed</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {data.drivers.map((d) => (
                        <tr key={d.driver_id} className="hover:bg-gray-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <p className="font-medium text-gray-800">{d.name}</p>
                            <p className="text-xs text-gray-400">{d.email}</p>
                          </td>
                          <td className="px-5 py-3.5"><Badge color="gray">{d.vehicle_plate}</Badge></td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-gray-700">{d.total_deliveries}</td>
                          <td className="px-5 py-3.5 text-right tabular-nums text-gray-700">{fmt(d.total_gross)}</td>
                          <td className="px-5 py-3.5 text-right">
                            <span className={['font-bold tabular-nums', d.total_fee_owed > 0 ? 'text-red-600' : 'text-gray-400'].join(' ')}>
                              {fmt(d.total_fee_owed)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-gray-200 bg-gray-50">
                        <td colSpan={4} className="px-5 py-3 font-semibold text-gray-700 text-right">Total Outstanding</td>
                        <td className="px-5 py-3 text-right font-bold text-red-600 text-base tabular-nums">{fmt(data.total_outstanding)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Commission edit modal */}
      <CommissionModal
        open={editCommission}
        onClose={() => setEditCommission(false)}
        currentPercent={data?.commission_percent ?? 10}
        onSave={saveCommission}
      />
    </DashboardLayout>
  )
}
