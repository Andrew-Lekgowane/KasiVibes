import axios, { AxiosError, AxiosInstance } from 'axios'
import type {
  AdminDriverFees,
  AdminAccessSnapshot,
  AdminType,
  AdminStats,
  AuditLog,
  AuthResponse,
  CreateOrderPayload,
  DriverEarnings,
  DriverPayment,
  DriverPaymentStats,
  Feedback,
  FeedbackType,
  AppNotification,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  LoginPayload,
  MessageResponse,
  MarketplaceCategory,
  MarketplaceCheckoutResult,
  MarketplaceOrder,
  MarketplaceProduct,
  MarketplaceProductFilters,
  MarketplaceStore,
  MarketplaceSupplier,
  CreateMarketplaceOrderPayload,
  Order,
  OrderPayfastInitiation,
  OrderStatus,
  PaginatedResponse,
  PayfastInitiation,
  PayfastStatus,
  PlatformSettings,
  PurifiedWaterProduct,
  PurifiedWaterSupplier,
  PushPublicKeyResponse,
  PushDiagnosticsResponse,
  PushSubscriptionPayload,
  OrderTrackingResponse,
  PublicPricing,
  RecoveryAccountPayload,
  RecoveryAccountResponse,
  RegisterPayload,
  ResourceCollection,
  ResetPasswordPayload,
  SupportPriority,
  SupportTicket,
  UpdateDriverLocationPayload,
  UpdateOrderStatusPayload,
  UpdateProfilePayload,
  User,
  SavedLocation,
} from './types'

// ─── Axios instance ──────────────────────────────────────────────────────────

const api: AxiosInstance = axios.create({
  baseURL: `${process.env.NEXT_PUBLIC_API_URL}/api`,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Attach Bearer token on every request
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth_token')
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// Redirect to /login on 401
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('auth_token')
      localStorage.removeItem('auth_user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

const PUBLIC_PRICING_CACHE_MS = 5 * 60 * 1000
const PUBLIC_PRICING_CLIENT_HEADER = 'waterdrops-web'

let publicPricingCache: { data: PublicPricing; expiresAt: number } | null = null
let publicPricingRequest: Promise<PublicPricing> | null = null

function clearPublicPricingCache(): void {
  publicPricingCache = null
  publicPricingRequest = null
}

function emitDriverOrdersChanged(): void {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new Event('kasivibes:driver-orders-changed'))
}

function getPublicPricing(force = false): Promise<PublicPricing> {
  const now = Date.now()

  if (!force && publicPricingCache && publicPricingCache.expiresAt > now) {
    return Promise.resolve(publicPricingCache.data)
  }

  if (!force && publicPricingRequest) {
    return publicPricingRequest
  }

  publicPricingRequest = api
    .get<PublicPricing>('/pricing', {
      headers: {
        'X-WaterDrops-Client': PUBLIC_PRICING_CLIENT_HEADER,
      },
    })
    .then((r) => {
      publicPricingCache = {
        data: r.data,
        expiresAt: Date.now() + PUBLIC_PRICING_CACHE_MS,
      }
      return r.data
    })
    .finally(() => {
      publicPricingRequest = null
    })

  return publicPricingRequest
}

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: RegisterPayload): Promise<AuthResponse> =>
    api.post<AuthResponse>('/auth/register', data).then((r) => r.data),

  login: (data: LoginPayload): Promise<AuthResponse> =>
    api.post<AuthResponse>('/auth/login', data).then((r) => r.data),

  forgotPassword: (data: ForgotPasswordPayload): Promise<ForgotPasswordResponse> =>
    api.post<ForgotPasswordResponse>('/auth/forgot-password', data).then((r) => r.data),

  recoveryAccount: (data: RecoveryAccountPayload): Promise<RecoveryAccountResponse> =>
    api.post<RecoveryAccountResponse>('/auth/recovery-account', data).then((r) => r.data),

  resetPassword: (data: ResetPasswordPayload): Promise<MessageResponse> =>
    api.post<MessageResponse>('/auth/reset-password', data).then((r) => r.data),

  logout: (authToken?: string | null): Promise<MessageResponse> =>
    api.post<MessageResponse>(
      '/auth/logout',
      undefined,
      authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : undefined
    ).then((r) => r.data),

  me: (): Promise<User> =>
    api.get<User>('/auth/me').then((r) => r.data),

  updateProfile: (data: UpdateProfilePayload): Promise<User> =>
    api.patch<User>('/auth/profile', data).then((r) => r.data),

  updateLocations: (data: {
    default_latitude?: number | null
    default_longitude?: number | null
    saved_locations?: SavedLocation[]
  }): Promise<User> =>
    api.patch<User>('/auth/locations', data).then((r) => r.data),
}

