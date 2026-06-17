'use client'

import React, { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card, StatCard } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import {
  Table,
  TableBody,
  TableCell,
  TableCheckbox,
  TableFoot,
  TableHead,
  TablePaginationFooter,
  TableRow,
  TableToolbar,
} from '@/components/ui/Table'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { AdminDriverFees, PlatformSettings } from '@/lib/types'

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
                         focus:outline-none focus:ring-2 focus:ring-water-500 focus:border-water-500"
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
  const [settings, setSettings]   = useState<PlatformSettings | null>(null)
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState<string | null>(null)
  const [savingPayfast, setSavingPayfast] = useState(false)
  const [savingCustomerPayfast, setSavingCustomerPayfast] = useState(false)
  const [payfastMessage, setPayfastMessage] = useState('')
  const [customerPayfastMessage, setCustomerPayfastMessage] = useState('')
  const [driverFeePage, setDriverFeePage] = useState(1)
  const [driverFeeSearch, setDriverFeeSearch] = useState('')
  const [selectedDriverFeeIds, setSelectedDriverFeeIds] = useState<number[]>([])

  // Commission edit modal
  const [editCommission, setEditCommission] = useState(false)

  function load() {
    setLoading(true)
    Promise.all([adminApi.driverFees(), adminApi.getSettings()])
      .then(([fees, platformSettings]) => {
        setData(fees)
        setSettings(platformSettings)
        setPayfastMessage(platformSettings.payfast_disabled_message)
        setCustomerPayfastMessage(platformSettings.customer_payfast_disabled_message)
        setDriverFeePage(1)
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])
  useEffect(() => {
    setDriverFeePage(1)
    setSelectedDriverFeeIds([])
  }, [driverFeeSearch])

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

  async function savePayfast(enabled: boolean) {
    setSavingPayfast(true)
    try {
      const response = await adminApi.updateSettings({
        payfast_enabled: enabled,
        payfast_disabled_message: payfastMessage.trim() || undefined,
      })
      setSettings(response.settings ?? response)
      toast.success(enabled ? 'PayFast payments enabled.' : 'PayFast payments disabled.')
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSavingPayfast(false)
    }
  }

  async function saveCustomerPayfast(enabled: boolean) {
    setSavingCustomerPayfast(true)
    try {
      const response = await adminApi.updateSettings({
        customer_payfast_enabled: enabled,
        customer_payfast_disabled_message: customerPayfastMessage.trim() || undefined,
      })
      setSettings(response.settings ?? response)
      toast.success(enabled ? 'Customer online payments enabled.' : 'Customer online payments disabled.')
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSavingCustomerPayfast(false)
    }
  }

  const driverFeePageSize = 6
  const driverFees = data?.drivers ?? []
  const filteredDriverFees = driverFeeSearch.trim()
    ? driverFees.filter((driver) => {
      const needle = driverFeeSearch.trim().toLowerCase()
      return [
        driver.name,
        driver.email,
        driver.phone,
        driver.vehicle_plate,
      ].some((value) => value.toLowerCase().includes(needle))
    })
    : driverFees
  const driverFeeLastPage = Math.max(1, Math.ceil(filteredDriverFees.length / driverFeePageSize))
  const currentDriverFeePage = Math.min(driverFeePage, driverFeeLastPage)
  const pagedDriverFees = filteredDriverFees.slice(
    (currentDriverFeePage - 1) * driverFeePageSize,
    currentDriverFeePage * driverFeePageSize,
  )
  const visibleDriverFeeIds = pagedDriverFees.map((driver) => driver.driver_id)
  const allVisibleFeesSelected = visibleDriverFeeIds.length > 0 && visibleDriverFeeIds.every((id) => selectedDriverFeeIds.includes(id))
  const someVisibleFeesSelected = !allVisibleFeesSelected && visibleDriverFeeIds.some((id) => selectedDriverFeeIds.includes(id))

  function toggleVisibleDriverFees(checked: boolean) {
    setSelectedDriverFeeIds((current) => {
      const withoutVisible = current.filter((id) => !visibleDriverFeeIds.includes(id))
      return checked ? [...withoutVisible, ...visibleDriverFeeIds] : withoutVisible
    })
  }

  function toggleDriverFeeSelection(driverId: number, checked: boolean) {
    setSelectedDriverFeeIds((current) => (
      checked
        ? Array.from(new Set([...current, driverId]))
        : current.filter((id) => id !== driverId)
    ))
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
                      className="p-1.5 rounded-lg text-gray-400 hover:text-water-600 hover:bg-water-50 transition-colors"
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
                  <p className="text-xs text-gray-400">
                    {fmt(data.total_paid)} approved · {fmt(data.total_pending)} pending
                  </p>
                  <p className="text-xs text-gray-400">{data.drivers.length} driver{data.drivers.length !== 1 ? 's' : ''}</p>
                </div>
              </div>
            </Card>

            {settings && (
              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <div className="flex h-full flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                      Driver PayFast Payments
                    </p>
                    <div className="flex items-center gap-3">
                      <Badge color={settings.payfast_enabled ? 'green' : 'yellow'}>
                        {settings.payfast_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                      <span className="text-sm text-gray-500">
                        Controls whether drivers can pay their outstanding commission online.
                      </span>
                    </div>
                    <label className="mt-4 block text-xs font-medium text-gray-600 mb-1.5 uppercase tracking-wider">
                      Disabled message shown to drivers
                    </label>
                    <textarea
                      value={payfastMessage}
                      onChange={(e) => setPayfastMessage(e.target.value)}
                      rows={3}
                      maxLength={255}
                      className="w-full rounded-lg border border-water-100 bg-white px-3 py-2.5 text-sm text-navy-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-water-400 focus:border-water-500"
                    />
                    <p className="mt-1 text-xs text-gray-400">
                      Example: Online payments are temporarily disabled for maintenance. Please use EFT or try again later.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                    <Button
                      onClick={() => void savePayfast(!settings.payfast_enabled)}
                      loading={savingPayfast}
                      variant={settings.payfast_enabled ? 'secondary' : 'primary'}
                    >
                      {settings.payfast_enabled ? 'Disable PayFast' : 'Enable PayFast'}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={savingPayfast}
                      onClick={() => void savePayfast(settings.payfast_enabled)}
                    >
                      Save Message
                    </Button>
                  </div>
                  </div>
                </Card>

                <Card>
                  <div className="flex h-full flex-col justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                      Customer Pay Now
                    </p>
                    <div className="flex items-center gap-3">
                      <Badge color={settings.customer_payfast_enabled ? 'green' : 'yellow'}>
                        {settings.customer_payfast_enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                      <span className="text-sm text-gray-500">
                        Controls whether customers can pay online when placing orders.
                      </span>
                    </div>
                    <label className="mt-4 block text-xs font-medium text-gray-600 mb-1.5 uppercase tracking-wider">
                      Disabled message shown to customers
                    </label>
                    <textarea
                      value={customerPayfastMessage}
                      onChange={(e) => setCustomerPayfastMessage(e.target.value)}
                      rows={3}
                      maxLength={255}
                      className="w-full rounded-lg border border-water-100 bg-white px-3 py-2.5 text-sm text-navy-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-water-400 focus:border-water-500"
                    />
                    <p className="mt-1 text-xs text-gray-400">
                      Example: Online payments are temporarily disabled for maintenance. Please choose pay on delivery.
                    </p>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row lg:flex-col">
                    <Button
                      onClick={() => void saveCustomerPayfast(!settings.customer_payfast_enabled)}
                      loading={savingCustomerPayfast}
                      variant={settings.customer_payfast_enabled ? 'secondary' : 'primary'}
                    >
                      {settings.customer_payfast_enabled ? 'Disable Customer Pay Now' : 'Enable Customer Pay Now'}
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={savingCustomerPayfast}
                      onClick={() => void saveCustomerPayfast(settings.customer_payfast_enabled)}
                    >
                      Save Message
                    </Button>
                  </div>
                  </div>
                </Card>
              </div>
            )}

            {/* ── Stats ── */}
            <div className="sticky-page-summary grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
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
                label="Approved Payments"
                value={fmt(data.total_paid)}
                color="green"
                icon={<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
              />
              <StatCard
                label="Pending Review"
                value={fmt(data.total_pending)}
                color="yellow"
                icon={<svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
              />
            </div>

            {/* ── Driver table ── */}
            <Card padding={false}>
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-gray-800">Driver Fee Breakdown</h3>
                <p className="text-sm text-gray-400 mt-0.5">
                  True outstanding amount per driver after approved payments are deducted.
                </p>
              </div>

              {data.drivers.length === 0 ? (
                <div className="px-5 py-10 text-center text-gray-400 text-sm">No approved drivers yet.</div>
              ) : (
                <>
                  <Table
                    minWidth="800px"
                    toolbar={
                      <TableToolbar
                        searchValue={driverFeeSearch}
                        searchPlaceholder="Search driver, email or plate..."
                        onSearchChange={setDriverFeeSearch}
                        secondaryActions={[
                          {
                            label: 'View',
                            icon: 'grid',
                            onClick: () => toast.success(`${filteredDriverFees.length} driver fee row${filteredDriverFees.length === 1 ? '' : 's'} visible.`),
                          },
                        ]}
                      />
                    }
                    footer={
                      <TablePaginationFooter
                        currentPage={currentDriverFeePage}
                        lastPage={driverFeeLastPage}
                        total={filteredDriverFees.length}
                        perPage={driverFeePageSize}
                        onPrev={() => setDriverFeePage((page) => Math.max(1, page - 1))}
                        onNext={() => setDriverFeePage((page) => Math.min(driverFeeLastPage, page + 1))}
                      />
                    }
                  >
                    <TableHead
                      columns={[
                        {
                          key: 'select',
                          label: (
                            <TableCheckbox
                              checked={allVisibleFeesSelected}
                              indeterminate={someVisibleFeesSelected}
                              label="Select visible driver fees"
                              onChange={toggleVisibleDriverFees}
                            />
                          ),
                          className: 'w-12 px-3',
                        },
                        'Driver',
                        'Vehicle',
                        { key: 'deliveries', label: 'Deliveries', align: 'right' },
                        { key: 'gross-revenue', label: 'Gross Revenue', align: 'right' },
                        { key: 'gross-owed', label: 'Gross Owed', align: 'right' },
                        { key: 'paid', label: 'Paid', align: 'right' },
                        { key: 'pending', label: 'Pending', align: 'right' },
                        { key: 'still-owes', label: 'Still Owes', align: 'right' },
                      ]}
                    />
                    <TableBody>
                      {pagedDriverFees.map((d) => (
                        <TableRow key={d.driver_id} selected={selectedDriverFeeIds.includes(d.driver_id)}>
                          <TableCell className="w-12 px-3">
                            <TableCheckbox
                              checked={selectedDriverFeeIds.includes(d.driver_id)}
                              label={`Select ${d.name}`}
                              onChange={(checked) => toggleDriverFeeSelection(d.driver_id, checked)}
                            />
                          </TableCell>
                          <TableCell>
                            <p className="font-medium text-gray-800">{d.name}</p>
                            <p className="text-xs text-gray-400">{d.email}</p>
                          </TableCell>
                          <TableCell><Badge color="gray">{d.vehicle_plate}</Badge></TableCell>
                          <TableCell align="right" className="tabular-nums">{d.total_deliveries}</TableCell>
                          <TableCell align="right" className="tabular-nums">{fmt(d.total_gross)}</TableCell>
                          <TableCell align="right" className="tabular-nums">{fmt(d.total_fee_owed)}</TableCell>
                          <TableCell align="right" className="tabular-nums text-green-700">{fmt(d.total_fee_paid)}</TableCell>
                          <TableCell align="right" className="tabular-nums text-yellow-700">{fmt(d.total_fee_pending)}</TableCell>
                          <TableCell align="right">
                            <span className={['font-bold tabular-nums', d.total_fee_outstanding > 0 ? 'text-red-600' : 'text-gray-400'].join(' ')}>
                              {fmt(d.total_fee_outstanding)}
                            </span>
                            {d.is_payment_blocked && (
                              <p className="mt-0.5 text-[11px] font-semibold text-red-500">At payment limit</p>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                    <TableFoot>
                      <TableRow className="bg-slate-50 hover:bg-slate-50">
                        <TableCell colSpan={8} align="right" className="font-semibold text-gray-700">Total Outstanding</TableCell>
                        <TableCell align="right" className="text-base font-bold tabular-nums text-red-600">{fmt(data.total_outstanding)}</TableCell>
                      </TableRow>
                    </TableFoot>
                  </Table>
                </>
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
