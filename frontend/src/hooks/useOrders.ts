'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { driverApi, getErrorMessage, orderApi } from '@/lib/api'
import type { Order, PaginatedResponse } from '@/lib/types'

// ─── Shared hook result shapes ───────────────────────────────────────────────

interface PaginatedHookResult {
  data: PaginatedResponse<Order> | null
  loading: boolean
  page: number
  setPage: (page: number) => void
  refresh: () => void
}

// ─── Customer: own orders ────────────────────────────────────────────────────

export function useMyOrders(): PaginatedHookResult {
  const [data,    setData]    = useState<PaginatedResponse<Order> | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [page,    setPage]    = useState<number>(1)

  const fetch = useCallback(async (p: number): Promise<void> => {
    setLoading(true)
    try {
      const result = await orderApi.myOrders(p)
      setData(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { void fetch(page) }, [page, fetch])

  return { data, loading, page, setPage, refresh: () => fetch(page) }
}

// ─── Driver: available (pending) orders ──────────────────────────────────────

export function useAvailableOrders(enabled = true): PaginatedHookResult {
  const [data,    setData]    = useState<PaginatedResponse<Order> | null>(null)
  const [loading, setLoading] = useState<boolean>(enabled)
  const [page,    setPage]    = useState<number>(1)

  const fetch = useCallback(async (p: number): Promise<void> => {
    if (!enabled) {
      setData(null)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const result = await driverApi.availableOrders(p)
      setData(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [enabled])

  useEffect(() => { void fetch(page) }, [page, fetch])

  return { data, loading, page, setPage, refresh: () => fetch(page) }
}

// ─── Driver: own accepted/active orders ──────────────────────────────────────

export function useDriverOrders(enabled = true): PaginatedHookResult {
  const [data,    setData]    = useState<PaginatedResponse<Order> | null>(null)
  const [loading, setLoading] = useState<boolean>(enabled)
  const [page,    setPage]    = useState<number>(1)

  const fetch = useCallback(async (p: number): Promise<void> => {
    if (!enabled) {
      setData(null)
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const result = await driverApi.myOrders(p)
      setData(result)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [enabled])

  useEffect(() => { void fetch(page) }, [page, fetch])

  return { data, loading, page, setPage, refresh: () => fetch(page) }
}