// ─── Customer — Orders ───────────────────────────────────────────────────────

export const orderApi = {
  pricing: (force = false): Promise<PublicPricing> =>
    getPublicPricing(force),

  purifiedWaterSuppliers: (): Promise<PurifiedWaterSupplier[]> =>
    api
      .get<PurifiedWaterSupplier[]>('/purified-water-suppliers', {
        headers: {
          'X-WaterDrops-Client': PUBLIC_PRICING_CLIENT_HEADER,
        },
      })
      .then((r) => r.data),

  purifiedWaterProducts: (supplierId: number): Promise<PurifiedWaterProduct[]> =>
    api
      .get<PurifiedWaterProduct[]>('/purified-water-products', {
        params: { supplier_id: supplierId },
        headers: {
          'X-WaterDrops-Client': PUBLIC_PRICING_CLIENT_HEADER,
        },
      })
      .then((r) => r.data),

  create: (data: CreateOrderPayload): Promise<Order> =>
    api.post<Order>('/orders', data).then((r) => r.data),

  initiatePayfastPayment: (orderId: number): Promise<OrderPayfastInitiation> =>
    api.post<OrderPayfastInitiation>(`/orders/${orderId}/payfast/initiate`).then((r) => r.data),

  myOrders: (page = 1): Promise<PaginatedResponse<Order>> =>
    api.get<PaginatedResponse<Order>>('/orders/my', { params: { page } }).then((r) => r.data),

  getById: (id: number): Promise<Order> =>
    api.get<Order>(`/orders/${id}`).then((r) => r.data),

  tracking: (orderId: number): Promise<OrderTrackingResponse> =>
    api.get<OrderTrackingResponse>(`/orders/${orderId}/tracking`).then((r) => r.data),

  cancel: (orderId: number): Promise<Order> =>
    api.post<Order>(`/orders/${orderId}/cancel`).then((r) => r.data),

  confirmDelivery: (orderId: number): Promise<Order> =>
    api.post<Order>(`/orders/${orderId}/confirm-delivery`).then((r) => r.data),
}

// ─── Marketplace ─────────────────────────────────────────────────────────────

export const marketplaceApi = {
  categories: (): Promise<MarketplaceCategory[]> =>
    api
      .get<{ data: MarketplaceCategory[] }>('/marketplace/categories')
      .then((r) => r.data.data),

  products: (params: MarketplaceProductFilters = {}): Promise<ResourceCollection<MarketplaceProduct>> =>
    api
      .get<ResourceCollection<MarketplaceProduct>>('/marketplace/products', { params })
      .then((r) => r.data),

  stores: (params: { search?: string; page?: number; per_page?: number } = {}): Promise<ResourceCollection<MarketplaceStore>> =>
    api
      .get<ResourceCollection<MarketplaceStore>>('/marketplace/stores', { params })
      .then((r) => r.data),

  suppliers: (params: { search?: string; category?: string; category_id?: number; page?: number; per_page?: number } = {}): Promise<ResourceCollection<MarketplaceSupplier>> =>
    api
      .get<ResourceCollection<MarketplaceSupplier>>('/marketplace/suppliers', { params })
      .then((r) => r.data),

  createOrder: (payload: CreateMarketplaceOrderPayload): Promise<MarketplaceCheckoutResult> =>
    api
      .post<{ data: MarketplaceCheckoutResult }>('/marketplace/orders', payload)
      .then((r) => r.data.data),

  myOrders: (page = 1): Promise<ResourceCollection<MarketplaceOrder>> =>
    api
      .get<ResourceCollection<MarketplaceOrder>>('/marketplace/orders/my', { params: { page } })
      .then((r) => r.data),
}

