'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { MapPin, Phone, Route, ShoppingBag, Store, UserRoundCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'

const features = [
  {
    icon: ShoppingBag,
    title: 'Multi-category ordering',
    text: 'Customers can request local essentials from categories like water, gas, groceries, medicine, food, and hardware.',
  },
  {
    icon: Store,
    title: 'Supplier storefronts',
    text: 'Approved suppliers get a clear marketplace presence with products, service areas, and delivery readiness.',
  },
  {
    icon: Route,
    title: 'Live delivery flow',
    text: 'Drivers accept jobs, move orders forward, and keep customers updated from dispatch to delivery.',
  },
]

const categories = ['Water', 'Gas', 'Groceries', 'Medicine', 'Food', 'Hardware', 'Building Materials']
const steps = ['Browse marketplace', 'Choose supplier', 'Driver accepts', 'Track delivery']

export default function WebsitePage(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-water-surface text-navy-950">
      <section className="relative min-h-[88vh] overflow-hidden bg-navy-950 text-white">
        <Image
          src="/images/kasivibes-marketplace-hero.png"
          alt="A local supplier handing a KasiVibes marketplace order to a delivery driver"
          fill
          priority
          loading="eager"
          sizes="100vw"
          className="object-cover object-[64%_center] sm:object-center"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,12,24,0.98)_0%,rgba(7,12,24,0.88)_42%,rgba(7,12,24,0.42)_100%)]" />

        <div className="relative mx-auto flex min-h-[88vh] max-w-6xl flex-col px-5 py-6 sm:px-8">
          <header className="vibe-rise flex items-center justify-between gap-4">
            <BrandLogo inverse size="md" />
            <Link
              href="/login"
              className="rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm font-bold text-white shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
            >
              Sign in
            </Link>
          </header>

          <div className="flex flex-1 items-center py-10 lg:py-12">
            <div className="vibe-rise vibe-rise-delay-1 max-w-2xl">
              <p className="mb-4 inline-flex vibe-brush px-3 py-1.5 text-xs font-black uppercase tracking-[0.16em] text-white">
                Kasi marketplace and logistics
              </p>
              <h1 className="text-5xl font-black leading-[0.94] tracking-normal text-white sm:text-6xl">
                KasiVibes
              </h1>
              <p className="mt-5 max-w-xl text-lg font-semibold leading-8 text-white/90">
                A local marketplace that connects nearby suppliers, customers, and delivery drivers through one fast community-first ordering flow.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center rounded-lg bg-gradient-to-r from-primary-700 via-water-800 to-navy-950 px-5 py-3 text-sm font-black text-white shadow-water transition hover:-translate-y-0.5 hover:shadow-card"
                >
                  Get Started
                </Link>
                <a
                  href="#marketplace"
                  className="inline-flex items-center justify-center rounded-lg border border-white/25 bg-white/10 px-5 py-3 text-sm font-bold text-white backdrop-blur transition hover:-translate-y-0.5 hover:bg-white/20"
                >
                  Explore Categories
                </a>
              </div>
            </div>

          </div>

          <div className="grid gap-3 pb-3 sm:grid-cols-3">
            {['Customers', 'Suppliers', 'Drivers'].map((item) => (
              <div key={item} className="rounded-lg border border-white/30 bg-black/35 px-4 py-3 text-sm font-bold text-white backdrop-blur">
                {item}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="marketplace" className="bg-water-surface">
        <div className="mx-auto grid max-w-6xl gap-9 px-5 py-14 sm:px-8 lg:grid-cols-[0.78fr_1fr] lg:items-center">
          <div className="vibe-rise">
            <p className="text-xs font-black uppercase tracking-[0.16em] text-water-700">Marketplace categories</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-navy-950 sm:text-4xl">
              Built for everyday local needs, not just one product.
            </h2>
            <p className="mt-4 text-sm leading-6 text-gray-600">
              KasiVibes keeps the existing delivery workflow but opens the platform for configurable suppliers, stores, products, and categories.
            </p>
            <Link
              href="/register"
              className="mt-7 inline-flex items-center justify-center rounded-lg bg-navy-950 px-5 py-3 text-sm font-black text-white shadow-water transition hover:-translate-y-0.5 hover:bg-navy-800"
            >
              Create Account
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {categories.map((category, index) => (
              <div key={category} className="glass-panel vibe-shimmer rounded-lg p-4">
                <span className="text-xs font-black text-primary-600">0{index + 1}</span>
                <p className="mt-2 text-sm font-black text-navy-950">{category}</p>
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
              <article key={feature.title} className="glass-panel rounded-lg p-5 transition duration-200 hover:-translate-y-1">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-gradient-to-br from-primary-100 to-water-100 text-water-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-black text-navy-950">{feature.title}</h2>
                <p className="mt-2 text-sm leading-6 text-gray-600">{feature.text}</p>
              </article>
            )
          })}
        </div>
      </section>

      <section className="bg-white/50 backdrop-blur">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 lg:grid-cols-[0.85fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-water-700">How it works</p>
            <h2 className="mt-3 text-3xl font-black text-navy-950">Simple enough for daily use.</h2>
            <p className="mt-3 text-sm leading-6 text-gray-600">
              The flow stays clear: customers order, suppliers prepare, drivers deliver, and admins keep the marketplace accountable.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-4">
            {steps.map((step, index) => (
              <div key={step} className="glass-panel rounded-lg p-4">
                <span className="text-xs font-black text-primary-600">0{index + 1}</span>
                <p className="mt-2 text-sm font-bold text-navy-950">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14 sm:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg bg-navy-950 p-5 text-white shadow-card">
            <MapPin className="h-6 w-6 text-sun-300" />
            <p className="mt-4 text-sm font-bold">Starting locally, built to expand across South Africa.</p>
          </div>
          <div className="rounded-lg bg-water-700 p-5 text-white shadow-card">
            <UserRoundCheck className="h-6 w-6 text-water-100" />
            <p className="mt-4 text-sm font-bold">Drivers are approval-gated before taking orders.</p>
          </div>
          <div className="glass-panel rounded-lg p-5">
            <Phone className="h-6 w-6 text-primary-600" />
            <p className="mt-4 text-sm font-bold text-navy-950">Need local delivery? Create an account and place your first order.</p>
          </div>
        </div>
      </section>
    </main>
  )
}
