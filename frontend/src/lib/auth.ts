import type { User, UserRole } from './types'

const TOKEN_KEY = 'auth_token' as const
const USER_KEY  = 'auth_user'  as const

export function saveAuth(token: string, user: User): void {
  if (typeof window === 'undefined') return
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearAuth(): void {
  if (typeof window === 'undefined') return
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem(TOKEN_KEY)
}

export function getStoredUser(): User | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(USER_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as User
  } catch {
    return null
  }
}

export function isAuthenticated(): boolean {
  return !!getStoredToken()
}

const ROLE_ROUTES: Record<UserRole, string> = {
  admin:    '/admin/dashboard',
  driver:   '/driver/dashboard',
  customer: '/customer/dashboard',
}

export function redirectByRole(role: UserRole): string {
  return ROLE_ROUTES[role] ?? '/login'
}
