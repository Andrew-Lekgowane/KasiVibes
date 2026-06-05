'use client'

import React, { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { PlatformSettings } from '@/lib/types'

function fmt(amount: number) {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function AdminPricingPage(): React.JSX.Element {
  const [settings, setSettings] = useState<PlatformSettings | null>(null)
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState<string | null>(null)
  const [saving, setSaving]     = useState(false)

  // Editable price inputs — keyed by tier string
  const [editPrices, setEditPrices] = useState<Record<string, string>>({})
  const [editing, setEditing]       = useState(false)

  function load() {
    setLoading(true)
    adminApi.getSettings()
      .then((data) => {
        setSettings(data)
        setEditPrices(
          Object.fromEntries(
            data.volume_tiers.map((t) => [String(t), String(data.delivery_prices[String(t)] ?? '')])
          )
        )
        setEditing(false)
      })
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  function startEditing() {
    if (!settings) return
    setEditPrices(
      Object.fromEntries(
        settings.volume_tiers.map((t) => [String(t), String(settings.delivery_prices[String(t)] ?? '')])
      )
    )
    setEditing(true)
  }

  function cancelEditing() {
    if (!settings) return
    setEditPrices(
      Object.fromEntries(
        settings.volume_tiers.map((t) => [String(t), String(settings.delivery_prices[String(t)] ?? '')])
      )
    )
    setEditing(false)
  }

  async function savePrices() {
    // Validate all prices
    const parsed: Record<string, number> = {}
    for (const [tier, val] of Object.entries(editPrices)) {
      const num = parseFloat(val)
      if (isNaN(num) || num < 0) {
        toast.error(`Invalid price for ${Number(tier).toLocaleString()} L. Enter a valid amount.`)
        return
      }
      parsed[tier] = num
    }

    setSaving(true)
    try {
      await adminApi.updateSettings({ delivery_prices: parsed })
      toast.success('Delivery prices updated')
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
                  <p className="text-xl font-bold text-gray-800">{settings.commission_percent}%</p>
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
                    {editing ? 'Edit prices below and save.' : 'Current prices per volume tier.'}
                  </p>
                </div>
                {!editing && (
                  <Button variant="secondary" size="sm" onClick={startEditing}>
                    Edit Prices
                  </Button>
                )}
              </div>

              <div className="divide-y divide-gray-50">
                {settings.volume_tiers.map((tier) => {
                  const tierKey = String(tier)
                  const currentPrice = settings.delivery_prices[tierKey]

                  return (
                    <div key={tier} className="flex items-center justify-between px-5 py-3.5">
                      <div>
                        <p className="text-sm font-medium text-gray-800">
                          {tier.toLocaleString()} Litres
                        </p>
                      </div>
                      {editing ? (
                        <div className="relative w-36">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium select-none">R</span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={editPrices[tierKey] ?? ''}
                            onChange={(e) => setEditPrices((prev) => ({ ...prev, [tierKey]: e.target.value }))}
                            className="w-full pl-7 pr-3 py-2 text-sm text-right border border-gray-200 rounded-lg
                                       focus:outline-none focus:ring-2 focus:ring-water-500 focus:border-water-500
                                       tabular-nums"
                          />
                        </div>
                      ) : (
                        <span className="text-sm font-semibold text-gray-700 tabular-nums">
                          {currentPrice !== undefined ? fmt(currentPrice) : <span className="text-gray-400 italic">Not set</span>}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>

              {editing && (
                <div className="px-5 py-4 border-t border-gray-100 flex gap-2">
                  <Button className="flex-1" loading={saving} onClick={() => void savePrices()}>
                    Save Prices
                  </Button>
                  <Button className="flex-1" variant="secondary" disabled={saving} onClick={cancelEditing}>
                    Cancel
                  </Button>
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
    </DashboardLayout>
  )
}
