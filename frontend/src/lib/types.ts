// ─── Primitives ──────────────────────────────────────────────────────────────

export type UserRole      = 'customer' | 'driver' | 'admin'
export type OrderStatus   = 'pending' | 'accepted' | 'in_progress' | 'delivered' | 'cancelled'
export type DeliveryType  = 'asap' | 'scheduled'

// ─── Domain models ───────────────────────────────────────────────────────────

export interface DriverProfile {
  readonly id: number
  readonly user_id: number
  vehicle_plate: string
  vehicle_capacity_liters: number
  is_approved: boolean
  current_lat: number | null
  current_lng: number | null
  /** Optional: driver-set price per volume tier. Keys are litre amounts as strings e.g. "1000" */
  delivery_prices: Record<string, number> | null
}

// ─── Pricing & Earnings ───────────────────────────────────────────────────────

export interface DriverPricing {
  prices: Record<string, number>
  volume_tiers: number[]
}

export interface EarningsBreakdownRow {
  quantity: number
  count: number
  unit_price: number
  subtotal: number
}

export interface DriverEarnings {
  has_pricing: boolean
  prices: Record<string, number>
  volume_tiers: number[]
  total_deliveries: number
  platform_fee_per_delivery: number
  platform_fee_owed: number
  /** null when driver has no pricing set */
  total_earnings: number | null
  /** null when driver has no pricing set */
  net_earnings: number | null
  breakdown: EarningsBreakdownRow[]
}

export interface DriverFeeRow {
  driver_id: number
  name: string
  email: string
  phone: string
  vehicle_plate: string
  total_deliveries: number
  /** Effective fee = custom_fee ?? global_fee */
  platform_fee_per_delivery: number
  has_custom_fee: boolean
  /** null means driver uses global fee */
  custom_fee: number | null
  total_fee_owed: number
}

export interface AdminDriverFees {
  drivers: DriverFeeRow[]
  global_fee: number
  total_outstanding: number
}

export interface PlatformSettings {
  platform_fee: number
}

export interface User {
  readonly id: number
  name: string
  email: string
  phone: string
  role: UserRole
  driver_profile?: DriverProfile
  readonly created_at?: string
  orders_as_customer?: Order[]
  orders_as_driver?: Order[]
}

export interface OrderStatusLog {
  readonly id: number
  readonly order_id: number
  status: OrderStatus
  changed_by: number
  note: string | null
  readonly created_at: string
  changedBy?: Pick<User, 'id' | 'name' | 'role'>
}

export interface Order {
  readonly id: number
  customer_id: number
  driver_id: number | null
  quantity_liters: number
  delivery_type: DeliveryType
  scheduled_at: string | null
  status: OrderStatus
  address: string
  lat: number
  lng: number
  notes: string | null
  readonly created_at: string
  readonly updated_at: string
  customer?: User
  driver?: User & { driver_profile?: DriverProfile }
  status_logs?: OrderStatusLog[]
}

// ─── API request payloads ────────────────────────────────────────────────────

export interface RegisterPayload {
  name: string
  email: string
  password: string
  password_confirmation: string
  phone: string
  role: 'customer' | 'driver'
  vehicle_plate?: string
  vehicle_capacity_liters?: number
}

export interface LoginPayload {
  email: string
  password: string
}

export interface CreateOrderPayload {
  quantity_liters: number
  delivery_type: DeliveryType
  scheduled_at?: string
  address: string
  lat: number
  lng: number
  notes?: string
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus
  note?: string
}

// ─── API response shapes ─────────────────────────────────────────────────────

export interface AuthResponse {
  user: User
  token: string
}

export interface PaginatedResponse<T> {
  data: T[]
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface AdminStats {
  total_orders: number
  pending_orders: number
  active_orders: number
  delivered_orders: number
  cancelled_orders: number
  total_customers: number
  total_drivers: number
  pending_drivers: number
}

export interface MessageResponse {
  message: string
}

// ─── Feedback ─────────────────────────────────────────────────────────────────

export type FeedbackType = 'feedback' | 'suggestion' | 'bug'

export interface Feedback {
  readonly id: number
  readonly user_id: number
  type: FeedbackType
  message: string
  is_read: boolean
  readonly created_at: string
  user?: Pick<User, 'id' | 'name' | 'email' | 'role'>
}

// ─── Support tickets ──────────────────────────────────────────────────────────

export type SupportStatus   = 'open' | 'in_progress' | 'resolved' | 'closed'
export type SupportPriority = 'low' | 'medium' | 'high'

export interface SupportTicket {
  readonly id: number
  readonly user_id: number
  subject: string
  message: string
  status: SupportStatus
  priority: SupportPriority
  admin_reply: string | null
  replied_by: number | null
  replied_at: string | null
  readonly created_at: string
  readonly updated_at: string
  user?: Pick<User, 'id' | 'name' | 'email' | 'role'>
  repliedBy?: Pick<User, 'id' | 'name'>
}

// ─── UI-layer helpers ─────────────────────────────────────────────────────────

export interface SelectOption {
  value: string | number
  label: string
}
