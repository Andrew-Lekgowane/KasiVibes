import type { User, UserRole } from './types'
import { ADMIN_PERMISSIONS, adminCan } from './permissions'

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
  supplier: '/supplier/dashboard',
  driver:   '/driver/dashboard',
  customer: '/customer/dashboard',
}

const ADMIN_PERMISSION_ROUTES: Array<{ permission: string; href: string }> = [
  { permission: ADMIN_PERMISSIONS.VIEW_DASHBOARD, href: '/admin/dashboard' },
  { permission: ADMIN_PERMISSIONS.VIEW_USERS, href: '/admin/users' },
  { permission: ADMIN_PERMISSIONS.VIEW_ORDERS, href: '/admin/orders' },
  { permission: ADMIN_PERMISSIONS.MANAGE_DRIVERS, href: '/admin/drivers' },
  { permission: ADMIN_PERMISSIONS.VIEW_FEES, href: '/admin/fees' },
  { permission: ADMIN_PERMISSIONS.MANAGE_PAYMENTS, href: '/admin/payments' },
  { permission: ADMIN_PERMISSIONS.MANAGE_SETTINGS, href: '/admin/pricing' },
  { permission: ADMIN_PERMISSIONS.MANAGE_MARKETPLACE, href: '/admin/marketplace' },
  { permission: ADMIN_PERMISSIONS.MANAGE_FEEDBACK, href: '/admin/feedback' },
  { permission: ADMIN_PERMISSIONS.MANAGE_SUPPORT, href: '/admin/support' },
  { permission: ADMIN_PERMISSIONS.MANAGE_ADMINS, href: '/admin/access' },
  { permission: ADMIN_PERMISSIONS.VIEW_AUDIT_LOGS, href: '/admin/audit-logs' },
]

export function redirectByRole(userOrRole: UserRole | User): string {
  const role = typeof userOrRole === 'string' ? userOrRole : userOrRole.role

  if (typeof userOrRole !== 'string' && role === 'admin') {
    return ADMIN_PERMISSION_ROUTES.find((route) => adminCan(userOrRole, route.permission))?.href
      ?? ROLE_ROUTES.admin
  }

  return ROLE_ROUTES[role] ?? '/login'
}
