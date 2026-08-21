'use client'

import React, { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { PageLoader } from '@/components/ui/LoadingSpinner'
import { useAuth } from '@/context/AuthContext'

export default function SupplierLayout({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && (!user || user.role !== 'supplier')) router.replace('/login')
  }, [loading, router, user])

  if (loading || !user || user.role !== 'supplier') return <PageLoader />

  return <>{children}</>
}
