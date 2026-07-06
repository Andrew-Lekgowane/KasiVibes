'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { DriverLocationReporter } from '@/components/tracking/DriverLocationReporter'

export default function DriverLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && (!user || user.role !== 'driver')) {
      router.replace('/login')
    }
  }, [user, loading, router])

  if (loading || !user) return <PageLoader />

  return (
    <>
      <DriverLocationReporter />
      {children}
    </>
  )
}
