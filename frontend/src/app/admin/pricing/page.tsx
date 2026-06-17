'use client'

import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { ConfirmModal } from '@/components/ui/ConfirmModal'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { PlatformSettings } from '@/lib/types'

function fmt(amount: number) {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

interface PricingRow {
  id: string
  litres: string
  price: string
}

export default function AdminPricingPage(): React.JSX.Element {
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [saving, setSaving]     = useState(false)

  const [editRows, setEditRows] = useState<PricingRow[]>([])
  const [editCommission, setEditCommission] = useState('')
  const [editing, setEditing]       = useState(false)
  const [confirmSave, setConfirmSave] = useState(false)

  function load() {
    setLoading(true)
    adminApi.getSettings()
      .then((data) => {
        setSettings(data)
        setEditRows(rowsFromSettings(data))
        setEditCommission(String(data.commission_percent))
        setEditing(false)
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  function rowsFromSettings(data: PlatformSettings): PricingRow[] {
    const tiers = data.volume_tiers.length > 0
      ? data.volume_tiers
      : Object.keys(data.delivery_prices).map(Number).filter((tier) => tier > 0)

    return [...tiers]
      .sort((a, b) => a - b)
      .map((tier) => ({
        id: String(tier),
        litres: String(tier),
        price: String(data.delivery_prices[String(tier)] ?? ''),
      }))
  }

  function startEditing() {
    if (!settings) return
    setEditRows(rowsFromSettings(settings))
    setEditCommission(String(settings.commission_percent))
    setEditing(true)
  }

  function cancelEditing() {
    if (!settings) return
    setEditRows(rowsFromSettings(settings))
    setEditCommission(String(settings.commission_percent))
    setEditing(false)
    setConfirmSave(false)
  }

  function updateRow(id: string, field: 'litres' | 'price', value: string) {
    setEditRows((rows) => rows.map((row) => (row.id === id ? { ...row, [field]: value } : row)))
  }

  function addTier() {
    setEditRows((rows) => [
      ...rows,
      { id: `new-${Date.now()}`, litres: '', price: '' },
    ])
  }

  function removeTier(id: string) {
    setEditRows((rows) => rows.filter((row) => row.id !== id))
  }

  function nudgeCommission(delta: number) {
    const current = parseFloat(editCommission)
    const next = Math.min(100, Math.max(0, (isNaN(current) ? 0 : current) + delta))
    setEditCommission(next.toFixed(2).replace(/\.00$/, ''))
  }

  function parsePricing(): { prices: Record<string, number>; commission: number } | null {
    if (editRows.length === 0) {
      toast.error('Add at least one litre tier.')
      return null
    }

    const prices: Record<string, number> = {}
    const seen = new Set<number>()

    for (const row of editRows) {
      if (row.litres.trim() === '') {
        toast.error('Every row needs a litre amount.')
        return null
      }

      if (row.price.trim() === '') {
        toast.error('Every litre tier needs a price.')
        return null
      }

      const litres = Number(row.litres)
      const price = Number(row.price)

      if (!Number.isInteger(litres) || litres <= 0) {
        toast.error('Every litre tier must be a positive whole number.')
        return null
      }

      if (seen.has(litres)) {
        toast.error(`${litres.toLocaleString()} L is duplicated. Each litre tier must be unique.`)
        return null
      }

      if (isNaN(price) || price < 0) {
        toast.error(`Invalid price for ${litres.toLocaleString()} L. Enter a valid amount.`)
        return null
      }

      seen.add(litres)
      prices[String(litres)] = price
    }

    if (editCommission.trim() === '') {
      toast.error('Enter a commission percentage.')
      return null
    }

    const commission = Number(editCommission)
    if (isNaN(commission) || commission < 0 || commission > 100) {
      toast.error('Commission percentage must be between 0 and 100.')
      return null
    }

    return { prices, commission }
  }

  function requestSave() {
    if (!parsePricing()) return
    setConfirmSave(true)
  }

  async function savePrices() {
    const parsed = parsePricing()
    if (!parsed) return

    setSaving(true)
    try {
      await adminApi.updateSettings({
        delivery_prices: parsed.prices,
        commission_percent: parsed.commission,
      })
      toast.success('Delivery pricing updated.')
      setConfirmSave(false)
      load()
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <DashboardLayout title="Delivery Pricing">
      <div className="max-w-2xl mx-auto space-y-6">
        {loading && <PageLoader />}
        {error   && <p className="text-red-500 text-sm">{error}</p>}

        {settings && (
          <>
            {/* Header card */}
            <Card>
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-1">
                    Delivery Price List
                  </p>
                  <p className="text-sm text-gray-500 mt-1">
                    Set the price customers pay for each water delivery volume.
                    Prices are shown to customers when they place an order.
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-gray-400">Commission</p>
                  {editing ? (
                    <div className="mt-1 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        className="grid h-9 w-9 place-items-center rounded-lg border border-water-100 bg-white text-lg font-bold text-water-700"
                        onClick={() => nudgeCommission(-1)}
                        aria-label="Decrease commission"
                      >
                        -
                      </button>
                      <div className="relative w-24">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={editCommission}
                          onChange={(e) => setEditCommission(e.target.value)}
                          className="w-full rounded-lg border border-water-100 bg-white px-3 py-2 pr-7 text-right text-sm font-semibold text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">%</span>
                      </div>
                      <button
                        type="button"
                        className="grid h-9 w-9 place-items-center rounded-lg border border-water-100 bg-white text-lg font-bold text-water-700"
                        onClick={() => nudgeCommission(1)}
                        aria-label="Increase commission"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <p className="text-xl font-bold text-gray-800">{settings.commission_percent}%</p>
                  )}
                  <p className="text-xs text-gray-400">of each delivery</p>
                </div>
              </div>
            </Card>

            {/* Pricing table */}
            <Card padding={false}>
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-gray-800">Volume Tiers</h3>
                  <p className="text-sm text-gray-400 mt-0.5">
                    {editing ? 'Edit litres, prices, and commission, then save.' : 'Current prices per volume tier.'}
                  </p>
                </div>
                {!editing && (
                  <Button variant="secondary" size="sm" onClick={startEditing}>
                    Edit Prices
                  </Button>
                )}
              </div>

              <div className="divide-y divide-gray-50">
                {(editing ? editRows : rowsFromSettings(settings)).map((row) => {
                  const currentPrice = settings.delivery_prices[String(row.litres)]

                  return (
                    <div key={row.id} className="grid grid-cols-1 gap-3 px-5 py-3.5 sm:grid-cols-[1fr_1fr_auto] sm:items-center">
                      {editing ? (
                        <>
                        <div className="relative">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={row.litres}
                            onChange={(e) => updateRow(row.id, 'litres', e.target.value)}
                            className="w-full rounded-lg border border-water-100 bg-white px-3 py-2 pr-16 text-sm font-semibold text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400 tabular-nums"
                            placeholder="Litres"
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500">L</span>
                        </div>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium select-none">R</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.price}
                            onChange={(e) => updateRow(row.id, 'price', e.target.value)}
                            className="w-full rounded-lg border border-water-100 bg-white py-2 pl-7 pr-3 text-right text-sm text-navy-900 shadow-sm focus:border-water-500 focus:outline-none focus:ring-2 focus:ring-water-400 tabular-nums"
                            placeholder="Price"
                          />
                        </div>
                        <button
                          type="button"
                          className="rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          disabled={editRows.length <= 1}
                          onClick={() => removeTier(row.id)}
                        >
                          Remove
                        </button>
                        </>
                      ) : (
                        <>
                        <p className="text-sm font-medium text-gray-800">
                          {Number(row.litres).toLocaleString()} Litres
                        </p>
                        <span className="text-sm font-semibold text-gray-700 tabular-nums sm:text-right">
                          {currentPrice !== undefined ? fmt(currentPrice) : <span className="text-gray-400 italic">Not set</span>}
                        </span>
                        <span />
                        </>
                      )}
                    </div>
                  )
                })}
              </div>

              {editing && (
                <div className="space-y-3 border-t border-gray-100 px-5 py-4">
                  <Button variant="secondary" size="sm" onClick={addTier}>
                    Add Litre Tier
                  </Button>
                  <div className="flex gap-2">
                    <Button className="flex-1" loading={saving} onClick={requestSave}>
                      Save Pricing
                    </Button>
                    <Button className="flex-1" variant="secondary" disabled={saving} onClick={cancelEditing}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </Card>

            {/* Info */}
            <div className="rounded-lg bg-water-50 border border-water-100 px-4 py-3">
              <p className="text-sm text-water-700">
                <strong>How it works:</strong> When a customer places an order, the price for the selected 
                volume is locked in. Changes to prices here only affect future orders.
              </p>
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        open={confirmSave}
        title="Update delivery pricing?"
        message="This will update the litre tiers, customer prices, and platform commission for future orders. Existing orders keep their original prices."
        confirmLabel="Yes, Update Pricing"
        variant="primary"
        loading={saving}
        onConfirm={() => void savePrices()}
        onCancel={() => setConfirmSave(false)}
      />
    </DashboardLayout>
  )
}
