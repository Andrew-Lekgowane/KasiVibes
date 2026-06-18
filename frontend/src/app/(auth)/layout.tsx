import React from 'react'
import { BrandLogo } from '@/components/brand/BrandLogo'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-water-surface p-2 text-navy-950 sm:p-4">
      <div className="mx-auto grid min-h-[calc(100vh-1rem)] w-full max-w-5xl overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card sm:min-h-[calc(100vh-2rem)] lg:grid-cols-[1fr_0.92fr]">
        <section className="relative hidden overflow-hidden bg-navy-950 lg:block">
          <div
            className="absolute inset-0 bg-[url('/brand/waterdrops-poster.png')] bg-no-repeat opacity-90"
            style={{ backgroundPosition: '82% 0%', backgroundSize: '195% auto' }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-navy-950/95 via-navy-900/70 to-water-500/10" />
          <div className="absolute inset-x-8 top-8">
            <BrandLogo inverse size="md" />
          </div>
          <div className="absolute inset-x-7 bottom-7">
            <p className="mb-4 inline-flex water-brush px-4 py-2 text-xs font-black uppercase tracking-[0.16em] text-white">
              Fresh Water. Fast Delivery.
            </p>
            <h2 className="max-w-xl text-4xl font-black leading-[0.95] tracking-normal text-white xl:text-5xl">
              WaterDrops is live.
            </h2>
            <p className="mt-3 max-w-md text-sm font-medium leading-6 text-water-100">
              Order water, track delivery progress, and manage payments from one clean web app.
            </p>
            <div className="mt-6 grid max-w-md grid-cols-3 gap-2">
              {['Local service', 'Order tracking', 'Secure payments'].map((item) => (
                <div key={item} className="rounded-lg border border-white/15 bg-white/10 px-2.5 py-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-white backdrop-blur">
                  {item}
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="flex items-center justify-center p-4 sm:p-6 lg:p-8">
          <div className="w-full max-w-md">
            <div className="mb-5 lg:hidden">
              <BrandLogo size="md" />
              <div className="mt-4 h-24 overflow-hidden rounded-2xl bg-navy-950 sm:h-32">
                <img
                  src="/brand/waterdrops-poster.png"
                  alt=""
                  className="h-full w-full object-cover opacity-90"
                  style={{ objectPosition: '76% 4%' }}
                />
              </div>
            </div>
            <div className="rounded-2xl border border-water-100 bg-white/95 p-5 shadow-card sm:p-6">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