export const supplierMarketplaceApi = {
  profile: (): Promise<MarketplaceSupplier> =>
    api.get<{ data: MarketplaceSupplier }>('/supplier/profile').then((r) => r.data.data),

  products: (page = 1): Promise<ResourceCollection<MarketplaceProduct>> =>
    api
      .get<ResourceCollection<MarketplaceProduct>>('/supplier/products', { params: { page, per_page: 50 } })
      .then((r) => r.data),

  updateProfile: (payload: {
    business_name?: string
    description?: string | null
    email?: string | null
    phone?: string | null
    address?: string | null
    delivery_areas?: string[]
    business_hours?: Record<string, string>
  }): Promise<MarketplaceSupplier> =>
    api
      .patch<{ data: MarketplaceSupplier }>('/supplier/profile', payload)
      .then((r) => r.data.data),

  updateStore: (payload: FormData): Promise<MarketplaceStore> => {
    payload.set('_method', 'PATCH')
    return api
      .post<{ data: MarketplaceStore }>('/supplier/store', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data)
  },

  createProduct: (payload: FormData): Promise<MarketplaceProduct> =>
    api
      .post<{ data: MarketplaceProduct }>('/supplier/products', payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data),

  updateProduct: (productId: number, payload: FormData): Promise<MarketplaceProduct> => {
    payload.set('_method', 'PATCH')
    return api
      .post<{ data: MarketplaceProduct }>(`/supplier/products/${productId}`, payload, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data.data)
  },

  deleteProduct: (productId: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/supplier/products/${productId}`).then((r) => r.data),

  orders: (page = 1): Promise<ResourceCollection<MarketplaceOrder>> =>
    api
      .get<ResourceCollection<MarketplaceOrder>>('/supplier/orders', { params: { page, per_page: 50 } })
      .then((r) => r.data),

  updateOrderStatus: (orderId: number, status: OrderStatus, note?: string): Promise<MarketplaceOrder> =>
    api
      .patch<{ data: MarketplaceOrder }>(`/supplier/orders/${orderId}/status`, { status, note })
      .then((r) => r.data.data),
}

export const adminMarketplaceApi = {
  categories: (): Promise<MarketplaceCategory[]> =>
    api
      .get<{ data: MarketplaceCategory[] }>('/admin/marketplace/categories')
      .then((r) => r.data.data),

  createCategory: (payload: { name: string; description?: string; is_active?: boolean; sort_order?: number }): Promise<MarketplaceCategory> =>
    api
      .post<{ data: MarketplaceCategory }>('/admin/marketplace/categories', payload)
      .then((r) => r.data.data),

  updateCategory: (id: number, payload: Partial<Pick<MarketplaceCategory, 'name' | 'description' | 'is_active' | 'sort_order'>>): Promise<MarketplaceCategory> =>
    api
      .patch<{ data: MarketplaceCategory }>(`/admin/marketplace/categories/${id}`, payload)
      .then((r) => r.data.data),

  suppliers: (): Promise<ResourceCollection<MarketplaceSupplier>> =>
    api
      .get<ResourceCollection<MarketplaceSupplier>>('/admin/marketplace/suppliers', { params: { per_page: 50 } })
      .then((r) => r.data),

  updateSupplier: (id: number, payload: { status: MarketplaceSupplier['status'] }): Promise<MarketplaceSupplier> =>
    api
      .patch<{ data: MarketplaceSupplier }>(`/admin/marketplace/suppliers/${id}`, payload)
      .then((r) => r.data.data),

  products: (): Promise<ResourceCollection<MarketplaceProduct>> =>
    api
      .get<ResourceCollection<MarketplaceProduct>>('/admin/marketplace/products', { params: { per_page: 50 } })
      .then((r) => r.data),

  updateProduct: (id: number, payload: { status?: MarketplaceProduct['status']; is_featured?: boolean }): Promise<MarketplaceProduct> =>
    api
      .patch<{ data: MarketplaceProduct }>(`/admin/marketplace/products/${id}`, payload)
      .then((r) => r.data.data),
}

// ─── Driver ──────────────────────────────────────────────────────────────────

export const driverApi = {
  availableOrders: (page = 1): Promise<PaginatedResponse<Order>> =>
    api
      .get<PaginatedResponse<Order>>('/driver/orders/available', { params: { page } })
      .then((r) => r.data),

  myOrders: (page = 1): Promise<PaginatedResponse<Order>> =>
    api
      .get<PaginatedResponse<Order>>('/driver/orders/my', { params: { page } })
      .then((r) => r.data),

  acceptOrder: (orderId: number): Promise<Order> =>
    api.post<Order>(`/driver/orders/${orderId}/accept`).then((r) => {
      emitDriverOrdersChanged()
      return r.data
    }),

  releaseOrder: (orderId: number): Promise<Order> =>
    api.post<Order>(`/driver/orders/${orderId}/release`).then((r) => {
      emitDriverOrdersChanged()
      return r.data
    }),

  confirmDelivery: (orderId: number): Promise<Order> =>
    api.post<Order>(`/driver/orders/${orderId}/confirm-delivery`).then((r) => {
      emitDriverOrdersChanged()
      return r.data
    }),

  updateStatus: (orderId: number, payload: UpdateOrderStatusPayload): Promise<Order> =>
    api.patch<Order>(`/driver/orders/${orderId}/status`, payload).then((r) => {
      emitDriverOrdersChanged()
      return r.data
    }),

  updateLocation: (payload: UpdateDriverLocationPayload): Promise<{ message: string; tracking: OrderTrackingResponse }> =>
    api.post<{ message: string; tracking: OrderTrackingResponse }>('/driver/location', payload).then((r) => r.data),

  getEarnings: (): Promise<DriverEarnings> =>
    api.get<DriverEarnings>('/driver/earnings').then((r) => r.data),

  // Payments
  submitPayment: (data: FormData): Promise<{ message: string; payment: DriverPayment }> =>
    api.post('/driver/payments', data, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),

  payfastStatus: (): Promise<PayfastStatus> =>
    api.get<PayfastStatus>('/driver/payments/payfast/status').then((r) => r.data),

  initiatePayfastPayment: (amount: number): Promise<PayfastInitiation> =>
    api.post<PayfastInitiation>('/driver/payments/payfast/initiate', { amount }).then((r) => r.data),

  myPayments: (page = 1): Promise<PaginatedResponse<DriverPayment>> =>
    api.get<PaginatedResponse<DriverPayment>>('/driver/payments', { params: { page } }).then((r) => r.data),

  paymentStats: (): Promise<DriverPaymentStats> =>
    api.get<DriverPaymentStats>('/driver/payments/stats').then((r) => r.data),
}

// ─── Feedback (any role) ─────────────────────────────────────────────────────

export const feedbackApi = {
  submit: (type: FeedbackType, message: string): Promise<{ message: string; feedback: Feedback }> =>
    api.post('/feedback', { type, message }).then((r) => r.data),
}

// ─── Support tickets (any role) ──────────────────────────────────────────────

export const supportApi = {
  submit: (subject: string, message: string, priority?: SupportPriority): Promise<{ message: string; ticket: SupportTicket }> =>
    api.post('/support', { subject, message, priority }).then((r) => r.data),

  myTickets: (page = 1): Promise<PaginatedResponse<SupportTicket>> =>
    api.get<PaginatedResponse<SupportTicket>>('/support/my', { params: { page } }).then((r) => r.data),
}

// ─── Notifications ──────────────────────────────────────────────────────────

export const notificationApi = {
  vapidPublicKey: (): Promise<PushPublicKeyResponse> =>
    api.get<PushPublicKeyResponse>('/push/public-key').then((r) => r.data),

  diagnostics: (): Promise<PushDiagnosticsResponse> =>
    api.get<PushDiagnosticsResponse>('/push/diagnostics').then((r) => r.data),

  savePushSubscription: (payload: PushSubscriptionPayload): Promise<{ message: string; subscription_id: number }> =>
    api.post('/push/subscriptions', payload).then((r) => r.data),

  deletePushSubscription: (endpoint: string, authToken?: string | null): Promise<MessageResponse> =>
    api.delete<MessageResponse>('/push/subscriptions', {
      data: { endpoint },
      ...(authToken ? { headers: { Authorization: `Bearer ${authToken}` } } : {}),
    }).then((r) => r.data),

  list: (page = 1): Promise<PaginatedResponse<AppNotification>> =>
    api.get<PaginatedResponse<AppNotification>>('/notifications', { params: { page } }).then((r) => r.data),

  unreadCount: (): Promise<{ count: number }> =>
    api.get<{ count: number }>('/notifications/unread-count').then((r) => r.data),

  markRead: (notificationId: string): Promise<MessageResponse> =>
    api.patch<MessageResponse>(`/notifications/${notificationId}/read`).then((r) => r.data),

  markAllRead: (): Promise<MessageResponse> =>
    api.patch<MessageResponse>('/notifications/read-all').then((r) => r.data),
}

// ─── Admin ───────────────────────────────────────────────────────────────────

interface UserListParams {
  role?: string
  search?: string
  page?: number
}

interface OrderListParams {
  status?: string
  search?: string
  page?: number
}

interface ProductListParams {
  status?: 'active' | 'inactive' | ''
  search?: string
  supplier_id?: number | ''
  page?: number
}

interface SupplierListParams {
  status?: 'active' | 'inactive' | ''
  search?: string
  per_page?: number
  page?: number
}

interface PurifiedWaterSupplierPayload {
  supplier_name: string
  description?: string
  contact_number: string
  email: string
  physical_address?: string
  is_active: boolean
  supplier_logo?: File | null
  remove_supplier_logo?: boolean
}

interface PurifiedWaterProductPayload {
  supplier_id: number
  product_name: string
  water_size: string
  selling_price: number
  is_active: boolean
  display_order?: number | null
  product_image?: File | null
  remove_product_image?: boolean
}

interface AdminCreateUserPayload {
  name: string
  phone: string
  password: string
  password_confirmation: string
  role: 'customer' | 'driver'
  default_location_name?: string
  vehicle_plate?: string
  vehicle_capacity_liters?: number
  is_approved?: boolean
}

function purifiedWaterSupplierFormData(payload: PurifiedWaterSupplierPayload, method?: 'PATCH'): FormData {
  const formData = new FormData()
  if (method) formData.append('_method', method)
  formData.append('supplier_name', payload.supplier_name)
  formData.append('description', payload.description ?? '')
  formData.append('contact_number', payload.contact_number)
  formData.append('email', payload.email)
  formData.append('physical_address', payload.physical_address ?? '')
  formData.append('is_active', payload.is_active ? '1' : '0')
  if (payload.supplier_logo) {
    formData.append('supplier_logo', payload.supplier_logo)
  }
  if (payload.remove_supplier_logo) {
    formData.append('remove_supplier_logo', '1')
  }
  return formData
}

function purifiedWaterProductFormData(payload: PurifiedWaterProductPayload, method?: 'PATCH'): FormData {
  const formData = new FormData()
  if (method) formData.append('_method', method)
  formData.append('supplier_id', String(payload.supplier_id))
  formData.append('product_name', payload.product_name)
  formData.append('water_size', payload.water_size)
  formData.append('selling_price', String(payload.selling_price))
  formData.append('is_active', payload.is_active ? '1' : '0')
  if (payload.display_order !== undefined) {
    formData.append('display_order', payload.display_order === null ? '' : String(payload.display_order))
  }
  if (payload.product_image) {
    formData.append('product_image', payload.product_image)
  }
  if (payload.remove_product_image) {
    formData.append('remove_product_image', '1')
  }
  return formData
}

interface AdminCreateAdminPayload {
  name: string
  email: string
  phone?: string
  password: string
  password_confirmation: string
  admin_type_id: number
}

interface AdminTypePayload {
  name: string
  permissions: string[]
}

export const adminApi = {
  stats: (): Promise<AdminStats> =>
    api.get<AdminStats>('/admin/stats').then((r) => r.data),

  access: (): Promise<AdminAccessSnapshot> =>
    api.get<AdminAccessSnapshot>('/admin/access').then((r) => r.data),

  createAdmin: (payload: AdminCreateAdminPayload): Promise<{ message: string; admin: User }> =>
    api.post('/admin/access/admins', payload).then((r) => r.data),

  updateAdminType: (userId: number, adminTypeId: number): Promise<{ message: string; admin: User }> =>
    api.patch(`/admin/access/admins/${userId}/type`, { admin_type_id: adminTypeId }).then((r) => r.data),

  createAdminType: (payload: AdminTypePayload): Promise<{ message: string; admin_type: AdminType }> =>
    api.post('/admin/access/types', payload).then((r) => r.data),

  updateAdminTypePermissions: (id: number, payload: Partial<AdminTypePayload>): Promise<{ message: string; admin_type: AdminType }> =>
    api.patch(`/admin/access/types/${id}`, payload).then((r) => r.data),

  deleteAdminType: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/access/types/${id}`).then((r) => r.data),

  auditLogs: (params?: { search?: string; action?: string; page?: number }): Promise<PaginatedResponse<AuditLog>> =>
    api.get<PaginatedResponse<AuditLog>>('/admin/audit-logs', { params }).then((r) => r.data),

  // Users
  users: (params?: UserListParams): Promise<PaginatedResponse<User>> =>
    api.get<PaginatedResponse<User>>('/admin/users', { params }).then((r) => r.data),

  createUser: (payload: AdminCreateUserPayload): Promise<User> =>
    api.post<User>('/admin/users', payload).then((r) => r.data),

  getUser: (userId: number): Promise<User> =>
    api.get<User>(`/admin/users/${userId}`).then((r) => r.data),

  updateUser: (userId: number, payload: { name?: string; phone?: string }): Promise<User> =>
    api.patch<User>(`/admin/users/${userId}`, payload).then((r) => r.data),

  deleteUser: (userId: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/users/${userId}`).then((r) => r.data),

  // Orders
  orders: (params?: OrderListParams): Promise<PaginatedResponse<Order>> =>
    api.get<PaginatedResponse<Order>>('/admin/orders', { params }).then((r) => r.data),

  getOrder: (orderId: number): Promise<Order> =>
    api.get<Order>(`/admin/orders/${orderId}`).then((r) => r.data),

  updateOrderStatus: (orderId: number, payload: UpdateOrderStatusPayload): Promise<Order> =>
    api.patch<Order>(`/admin/orders/${orderId}/status`, payload).then((r) => r.data),

  assignDriver: (orderId: number, driverId: number): Promise<Order> =>
    api.post<Order>(`/admin/orders/${orderId}/assign`, { driver_id: driverId }).then((r) => r.data),

  // Purified water suppliers
  purifiedWaterSuppliers: (params?: SupplierListParams): Promise<PaginatedResponse<PurifiedWaterSupplier>> =>
    api.get<PaginatedResponse<PurifiedWaterSupplier>>('/admin/purified-water-suppliers', { params }).then((r) => r.data),

  createPurifiedWaterSupplier: (payload: PurifiedWaterSupplierPayload): Promise<PurifiedWaterSupplier> =>
    api.post<PurifiedWaterSupplier>(
      '/admin/purified-water-suppliers',
      purifiedWaterSupplierFormData(payload),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  updatePurifiedWaterSupplier: (id: number, payload: PurifiedWaterSupplierPayload): Promise<PurifiedWaterSupplier> =>
    api.post<PurifiedWaterSupplier>(
      `/admin/purified-water-suppliers/${id}`,
      purifiedWaterSupplierFormData(payload, 'PATCH'),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  deletePurifiedWaterSupplier: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/purified-water-suppliers/${id}`).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  // Purified water products
  purifiedWaterProducts: (params?: ProductListParams): Promise<PaginatedResponse<PurifiedWaterProduct>> =>
    api.get<PaginatedResponse<PurifiedWaterProduct>>('/admin/purified-water-products', { params }).then((r) => r.data),

  createPurifiedWaterProduct: (payload: PurifiedWaterProductPayload): Promise<PurifiedWaterProduct> =>
    api.post<PurifiedWaterProduct>(
      '/admin/purified-water-products',
      purifiedWaterProductFormData(payload),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  updatePurifiedWaterProduct: (id: number, payload: PurifiedWaterProductPayload): Promise<PurifiedWaterProduct> =>
    api.post<PurifiedWaterProduct>(
      `/admin/purified-water-products/${id}`,
      purifiedWaterProductFormData(payload, 'PATCH'),
      { headers: { 'Content-Type': 'multipart/form-data' } }
    ).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  deletePurifiedWaterProduct: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/purified-water-products/${id}`).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  // Drivers
  pendingDrivers: (page = 1): Promise<PaginatedResponse<User>> =>
    api.get<PaginatedResponse<User>>('/admin/drivers/pending', { params: { page } }).then((r) => r.data),

  approvedDrivers: (): Promise<User[]> =>
    api.get<User[]>('/admin/drivers/approved').then((r) => r.data),

  approveDriver: (userId: number): Promise<MessageResponse> =>
    api.patch<MessageResponse>(`/admin/drivers/${userId}/approve`).then((r) => r.data),

  rejectDriver: (userId: number): Promise<MessageResponse> =>
    api.patch<MessageResponse>(`/admin/drivers/${userId}/reject`).then((r) => r.data),

  // Platform fees
  driverFees: (): Promise<AdminDriverFees> =>
    api.get<AdminDriverFees>('/admin/drivers/fees').then((r) => r.data),

  // Driver payment submissions
  payments: (params?: { status?: string; page?: number }): Promise<PaginatedResponse<DriverPayment>> =>
    api.get<PaginatedResponse<DriverPayment>>('/admin/payments', { params }).then((r) => r.data),

  paymentsPendingCount: (): Promise<{ count: number }> =>
    api.get<{ count: number }>('/admin/payments/pending-count').then((r) => r.data),

  confirmPayment: (id: number, adminNote?: string): Promise<{ message: string; payment: DriverPayment }> =>
    api.patch(`/admin/payments/${id}/confirm`, { admin_note: adminNote }).then((r) => r.data),

  rejectPayment: (id: number, adminNote: string): Promise<{ message: string; payment: DriverPayment }> =>
    api.patch(`/admin/payments/${id}/reject`, { admin_note: adminNote }).then((r) => r.data),

  deletePayment: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/payments/${id}`).then((r) => r.data),

  // Feedback inbox
  feedbacks: (params?: { type?: string; page?: number }): Promise<PaginatedResponse<Feedback>> =>
    api.get<PaginatedResponse<Feedback>>('/admin/feedback', { params }).then((r) => r.data),

  feedbackUnreadCount: (): Promise<{ count: number }> =>
    api.get<{ count: number }>('/admin/feedback/unread-count').then((r) => r.data),

  markFeedbackRead: (id: number): Promise<MessageResponse> =>
    api.patch<MessageResponse>(`/admin/feedback/${id}/read`).then((r) => r.data),

  deleteFeedback: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/feedback/${id}`).then((r) => r.data),

  // Platform settings
  getSettings: (): Promise<PlatformSettings> =>
    api.get<PlatformSettings>('/admin/settings').then((r) => r.data),

  updateSettings: (payload: {
    commission_percent?: number
    price_list_categories?: Array<{
      id?: number
      name: string
      prices: Array<{
        id?: number
        quantity: string
        price: number
      }>
    }>
    delivery_prices?: Record<string, number>
    payfast_enabled?: boolean
    payfast_disabled_message?: string
    customer_payfast_enabled?: boolean
    customer_payfast_disabled_message?: string
  }): Promise<PlatformSettings & { message: string; settings?: PlatformSettings }> =>
    api.patch('/admin/settings', payload).then((r) => {
      clearPublicPricingCache()
      return r.data
    }),

  // Support inbox
  supportTickets: (params?: { status?: string; priority?: string; page?: number }): Promise<PaginatedResponse<SupportTicket>> =>
    api.get<PaginatedResponse<SupportTicket>>('/admin/support', { params }).then((r) => r.data),

  supportOpenCount: (): Promise<{ count: number }> =>
    api.get<{ count: number }>('/admin/support/open-count').then((r) => r.data),

  replyToTicket: (id: number, reply: string, status?: string): Promise<{ message: string; ticket: SupportTicket }> =>
    api.post(`/admin/support/${id}/reply`, { reply, status }).then((r) => r.data),

  updateTicketStatus: (id: number, status: string): Promise<{ message: string; ticket: SupportTicket }> =>
    api.patch(`/admin/support/${id}/status`, { status }).then((r) => r.data),

  deleteTicket: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/support/${id}`).then((r) => r.data),
}

// ─── Error utility ───────────────────────────────────────────────────────────

interface ApiErrorResponse {
  message?: string
  errors?: Record<string, string[]>
}

export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return 'Could not reach the KasiVibes API. Check that the Laravel server is running and refresh the page.'
    }

    const data = error.response?.data as ApiErrorResponse | undefined
    if (data?.errors) {
      return Object.values(data.errors).flat().join(' ')
    }
    return data?.message ?? 'An unexpected error occurred.'
  }
  if (error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

export function getErrorFields(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {}

  const data = error.response?.data as ApiErrorResponse | undefined
  if (!data?.errors) return {}

  return Object.fromEntries(
    Object.entries(data.errors).map(([field, messages]) => [field, messages.join(' ')])
  )
}

export default api
