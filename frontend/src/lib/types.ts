// ─── Primitives ──────────────────────────────────────────────────────────────

export type UserRole      = 'customer' | 'supplier' | 'driver' | 'admin'
export type OrderStatus = 'pending' | 'accepted' | 'preparing' | 'ready' | 'in_progress' | 'delivered' | 'cancelled'
export type DeliveryType  = 'asap' | 'scheduled'
export type CustomerPaymentMethod = 'pay_on_delivery' | 'payfast'
export type WaterType = 'clean_drinkable_water' | 'purified_water'

// ─── Domain models ───────────────────────────────────────────────────────────

export interface DriverProfile {
  readonly id: number
  readonly user_id: number
  driver_number?: string | null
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
  // Gross commission accrued across all delivered orders
  platform_fee_owed: number
  // Sync with DriverPayment — optional because older API builds won't send them
  platform_fee_paid?: number         // admin-confirmed payments
  platform_fee_pending?: number      // submitted, awaiting admin review
  platform_fee_outstanding?: number  // owed - paid (still payable)
  payment_threshold?: number
  threshold_percent?: number
  payment_warning_level?: 'none' | 'near_limit' | 'blocked'
  payment_warning_message?: string | null
  is_payment_blocked?: boolean
  all_settled?: boolean              // true when outstanding <= 0 and owed > 0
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
  total_fee_paid: number
  total_fee_pending: number
  total_fee_outstanding: number
  payment_threshold: number
  threshold_percent: number
  is_payment_blocked: boolean
}

export interface PriceListPrice {
  readonly id: number | null
  readonly price_list_category_id?: number
  quantity: string
  quantity_liters: number | null
  price: number
}

export interface PriceListCategory {
  readonly id: number | null
  name: string
  prices: PriceListPrice[]
}

export interface PurifiedWaterSupplier {
  readonly id: number
  supplier_name: string
  logo_path?: string | null
  logo_url?: string | null
  description?: string | null
  contact_number?: string | null
  email?: string | null
  physical_address?: string | null
  is_active: boolean
  products_count?: number | null
  active_products_count?: number | null
  readonly created_at?: string
  readonly updated_at?: string
}

export interface PurifiedWaterProduct {
  readonly id: number
  supplier_id?: number | null
  supplier?: Pick<PurifiedWaterSupplier, 'id' | 'supplier_name' | 'logo_url' | 'is_active'> | null
  supplier_name?: string | null
  brand_name: string
  product_name?: string | null
  water_size: string
  selling_price: number | string
  image_path?: string | null
  image_url?: string | null
  is_active: boolean
  display_order?: number | null
  readonly created_at?: string
  readonly updated_at?: string
}

export interface AdminDriverFees {
  drivers: DriverFeeRow[]
  commission_percent: number
  total_owed: number
  total_paid: number
  total_pending: number
  total_outstanding: number
}

export interface PlatformSettings {
  delivery_prices: Record<string, number>
  volume_tiers: number[]
  price_list_categories: PriceListCategory[]
  commission_percent: number
  payfast_enabled: boolean
  payfast_disabled_message: string
  customer_payfast_enabled: boolean
  customer_payfast_disabled_message: string
}

export interface SavedLocation {
  id: string
  name: string
  latitude: number
  longitude: number
}

