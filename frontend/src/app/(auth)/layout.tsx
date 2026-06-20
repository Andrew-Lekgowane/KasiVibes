import React from 'react'
import Link from 'next/link'
import { BrandLogo } from '@/components/brand/BrandLogo'
import { AuthTrustPanel } from '@/components/auth/AuthTrustPanel'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-water-surface p-2 text-navy-950 sm:p-4">
      <div className="mx-auto grid min-h-[calc(100vh-1rem)] w-full max-w-5xl overflow-hidden rounded-3xl border border-white/70 bg-white shadow-card sm:min-h-[calc(100vh-2rem)] lg:grid-cols-[0.92fr_1fr]">
        <section className="relative hidden overflow-hidden bg-navy-950 lg:block">
          <div
            className="absolute inset-0 bg-[url('/brand/waterdrops-poster.png')] bg-no-repeat opacity-55"
            style={{ backgroundPosition: '78% 0%', backgroundSize: '155% auto' }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-navy-950 via-navy-950/88 to-water-700/40" />
          <AuthTrustPanel />
        </section>

        <div className="flex items-center justify-center p-4 sm:p-6 lg:p-7">
          <div className="w-full max-w-md">
            <div className="mb-5 lg:hidden">
              <div className="flex items-center justify-between gap-3">
                <BrandLogo size="md" />
                <Link
                  href="/website"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-water-100 bg-white px-3 py-2 text-xs font-bold text-water-700 shadow-sm hover:bg-water-50"
                >
                  Visit website
                </Link>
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
