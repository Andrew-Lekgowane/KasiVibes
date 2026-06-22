'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Droplets, MapPin, Phone, ShieldCheck, Truck, UserRoundCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { getErrorMessage, orderApi } from '@/lib/api'
import type { PublicPricing } from '@/lib/types'

const features = [
  {
    icon: Droplets,
    title: 'Order water fast',
    text: 'Customers place water delivery orders without calling around or repeating details every time.',
  },
  {
    icon: Truck,
    title: 'Approved local drivers',
    text: 'Drivers apply, wait for admin approval, then accept and complete delivery jobs.',
  },
  {
    icon: ShieldCheck,
    title: 'Clear delivery records',
    text: 'The platform tracks order progress, delivery status, confirmations, and payment activity.',
  },
]

const steps = ['Place order', 'Driver accepts', 'Delivery starts', 'Confirm delivery']

function fmt(amount: number): string {
  return `R ${(amount ?? 0).toLocaleString('en-ZA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export default function WebsitePage(): React.JSX.Element {
  const [pricing, setPricing] = useState<PublicPricing | null>(null)
  const [pricingError, setPricingError] = useState('')
  const [pricingLoading, setPricingLoading] = useState(true)

  useEffect(() => {
    let mounted = true

    async function loadPricing(): Promise<void> {
      try {
        const data = await orderApi.pricing()
        if (!mounted) return
        setPricing(data)
        setPricingError('')
      } catch (error) {
        if (!mounted) return
        setPricingError(getErrorMessage(error))
      } finally {
        if (mounted) setPricingLoading(false)
      }
    }

    void loadPricing()
    const timer = window.setInterval(loadPricing, 30000)
    window.addEventListener('focus', loadPricing)

    return () => {
      mounted = false
      window.clearInterval(timer)
      window.removeEventListener('focus', loadPricing)
    }
  }, [])

  const priceRows = useMemo(() => {
    if (!pricing) return []

    const tiers = pricing.tiers.length > 0
      ? pricing.tiers
      : Object.keys(pricing.prices).map(Number).filter((tier) => tier > 0)

    return [...tiers]
      .sort((a, b) => a - b)
      .map((tier) => ({
        tier,
        price: pricing.prices[String(tier)],
      }))
      .filter((row) => row.price !== undefined)
  }, [pricing])

  return (
    <main className="min-h-screen bg-white text-navy-950">
      <section className="relative min-h-[88vh] overflow-hidden bg-navy-950">
        <img
          src="/brand/waterdrops-poster.png"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-45"
          style={{ objectPosition: '70% 8%' }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950 via-navy-950/82 to-water-700/45" />

        <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col px-5 py-6 sm:px-8">
          <header className="flex items-center justify-between gap-4">
            <BrandLogo inverse size="md" />
            <Link
              href="/login"
              className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-water-700 shadow-sm transition hover:bg-water-50"
            >
              Sign in
            </Link>
          </header>

          <div className="flex flex-1 items-center py-14">
            <div className="max-w-2xl">
              <p className="mb-4 inline-flex rounded-full border border-water-200/30 bg-white/10 px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-water-100">
                Local water delivery platform
              </p>
              <h1 className="text-5xl font-black leading-[0.94] tracking-normal text-white sm:text-6xl">
                Water Drops
              </h1>
              <p className="mt-5 max-w-xl text-lg font-medium leading-8 text-water-100">
                Reliable water delivery in your area, connecting customers with approved local drivers through a simple order and delivery workflow.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded-lg bg-water-500 px-5 py-3 text-sm font-black text-white shadow-water transition hover:bg-water-400"
                >
                  Order Water Now
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  Login
                </Link>
              </div>
            </div>
          </div>

          <div className="grid gap-3 pb-3 sm:grid-cols-3">
            {['Customers', 'Drivers', 'Admin controlled'].map((item) => (
              <div key={item} className="rounded-lg border border-white/15 bg-white/10 px-4 py-3 text-sm font-bold text-white backdrop-blur">
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-5 md:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon
            return (
              <article key={feature.title} className="rounded-lg border border-water-100 bg-white p-5 shadow-card">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-water-50 text-water-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-black text-navy-950">{feature.title}</h2>
                <p className="mt-2 text-sm leading-6 text-gray-600">{feature.text}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-14 sm:px-8">
        <div className="grid gap-7 lg:grid-cols-[0.78fr_1.22fr] lg:items-start">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-water-700">Current prices</p>
            <h2 className="mt-3 text-3xl font-black text-navy-950">Water delivery pricing</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              The amounts below match the system price list used when customers place orders.
            </p>
          </div>

          <div className="overflow-hidden rounded-lg border border-water-100 bg-white shadow-card">
            <div className="grid grid-cols-[1fr_auto] border-b border-water-100 bg-water-50 px-4 py-3 text-xs font-black uppercase tracking-[0.14em] text-water-800">
              <span>Volume</span>
              <span>Price</span>
            </div>

            {pricingLoading && (
              <div className="space-y-3 px-4 py-5">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="h-9 animate-pulse rounded-lg bg-water-50" />
                ))}
              </div>
            )}

            {!pricingLoading && pricingError && (
              <p className="px-4 py-5 text-sm font-medium text-red-600">{pricingError}</p>
            )}

            {!pricingLoading && !pricingError && priceRows.length === 0 && (
              <p className="px-4 py-5 text-sm text-gray-500">No delivery prices are available yet.</p>
            )}

            {!pricingLoading && !pricingError && priceRows.length > 0 && (
              <div className="divide-y divide-water-50">
                {priceRows.map((row) => (
                  <div key={row.tier} className="grid grid-cols-[1fr_auto] items-center gap-4 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-water-50 text-water-700">
                        <Droplets className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="text-sm font-bold text-navy-950">{row.tier.toLocaleString()} Litres</span>
                    </div>
                    <span className="text-sm font-black tabular-nums text-water-800">{fmt(row.price)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="bg-water-50/70">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[0.85fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-water-700">How it works</p>
            <h2 className="mt-3 text-3xl font-black text-navy-950">Simple enough for daily use.</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              Water Drops keeps the real-world service clear: customers order, drivers deliver, and the system keeps the status visible.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {steps.map((step, index) => (
              <div key={step} className="rounded-lg border border-water-100 bg-white p-4 shadow-sm">
                <span className="text-xs font-black text-water-600">0{index + 1}</span>
                <p className="mt-2 text-sm font-bold text-navy-950">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg bg-navy-950 p-5 text-white">
            <MapPin className="h-6 w-6 text-water-200" />
            <p className="mt-4 text-sm font-bold">Starting locally, built to expand across South Africa.</p>
          </div>
          <div className="rounded-lg bg-water-600 p-5 text-white">
            <UserRoundCheck className="h-6 w-6 text-water-100" />
            <p className="mt-4 text-sm font-bold">Drivers are approval-gated before taking orders.</p>
          </div>
          <div className="rounded-lg border border-water-100 bg-white p-5">
            <Phone className="h-6 w-6 text-water-700" />
            <p className="mt-4 text-sm font-bold text-navy-950">Need water? Create an account and place your first order.</p>
          </div>
        </div>
      </section>
    </main>
  )
}
