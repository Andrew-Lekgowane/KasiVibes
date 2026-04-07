'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { adminApi, getErrorMessage } from '@/lib/api'
import type { AdminStats } from '@/lib/types'

interface AdminStatsHookResult {
  stats: AdminStats | null
  loading: boolean
  refresh: () => void
}

export function useAdminStats(): AdminStatsHookResult {
  const [stats,   setStats]   = useState<AdminStats | null>(null)
  const [loading, setLoading] = useState<boolean>(true)

  function fetch(): void {
    setLoading(true)
    adminApi
      .stats()
      .then(setStats)
      .catch((err: unknown) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false))
  }

  useEffect(() => { fetch() }, [])

  return { stats, loading, refresh: fetch }
}
