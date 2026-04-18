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
}

// ─── Pricing & Earnings ───────────────────────────────────────────────────────

export interface EarningsBreakdownRow {
  quantity: number
  count: number
  unit_price: number
  subtotal: number
}

export interface DriverEarnings {
  prices: Record<string, number>
  volume_tiers: number[]
  commission_percent: number
  total_deliveries: number
  platform_fee_owed: number
  total_earnings: number
  net_earnings: number
  breakdown: EarningsBreakdownRow[]
}

export interface DriverFeeRow {
  driver_id: number
  name: string
  email: string
  phone: string
  vehicle_plate: string
  total_deliveries: number
  total_gross: number
  total_fee_owed: number
}

export interface AdminDriverFees {
  drivers: DriverFeeRow[]
  commission_percent: number
  total_outstanding: number
}

export interface PlatformSettings {
  delivery_prices: Record<string, number>
  volume_tiers: number[]
  commission_percent: number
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
  price: number | null
  platform_fee: number | null
  readonly created_at: string
  readonly updated_at: string
  customer?: User
  driver?: User & { driver_profile?: DriverProfile }
  status_logs?: OrderStatusLog[]
}

export interface PublicPricing {
  prices: Record<string, number>
  tiers: number[]
  commission_percent: number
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
