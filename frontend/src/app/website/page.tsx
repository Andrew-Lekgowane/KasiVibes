'use client'

import React from 'react'
import Link from 'next/link'
import { Droplets, MapPin, Phone, ShieldCheck, Truck, UserRoundCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'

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
const priceListImage = '/brand/pricelist.png?v=2026-06-26-final'

export default function WebsitePage(): React.JSX.Element {
  return (
    <main className="min-h-screen bg-white text-navy-950">
      <section className="relative min-h-[88vh] overflow-hidden bg-navy-950">
        <img
          src={priceListImage}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
          style={{ objectPosition: '64% 10%' }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-navy-950 via-navy-950/86 to-water-700/40" />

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

          <div className="grid flex-1 items-center gap-10 py-10 lg:grid-cols-[minmax(0,0.95fr)_minmax(320px,0.62fr)] lg:py-12">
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
                <a
                  href="#price-list"
                  className="inline-flex items-center justify-center rounded-lg border border-white/20 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
                >
                  View Price List
                </a>
              </div>
            </div>

            <aside className="relative mx-auto w-full max-w-[360px] lg:mx-0 lg:justify-self-end">
              <div className="absolute -inset-3 rounded-[28px] bg-water-300/20 blur-2xl" />
              <figure className="relative overflow-hidden rounded-xl border border-white/20 bg-white/95 p-2 shadow-[0_24px_70px_rgba(2,11,45,0.42)]">
                <img
                  src={priceListImage}
                  alt=""
                  aria-hidden="true"
                  className="h-auto w-full rounded-lg"
                />
              </figure>
              <div className="absolute -bottom-4 left-1/2 w-[84%] -translate-x-1/2 rounded-lg border border-water-100 bg-white px-4 py-3 text-center text-sm font-black text-navy-950 shadow-water">
                Current local supply prices
              </div>
            </aside>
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

      <section id="price-list" className="bg-water-surface">
        <div className="mx-auto grid max-w-6xl gap-9 px-5 py-14 sm:px-8 lg:grid-cols-[0.78fr_1fr] lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.16em] text-water-700">Current price list</p>
            <h2 className="mt-3 text-3xl font-black leading-tight text-navy-950 sm:text-4xl">
              Choose the load size that fits your home, business, or site.
            </h2>
            <p className="mt-4 text-sm leading-6 text-gray-600">
              The latest Water Drops flyer is placed up front so pricing is easy to check before creating an order.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {['Local water supplies', 'Burgersfort per load', 'Delivered to you'].map((item) => (
                <div key={item} className="rounded-lg border border-water-100 bg-white px-4 py-3 text-sm font-black text-navy-950 shadow-sm">
                  {item}
                </div>
              ))}
            </div>
            <Link
              href="/register"
              className="mt-7 inline-flex items-center justify-center rounded-lg bg-navy-950 px-5 py-3 text-sm font-black text-white shadow-water transition hover:bg-navy-800"
            >
              Place an Order
            </Link>
          </div>

          <figure className="mx-auto w-full max-w-[560px] overflow-hidden rounded-xl border border-water-100 bg-white p-2 shadow-card">
            <img
              src={priceListImage}
              alt="Water Drops price list for local water supplies and Burgersfort deliveries"
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-lg"
            />
          </figure>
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
