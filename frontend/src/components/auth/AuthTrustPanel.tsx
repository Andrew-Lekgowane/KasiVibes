'use client'

import React from 'react'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'

export function AuthTrustPanel(): React.JSX.Element {
  return (
    <div className="relative z-10 flex h-full flex-col justify-between p-8">
      <BrandLogo inverse size="md" />

      <div className="space-y-5">
        <div className="vibe-rise rounded-lg border border-white/25 bg-navy-950/72 p-5 text-white shadow-card backdrop-blur-xl">
          <p className="text-xs font-black uppercase tracking-[0.18em] text-sun-100">Marketplace flow</p>
          <h2 className="mt-3 text-3xl font-black leading-tight">Local suppliers, drivers, and customers in sync.</h2>
          <div className="mt-5 grid gap-2">
            {['Browse essentials', 'Match a nearby supplier', 'Track the delivery'].map((item, index) => (
              <div key={item} className="flex items-center gap-3 rounded-lg border border-white/25 bg-black/25 px-3 py-2 text-sm font-bold text-white backdrop-blur">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-white/20 text-xs text-white">0{index + 1}</span>
                {item}
              </div>
            ))}
          </div>
        </div>

        <Link
          href="/website"
          className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/35 bg-navy-950/75 px-4 py-2.5 text-sm font-bold text-white shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:bg-navy-900"
        >
          <ExternalLink className="h-4 w-4" />
          Visit website
        </Link>
      </div>
    </div>
  )
}
