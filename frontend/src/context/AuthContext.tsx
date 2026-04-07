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
import type { User } from '@/lib/types'

// ─── Context shape ───────────────────────────────────────────────────────────

interface AuthContextValue {
  user: User | null
  token: string | null
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  setUser: (user: User) => void
}

// ─── Context + Provider ──────────────────────────────────────────────────────

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const router = useRouter()

  const [user,    setUserState] = useState<User | null>(null)
  const [token,   setToken]     = useState<string | null>(null)
  const [loading, setLoading]   = useState<boolean>(true)

  // Hydrate from localStorage on first mount
  useEffect(() => {
    const storedToken = getStoredToken()
    const storedUser  = getStoredUser()

    if (storedToken && storedUser) {
      setToken(storedToken)
      setUserState(storedUser)
    }

    setLoading(false)
  }, [])

  const login = useCallback(
    async (email: string, password: string): Promise<void> => {
      const data = await authApi.login({ email, password })
      saveAuth(data.token, data.user)
      setToken(data.token)
      setUserState(data.user)
      router.push(redirectByRole(data.user.role))
    },
    [router]
  )

  const logout = useCallback(async (): Promise<void> => {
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
    <AuthContext.Provider value={{ user, token, loading, login, logout, setUser }}>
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
