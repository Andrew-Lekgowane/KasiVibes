import type { User } from './types'

export const ADMIN_PERMISSIONS = {
  VIEW_DASHBOARD: 'view dashboard',
  VIEW_USERS: 'view users',
  MANAGE_USERS: 'manage users',
  MANAGE_ADMINS: 'manage admins',
  VIEW_AUDIT_LOGS: 'view audit logs',
  VIEW_ORDERS: 'view orders',
  MANAGE_ORDERS: 'manage orders',
  MANAGE_DRIVERS: 'manage drivers',
  VIEW_FEES: 'view fees',
  MANAGE_PAYMENTS: 'manage payments',
  MANAGE_SETTINGS: 'manage settings',
  MANAGE_FEEDBACK: 'manage feedback',
  MANAGE_SUPPORT: 'manage support',
  MANAGE_MARKETPLACE: 'manage marketplace',
  MODERATE_REVIEWS: 'moderate marketplace reviews',
  MANAGE_PURIFIED_WATER_PRODUCTS: 'manage purified water products',
} as const

export function adminCan(user: User | null, permission: string): boolean {
  if (!user || user.role !== 'admin') return false
  if (user.admin_type === 'Super Admin') return true

  return Boolean(user.permissions?.includes(permission))
}
