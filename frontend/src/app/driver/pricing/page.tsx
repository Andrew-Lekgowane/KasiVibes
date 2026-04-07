'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { driverApi, getErrorMessage } from '@/lib/api'

const VOLUME_TIERS = [500, 1000, 2000, 3000, 5000, 10000]

type PriceMap = Record<string, string>

function buildDefaults(saved: Record<string, number>): PriceMap {
  const map: PriceMap = {}
  VOLUME_TIERS.forEach((t) => {
    map[String(t)] = saved[String(t)] != null ? String(saved[String(t)]) : ''
  })
  return map
}

export default function DriverPricingPage(): React.JSX.Element {
  const [prices, setPrices]   = useState<PriceMap>(() => buildDefaults({}))
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)

  useEffect(() => {
    driverApi.getPricing()
      .then((d) => setPrices(buildDefaults(d.prices)))
      .catch((e) => toast.error(getErrorMessage(e)))
      .finally(() => setLoading(false))
  }, [])

  async function handleSave() {
    setSaving(true)
    try {
      // Only send tiers the driver filled in
      const payload: Record<string, number> = {}
      VOLUME_TIERS.forEach((t) => {
        const val = parseFloat(prices[String(t)])
        if (!isNaN(val) && val > 0) payload[String(t)] = val
      })
      await driverApi.updatePricing(payload)
      toast.success('Prices saved!')
    } catch (e) {
      toast.error(getErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  function setPrice(tier: number, value: string) {
    setPrices((prev) => ({ ...prev, [String(tier)]: value }))
  }

  return (
    <DashboardLayout title="Delivery Pricing">
      <div className="max-w-lg mx-auto space-y-6">

        {/* Info banner */}
        <Card className="bg-blue-50 border-blue-100">
          <div className="flex gap-3">
            <svg className="h-5 w-5 text-blue-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-sm text-blue-700 space-y-1">
              <p className="font-semibold">Pricing is optional</p>
              <p>
                Set your charge per volume tier to unlock earnings tracking. Leave a tier
                blank if you do not offer that size.
              </p>
              <p>
                A <span className="font-semibold">R20 platform fee</span> is charged per delivery
                regardless of these prices — visible on your{' '}
                <Link href="/driver/earnings" className="underline font-medium">Earnings</Link> page.
              </p>
            </div>
          </div>
        </Card>

        {loading ? (
          <PageLoader />
        ) : (
          <Card>
            <h2 className="font-semibold text-gray-800 mb-5">Set Your Prices (ZAR)</h2>

            <div className="space-y-4">
              {VOLUME_TIERS.map((tier) => (
                <div key={tier} className="flex items-center gap-4">
                  <label className="w-24 shrink-0 text-sm font-medium text-gray-700">
                    {tier.toLocaleString()} L
                  </label>
                  <div className="relative flex-1">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400 font-medium select-none">
                      R
                    </span>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="Leave blank to skip"
                      value={prices[String(tier)]}
                      onChange={(e) => setPrice(tier, e.target.value)}
                      className="w-full pl-7 pr-4 py-2 text-sm border border-gray-200 rounded-lg
                                 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500
                                 placeholder:text-gray-300"
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex gap-3">
              <Button className="flex-1" loading={saving} onClick={() => void handleSave()}>
                Save Prices
              </Button>
              <Link href="/driver/earnings" className="flex-1">
                <Button variant="secondary" className="w-full">View Earnings</Button>
              </Link>
            </div>
          </Card>
        )}
      </div>
    </DashboardLayout>
  )
}