export interface User {
  readonly id: number
  name: string
  email: string
  phone: string
  role: UserRole
  customer_number?: string | null
  admin_type?: string | null
  admin_type_id?: number | null
  permissions?: string[]
  driver_profile?: DriverProfile
  default_location_name?: string | null
  default_latitude?: number | null
  default_longitude?: number | null
  saved_locations?: SavedLocation[]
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

export interface OrderItem {
  item_type?: WaterType
  price_id?: number
  price_list_category_id?: number
  price_list_category_name?: string
  purified_water_product_id?: number
  supplier_id?: number
  supplier_name?: string
  brand_name?: string
  product_name?: string
  water_size?: string
  quantity_label?: string
  quantity?: number
  unit_price?: number
  quantity_liters: number | null
  price: number
}

export interface Order {
  readonly id: number
  customer_id: number
  price_list_category_id?: number | null
  price_list_category_name?: string | null
  driver_id: number | null
  water_type?: WaterType
  quantity_liters: number
  delivery_type: DeliveryType
  scheduled_at: string | null
  status: OrderStatus
  address?: string | null
  lat: number | null
  lng: number | null
  notes: string | null
  price: number | null
  platform_fee: number | null
  payment_method?: CustomerPaymentMethod
  payment_status?: 'unpaid' | 'pending' | 'paid' | 'failed'
  payment_reference?: string | null
  payment_provider_reference?: string | null
  paid_at?: string | null
  customer_delivery_confirmed_at?: string | null
  driver_delivery_confirmed_at?: string | null
  items: OrderItem[] | null
  navigation_url?: string | null
  readonly created_at: string
  readonly updated_at: string
  customer?: User
  driver?: User & { driver_profile?: DriverProfile }
  status_logs?: OrderStatusLog[]
}

export interface PublicPricing {
  prices: Record<string, number>
  tiers: number[]
  price_list_categories: PriceListCategory[]
  purified_water_suppliers: PurifiedWaterSupplier[]
  purified_water_products: PurifiedWaterProduct[]
  commission_percent: number
  customer_payfast_enabled: boolean
  customer_payfast_disabled_message: string
}

// ─── Marketplace ─────────────────────────────────────────────────────────────

export type ListingStatus = 'draft' | 'pending' | 'active' | 'inactive' | 'suspended'
export type FulfillmentMethod = 'supplier_delivery' | 'request_driver'

export interface MarketplaceCategory {
  readonly id: number
  name: string
  slug: string
  description?: string | null
  image_url?: string | null
  is_active: boolean
  sort_order: number
  products_count?: number
}

export interface MarketplaceSupplier {
  readonly id: number
  business_name: string
  slug: string
  logo_url?: string | null
  banner_url?: string | null
  description?: string | null
  email?: string | null
  phone?: string | null
  address?: string | null
  delivery_areas: string[]
  business_hours: Record<string, string>
  status: ListingStatus
  rating_average: number
  rating_count: number
  store?: MarketplaceStore
  products_count?: number
  readonly created_at?: string
  readonly updated_at?: string
}

export interface MarketplaceStore {
  readonly id: number
  supplier_id: number
  name: string
  slug: string
  description?: string | null
  logo_url?: string | null
  banner_url?: string | null
  address?: string | null
  latitude?: number | null
  longitude?: number | null
  delivery_radius_km: number
  status: ListingStatus
  rating_average: number
  rating_count: number
  supplier?: MarketplaceSupplier
  products_count?: number
}

export interface MarketplaceProductImage {
  readonly id: number
  product_id: number
  image_url: string
  alt_text?: string | null
  sort_order: number
}

export interface MarketplaceProduct {
  readonly id: number
  supplier_id: number
  store_id: number
  category_id: number
  name: string
  slug: string
  description?: string | null
  image_url?: string | null
  images: MarketplaceProductImage[]
  price: number
  stock: number
  weight?: number | null
  unit: string
  sku: string
  status: ListingStatus
  is_featured: boolean
  rating_average: number
  rating_count: number
  category?: MarketplaceCategory
  store?: MarketplaceStore
  supplier?: MarketplaceSupplier
}

export interface MarketplaceOrderItem {
  readonly id: number
  product_id: number
  product_name: string
  sku?: string | null
  quantity: number
  unit_price: number
  subtotal: number
  metadata?: {
    unit?: string
    category?: string
    image_url?: string | null
  } | null
  product?: MarketplaceProduct
}

export interface MarketplaceOrder {
  readonly id: number
  customer_id: number
  supplier_id: number
  store_id: number
  checkout_reference?: string | null
  stock_restored_at?: string | null
  driver_id?: number | null
  status: OrderStatus
  delivery_type: DeliveryType
  fulfillment_method: FulfillmentMethod
  scheduled_at?: string | null
  delivery_address: string
  latitude?: number | null
  longitude?: number | null
  notes?: string | null
  subtotal: number
  delivery_fee: number
  platform_commission: number
  tax_total: number
  discount_total: number
  total: number
  payment_method: CustomerPaymentMethod
  payment_status: 'unpaid' | 'pending' | 'paid' | 'failed'
  items: MarketplaceOrderItem[]
  store?: MarketplaceStore
  supplier?: MarketplaceSupplier
  driver?: User | null
  customer?: Pick<User, 'id' | 'name' | 'phone'>
  readonly created_at: string
  readonly updated_at: string
}

export interface MarketplaceCheckoutResult {
  checkout_reference: string
  order_count: number
  supplier_count: number
  subtotal: number
  total: number
  orders: MarketplaceOrder[]
}

export interface ResourceCollection<T> {
  data: T[]
  links?: {
    first?: string | null
    last?: string | null
    prev?: string | null
    next?: string | null
  }
  meta?: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export interface MarketplaceProductFilters {
  search?: string
  category?: string
  category_id?: number
  store_id?: number
  supplier_id?: number
  featured?: boolean
  page?: number
  per_page?: number
}

export interface CreateMarketplaceOrderPayload {
  items: Array<{ product_id: number; quantity: number }>
  delivery_type: DeliveryType
  fulfillment_method: FulfillmentMethod
  scheduled_at?: string
  address: string
  lat: number
  lng: number
  notes?: string
  payment_method?: CustomerPaymentMethod
}

export interface AppNotificationData {
  type: string
  title?: string
  body?: string
  url?: string
  order_id?: number
  customer_id?: number
  created_at?: string | null
  [key: string]: unknown
}

export interface AppNotification {
  readonly id: string
  type: string
  notifiable_type: string
  notifiable_id: number
  data: AppNotificationData
  read_at: string | null
  readonly created_at: string
  readonly updated_at: string
}

export interface PushPublicKeyResponse {
  configured: boolean
  public_key: string | null
}

export interface PushDiagnosticsResponse {
  user_id: number
  user_role: UserRole
  admin_type?: string | null
  tables: {
    notifications: boolean
    push_subscriptions: boolean
  }
  vapid: {
    configured: boolean
    has_public_key: boolean
    has_private_key: boolean
    has_subject: boolean
    subject?: string | null
  }
  active_subscriptions: number
  order_created_admin_types: string[]
}

export interface PushSubscriptionPayload {
  endpoint: string
  expirationTime?: number | null
  keys: { p256dh: string; auth: string }
  contentEncoding?: string
}

export interface TrackingPoint {
  latitude: number | null
  longitude: number | null
  updated_at?: string | null
  is_stale?: boolean
  address?: string | null
}

export interface TrackingEstimate {
  seconds: number
  minutes: number
  text: string
  source: 'osrm' | 'fallback' | string
}

export interface TrackingDistance {
  meters: number
  kilometers: number
  text: string
  source: 'osrm' | 'fallback' | string
}

export interface OrderTrackingResponse {
  order_id: number
  status: OrderStatus
  is_tracking_active: boolean
  next_refresh_seconds: number
  driver: Pick<User, 'id' | 'name' | 'phone'> | null
  driver_location: TrackingPoint | null
  customer_location: TrackingPoint
  eta: TrackingEstimate | null
  distance: TrackingDistance | null
}

export interface UpdateDriverLocationPayload {
  order_id: number
  latitude: number
  longitude: number
}

// ─── API request payloads ────────────────────────────────────────────────────

export interface RegisterPayload {
  name: string
  email?: string
  password: string
  password_confirmation: string
  phone: string
  role: 'customer' | 'driver' | 'supplier'
  default_location_name?: string
  vehicle_plate?: string
  vehicle_capacity_liters?: number
  business_name?: string
  business_description?: string
  business_address?: string
  store_name?: string
}

export interface LoginPayload {
  identifier: string
  password: string
}

export interface ForgotPasswordPayload {
  identifier: string
  last_order_amount?: string
  last_order_date?: string
  last_order_liters?: string
}

export interface RecoveryAccountPayload {
  identifier: string
}

export interface RecoveryAccountResponse {
  account_type: 'customer' | 'driver'
  message: string
}

export interface ForgotPasswordResponse {
  message: string
  reset_url?: string
}

export interface ResetPasswordPayload {
  identifier: string
  token: string
  password: string
  password_confirmation: string
}

export interface UpdateProfilePayload {
  name: string
  email?: string
  phone?: string | null
  default_location_name?: string | null
  vehicle_plate?: string
  vehicle_capacity_liters?: number
}

export interface CreateOrderPayload {
  water_type?: WaterType
  price_list_category_id?: number
  items?: Array<{ price_id: number }>
  purified_items?: Array<{ purified_water_product_id: number; quantity: number }>
  delivery_type: DeliveryType
  payment_method?: CustomerPaymentMethod
  scheduled_at?: string
  address: string
  lat?: number
  lng?: number
  notes?: string
  save_location?: boolean
  location_name?: string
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
  total_suppliers?: number
  total_stores?: number
  total_products?: number
}

export interface MessageResponse {
  message: string
}

// ─── Admin access control ────────────────────────────────────────────────────

export interface AdminPermission {
  name: string
  label: string
  group: string
}

export interface AdminType {
  id: number
  name: string
  permissions: string[]
  permissions_count: number
  is_super: boolean
  is_locked: boolean
  admins_count: number
}

export interface AdminAccessSnapshot {
  permissions: AdminPermission[]
  admin_types: AdminType[]
  admins: User[]
}

export interface AuditLog {
  readonly id: number
  actor_id: number | null
  actor_name: string | null
  actor_email: string | null
  actor_admin_type: string | null
  action: string
  target_type: string | null
  target_id: number | null
  target_label: string | null
  description: string
  metadata: Record<string, unknown> | null
  readonly created_at: string
  readonly updated_at: string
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

// ─── Driver payments ──────────────────────────────────────────────────────────

export type PaymentStatus = 'pending' | 'confirmed' | 'rejected'

export interface DriverPayment {
  readonly id: number
  driver_id: number
  amount: number
  payment_method?: 'manual' | 'payfast'
  external_reference?: string | null
  provider_reference?: string | null
  status: PaymentStatus
  proof_file: string | null
  proof_file_url?: string | null
  proof_file_type: string | null
  driver_note: string | null
  admin_note: string | null
  reviewed_by: number | null
  reviewed_at: string | null
  readonly created_at: string
  readonly updated_at: string
  driver?: Pick<User, 'id' | 'name' | 'email'>
}

export interface PayfastStatus {
  enabled: boolean
  message: string
  sandbox: boolean
  configured: boolean
}

export interface PayfastInitiation {
  action_url: string
  fields: Record<string, string>
  payment: DriverPayment
  message: string
}

export interface OrderPayfastInitiation {
  action_url: string
  fields: Record<string, string>
  order: Order
  message: string
}

export interface DriverPaymentStats {
  commission_percent: number
  total_deliveries: number
  cycle_deliveries: number
  cycle_owed: number
  total_owed: number
  total_confirmed_paid: number
  total_pending_amount: number
  balance_outstanding: number
  payment_threshold: number
  threshold_percent: number
  payment_warning_level: 'none' | 'near_limit' | 'blocked'
  payment_warning_message: string | null
  is_payment_blocked: boolean
  last_confirmed_at: string | null
  confirmed_count: number
  pending_count: number
  rejected_count: number
  total_submitted: number
  cooperation_score: number
  rating_label: string
  rating_stars: number
  latest_payment: DriverPayment | null
}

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
