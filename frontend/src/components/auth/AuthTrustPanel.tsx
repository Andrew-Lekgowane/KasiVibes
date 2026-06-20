'use client'

import React from 'react'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { BrandLogo } from '@/components/brand/BrandLogo'

export function AuthTrustPanel(): React.JSX.Element {
  return (
    <div className="relative z-10 flex h-full flex-col justify-between p-8">
      <BrandLogo inverse size="md" />

      <Link
        href="/website"
        className="inline-flex w-fit items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/15"
      >
        <ExternalLink className="h-4 w-4" />
        Visit website
      </Link>
    </div>
  )
}
