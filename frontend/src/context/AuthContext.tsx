'use client'

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react'
import { useRouter } from 'next/navigation'
import { authApi, getErrorMessage } from '@/lib/api'
import { clearAuth, getStoredToken, getStoredUser, redirectByRole, saveAuth } from '@/lib/auth'
import { unsubscribeCurrentPushSubscription } from '@/lib/pushNotifications'
import type { User } from '@/lib/types'

// ─── Context shape ───────────────────────────────────────────────────────────

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  login: (identifier: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshUser: () => Promise<User | null>
  setUser: (user: User) => void
}

// ─── Context + Provider ──────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null)

function isUnauthorizedError(error: unknown): boolean {
  return Boolean(
    error
      && typeof error === 'object'
      && 'response' in error
      && (error as { response?: { status?: number } }).response?.status === 401
  )
}

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const router = useRouter()

  const [user,    setUserState] = useState<User | null>(null)
  const [token,   setToken]     = useState<string | null>(null)
  const [loading, setLoading]   = useState<boolean>(true)

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const storedToken = getStoredToken()

    if (!storedToken) {
      clearAuth()
      setToken(null)
      setUserState(null)
      return null
    }

    const freshUser = await authApi.me()
    saveAuth(storedToken, freshUser)
    setToken(storedToken)
    setUserState(freshUser)
    return freshUser
  }, [])

  // Hydrate from localStorage, then verify the user against the API so
  // server-side changes such as driver approval are reflected locally.
  useEffect(() => {
    let cancelled = false
    const storedToken = getStoredToken()
    const storedUser  = getStoredUser()

    if (!storedToken) {
      setLoading(false)
      return
    }

    setToken(storedToken)
    if (storedUser) setUserState(storedUser)

    refreshUser()
      .catch((err) => {
        if (!isUnauthorizedError(err)) return

        clearAuth()
        if (!cancelled) {
          setToken(null)
          setUserState(null)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => { cancelled = true }
  }, [refreshUser])

  useEffect(() => {
    function revalidateOnFocus(): void {
      if (!getStoredToken()) return
      void refreshUser().catch((err) => {
        if (!isUnauthorizedError(err)) return

        clearAuth()
        setToken(null)
        setUserState(null)
      })
    }

    window.addEventListener('focus', revalidateOnFocus)
    document.addEventListener('visibilitychange', revalidateOnFocus)

    return () => {
      window.removeEventListener('focus', revalidateOnFocus)
      document.removeEventListener('visibilitychange', revalidateOnFocus)
    }
  }, [refreshUser])

  const login = useCallback(
    async (identifier: string, password: string): Promise<void> => {
      const data = await authApi.login({ identifier, password })
      saveAuth(data.token, data.user)
      setToken(data.token)
      setUserState(data.user)
      router.push(redirectByRole(data.user))
    },
    [router]
  )

  const logout = useCallback(async (): Promise<void> => {
    try {
      await unsubscribeCurrentPushSubscription()
    } catch {
      // Ignore browser push cleanup errors — logout must continue
    }

    try {
      await authApi.logout()
    } catch {
      // Ignore API errors on logout — clear local state regardless
    } finally {
      clearAuth()
      setToken(null)
      setUserState(null)
      router.push('/login')
    }
  }, [router])

  const setUser = useCallback(
    (updated: User): void => {
      setUserState(updated)
      if (token) saveAuth(token, updated)
    },
    [token]
  )

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}

// ─── Hook ────────────────────────────────────────────────────────────────────

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>')
  return ctx
}
