import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { AuthTrustPanel } from '@/components/auth/AuthTrustPanel'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-water-surface p-2 text-navy-950 sm:p-4">
      <div className="mx-auto grid min-h-[calc(100vh-1rem)] w-full max-w-5xl overflow-hidden rounded-xl border border-white/70 bg-white/60 shadow-card backdrop-blur-xl sm:min-h-[calc(100vh-2rem)] lg:grid-cols-[0.92fr_1fr]">
        <section className="relative hidden overflow-hidden bg-navy-950 lg:block">
          <Image
            src="/images/kasivibes-marketplace-hero.png"
            alt="A local store handing a KasiVibes marketplace order to a delivery driver"
            fill
            priority
            sizes="(min-width: 1024px) 46vw, 0px"
            className="object-cover object-[68%_center]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,12,24,0.86)_0%,rgba(7,12,24,0.62)_42%,rgba(7,12,24,0.94)_100%)]" />
          <AuthTrustPanel />
        </section>

        <div className="flex items-center justify-center p-4 sm:p-6 lg:p-7">
          <div className="w-full max-w-md">
            <div className="mb-5 lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo size="md" />
                <Link
                  href="/website"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/70 bg-white/75 px-3 py-2 text-xs font-bold text-water-700 shadow-sm backdrop-blur hover:bg-white"
                >
                  Visit website
                </Link>
              </div>
            </div>
            <div className="glass-panel vibe-rise rounded-lg p-5 sm:p-6">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
