import React from 'react'
import { BrandLogo } from '@/components/brand/BrandLogo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-water-surface p-3 text-navy-950 sm:p-6">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] w-full max-w-6xl overflow-hidden rounded-[28px] border border-white/70 bg-white shadow-card sm:min-h-[calc(100vh-3rem)] lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative hidden overflow-hidden bg-navy-950 lg:block">
          <div
            className="absolute inset-0 bg-[url('/brand/waterdrops-poster.png')] bg-no-repeat opacity-90"
            style={{ backgroundPosition: '82% 0%', backgroundSize: '220% auto' }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-navy-950/95 via-navy-900/70 to-water-500/10" />
          <div className="absolute inset-x-8 top-8">
            <BrandLogo inverse size="md" />
          </div>
          <div className="absolute inset-x-8 bottom-8">
            <p className="mb-5 inline-flex water-brush px-4 py-2 text-sm font-black uppercase tracking-[0.16em] text-white">
              Fresh Water. Fast Delivery.
            </p>
            <h2 className="max-w-xl text-5xl font-black leading-[0.95] tracking-normal text-white">
              WaterDrops is live.
            </h2>
            <p className="mt-4 max-w-md text-base font-medium leading-7 text-water-100">
              Order water, track delivery progress, and manage payments from one clean web app.
            </p>
            <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
              {['Local service', 'Order tracking', 'Secure payments'].map((item) => (
                <div key={item} className="rounded-lg border border-white/15 bg-white/10 px-3 py-3 text-xs font-bold uppercase tracking-[0.12em] text-white backdrop-blur">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="flex items-center justify-center p-5 sm:p-8 lg:p-10">
          <div className="w-full max-w-md">
            <div className="mb-8 lg:hidden">
              <BrandLogo size="lg" />
              <div className="mt-6 h-40 overflow-hidden rounded-2xl bg-navy-950">
                <img
                  src="/brand/waterdrops-poster.png"
                  alt=""
                  className="h-full w-full object-cover opacity-90"
                  style={{ objectPosition: '76% 4%' }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-water-100 bg-white/95 p-6 shadow-card sm:p-8">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
