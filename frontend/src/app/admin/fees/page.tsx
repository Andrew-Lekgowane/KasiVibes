'use client'

import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { ActionsMenu } from '@/components/ui/ActionsMenu'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { AdminDriverFees, DriverFeeRow } from '@/lib/types'

function fmt(amount: number) {
  return `R ${amount.toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

// ─── Inline fee input (used in modals) ───────────────────────────────────────

interface FeeInputModalProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  currentFee: number
  allowClear?: boolean
  clearLabel?: string
  onSave: (fee: number | null) => Promise<void>
}

function FeeInputModal({ open, onClose, title, subtitle, currentFee, allowClear, clearLabel = 'Reset to global fee', onSave }: FeeInputModalProps) {
  const [input,  setInput]  = useState(String(currentFee))
  const [saving, setSaving] = useState(false)
  const ref = useRef<HTMLInputElement>(null)

  useEffect(() => { if (open) { setInput(String(currentFee)); setTimeout(() => ref.current?.select(), 50) } }, [open, currentFee])

  async function commit() {
    const num = parseFloat(input)
    if (isNaN(num) || num < 0) { toast.error('Enter a valid amount (≥ 0)'); return }
    setSaving(true)
    try { await onSave(num); onClose() } finally { setSaving(false) }
  }

  async function clear() {
    setSaving(true)
    try { await onSave(null); onClose() } finally { setSaving(false) }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
      <div className="space-y-4">
        {subtitle && <p className="text-sm text-gray-500 -mt-1">{subtitle}</p>}

        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1.5 uppercase tracking-wider">
            New Fee (ZAR)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium select-none">R</span>
            <input
              ref={ref}
              type="number"
              min="0"
              step="0.01"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void commit(); if (e.key === 'Escape') onClose() }}
              className="w-full pl-7 pr-4 py-2.5 text-sm border border-gray-200 rounded-lg
                         focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <p className="text-xs text-gray-400 mt-1.5">Current: {fmt(currentFee)}</p>
        </div>

        <div className="flex gap-2 pt-1">
          <Button className="flex-1" loading={saving} onClick={() => void commit()}>Save Fee</Button>
          <Button className="flex-1" variant="secondary" disabled={saving} onClick={onClose}>Cancel</Button>
        </div>

        {allowClear && (
          <Button variant="ghost" size="sm" className="w-full text-gray-400" disabled={saving} onClick={() => void clear()}>
            {clearLabel}
          </Button>
        )}
      </div>
    </Modal>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function AdminFeesPage(): React.JSX.Element {
  const [data, setData]           = useState<AdminDriverFees | null>(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)

  // Global fee edit modal
  const [editGlobal, setEditGlobal] = useState(false)

  // Per-driver fee edit modal
  const [editingDriver, setEditingDriver] = useState<DriverFeeRow | null>(null)

  function load() {
    setLoading(true)
    adminApi.driverFees()
      .then(setData)
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  async function saveGlobalFee(fee: number | null) {
    if (fee === null) return
    try {
      await adminApi.updateSettings(fee)
      toast.success(`Global fee updated to ${fmt(fee)}`)
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
      throw e
    }
  }

  async function saveDriverFee(driver: DriverFeeRow, fee: number | null) {
    try {
      await adminApi.setDriverFee(driver.driver_id, fee)
      toast.success(fee === null ? `${driver.name} reset to global fee` : `${driver.name}'s fee set to ${fmt(fee)}`)
      setEditingDriver(null)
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
            {/* ── Global fee config card ── */}
            <Card>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                    Global Platform Fee
                  </p>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold text-gray-900">{fmt(data.global_fee)}</span>
                    <span className="text-sm text-gray-400">per delivery</span>
                    <button
                      onClick={() => setEditGlobal(true)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                      title="Edit global fee"
                    >
                      <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-2">
                    Applied to all drivers unless overridden individually.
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <StatCard
                label="Custom Fee Drivers"
                value={data.drivers.filter((d) => d.has_custom_fee).length}
                color="orange"
                icon={<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>}
              />
            </div>

            {/* ── Driver table ── */}
            <Card padding={false}>
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-gray-800">Driver Fee Breakdown</h3>
                <p className="text-sm text-gray-400 mt-0.5">
                  Tap ⋮ to set a reduced or custom fee per driver. Sorted by highest amount owed.
                </p>
              </div>

              {data.drivers.length === 0 ? (
                <div className="px-5 py-10 text-center text-gray-400 text-sm">No approved drivers yet.</div>
              ) : (
                <>
                  {/* ── Scrollable table (all screen sizes) ── */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm min-w-[620px]">
                      <thead>
                        <tr className="border-b border-gray-100 text-xs text-gray-400 uppercase tracking-wider">
                          <th className="px-5 py-3 text-left font-medium">Driver</th>
                          <th className="px-5 py-3 text-left font-medium">Vehicle</th>
                          <th className="px-5 py-3 text-right font-medium">Deliveries</th>
                          <th className="px-5 py-3 text-right font-medium">Fee / delivery</th>
                          <th className="px-5 py-3 text-right font-medium">Total Owed</th>
                          <th className="px-5 py-3 text-left font-medium w-24">Actions</th>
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
                            <td className="px-5 py-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <span className="tabular-nums text-gray-700">{fmt(d.platform_fee_per_delivery)}</span>
                                {d.has_custom_fee && <Badge color="orange">custom</Badge>}
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <span className={['font-bold tabular-nums', d.total_fee_owed > 0 ? 'text-red-600' : 'text-gray-400'].join(' ')}>
                                {fmt(d.total_fee_owed)}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <ActionsMenu
                                title={d.name}
                                subtitle={d.email}
                                meta={[
                                  { label: 'Vehicle',       value: d.vehicle_plate },
                                  { label: 'Deliveries',    value: d.total_deliveries },
                                  { label: 'Current Fee',   value: <span className="flex items-center gap-1">{fmt(d.platform_fee_per_delivery)}{d.has_custom_fee && <Badge color="orange">custom</Badge>}</span> },
                                  { label: 'Total Owed',    value: <span className="text-red-600 font-bold">{fmt(d.total_fee_owed)}</span> },
                                ]}
                                actions={[
                                  {
                                    label: 'Set Custom Fee',
                                    variant: 'secondary',
                                    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" /></svg>,
                                    onClick: () => setEditingDriver(d),
                                  },
                                  {
                                    label: 'Reset to Global Fee',
                                    variant: 'ghost',
                                    hidden: !d.has_custom_fee,
                                    icon: <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>,
                                    onClick: () => void saveDriverFee(d, null),
                                  },
                                ]}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-gray-200 bg-gray-50">
                          <td colSpan={4} className="px-5 py-3 font-semibold text-gray-700 text-right">Total Outstanding</td>
                          <td className="px-5 py-3 text-right font-bold text-red-600 text-base tabular-nums">{fmt(data.total_outstanding)}</td>
                          <td />
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                </>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Global fee edit modal */}
      <FeeInputModal
        open={editGlobal}
        onClose={() => setEditGlobal(false)}
        title="Edit Global Platform Fee"
        subtitle="This applies to all drivers unless they have a custom fee."
        currentFee={data?.global_fee ?? 20}
        onSave={saveGlobalFee}
      />

      {/* Per-driver fee edit modal */}
      {editingDriver && (
        <FeeInputModal
          open
          onClose={() => setEditingDriver(null)}
          title={`Custom Fee — ${editingDriver.name}`}
          subtitle={`Vehicle: ${editingDriver.vehicle_plate} · ${editingDriver.total_deliveries} deliveries`}
          currentFee={editingDriver.platform_fee_per_delivery}
          allowClear={editingDriver.has_custom_fee}
          clearLabel="Reset to global fee"
          onSave={(fee) => saveDriverFee(editingDriver, fee)}
        />
      )}
    </DashboardLayout>
  )
}
