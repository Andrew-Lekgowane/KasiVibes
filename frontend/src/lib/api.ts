import axios, { AxiosError, AxiosInstance } from 'axios'
import type {
  AdminDriverFees,
  AdminStats,
  AuthResponse,
  CreateOrderPayload,
  DriverEarnings,
  DriverPricing,
  Feedback,
  FeedbackType,
  LoginPayload,
  MessageResponse,
  Order,
  OrderStatus,
  PaginatedResponse,
  PlatformSettings,
  RegisterPayload,
  SupportPriority,
  SupportTicket,
  UpdateOrderStatusPayload,
  User,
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

// ─── Auth ────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: RegisterPayload): Promise<AuthResponse> =>
    api.post<AuthResponse>('/auth/register', data).then((r) => r.data),

  login: (data: LoginPayload): Promise<AuthResponse> =>
    api.post<AuthResponse>('/auth/login', data).then((r) => r.data),

  logout: (): Promise<MessageResponse> =>
    api.post<MessageResponse>('/auth/logout').then((r) => r.data),

  me: (): Promise<User> =>
    api.get<User>('/auth/me').then((r) => r.data),
}

// ─── Customer — Orders ───────────────────────────────────────────────────────

export const orderApi = {
  create: (data: CreateOrderPayload): Promise<Order> =>
    api.post<Order>('/orders', data).then((r) => r.data),

  myOrders: (page = 1): Promise<PaginatedResponse<Order>> =>
    api.get<PaginatedResponse<Order>>('/orders/my', { params: { page } }).then((r) => r.data),

  getById: (id: number): Promise<Order> =>
    api.get<Order>(`/orders/${id}`).then((r) => r.data),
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
    api.post<Order>(`/driver/orders/${orderId}/accept`).then((r) => r.data),

  updateStatus: (orderId: number, payload: UpdateOrderStatusPayload): Promise<Order> =>
    api.patch<Order>(`/driver/orders/${orderId}/status`, payload).then((r) => r.data),

  getPricing: (): Promise<DriverPricing> =>
    api.get<DriverPricing>('/driver/pricing').then((r) => r.data),

  updatePricing: (prices: Record<string, number>): Promise<DriverPricing & { message: string }> =>
    api.put('/driver/pricing', { prices }).then((r) => r.data),

  getEarnings: (): Promise<DriverEarnings> =>
    api.get<DriverEarnings>('/driver/earnings').then((r) => r.data),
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

export const adminApi = {
  stats: (): Promise<AdminStats> =>
    api.get<AdminStats>('/admin/stats').then((r) => r.data),

  // Users
  users: (params?: UserListParams): Promise<PaginatedResponse<User>> =>
    api.get<PaginatedResponse<User>>('/admin/users', { params }).then((r) => r.data),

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

  // Feedback inbox
  feedbacks: (params?: { type?: string; page?: number }): Promise<PaginatedResponse<Feedback>> =>
    api.get<PaginatedResponse<Feedback>>('/admin/feedback', { params }).then((r) => r.data),

  feedbackUnreadCount: (): Promise<{ count: number }> =>
    api.get<{ count: number }>('/admin/feedback/unread-count').then((r) => r.data),

  markFeedbackRead: (id: number): Promise<MessageResponse> =>
    api.patch<MessageResponse>(`/admin/feedback/${id}/read`).then((r) => r.data),

  deleteFeedback: (id: number): Promise<MessageResponse> =>
    api.delete<MessageResponse>(`/admin/feedback/${id}`).then((r) => r.data),

  setDriverFee: (driverId: number, fee: number | null): Promise<{ message: string; effective_fee: number }> =>
    api.patch(`/admin/drivers/${driverId}/fee`, { fee }).then((r) => r.data),

  // Platform settings
  getSettings: (): Promise<PlatformSettings> =>
    api.get<PlatformSettings>('/admin/settings').then((r) => r.data),

  updateSettings: (platformFee: number): Promise<PlatformSettings & { message: string }> =>
    api.patch('/admin/settings', { platform_fee: platformFee }).then((r) => r.data),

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
    const data = error.response?.data as ApiErrorResponse | undefined
    if (data?.errors) {
      return Object.values(data.errors).flat().join(' ')
    }
    return data?.message ?? 'An unexpected error occurred.'
  }
  if (error instanceof Error) return error.message
  return 'An unexpected error occurred.'
}

export default api
