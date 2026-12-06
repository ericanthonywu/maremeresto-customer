import axios from 'axios'
import { markErrorLogged, reportClientLog } from '../utils/logger'
import type {
  Branch,
  Category,
  DeliveryQuote,
  GeocodeResult,
  MenuItem,
  Order,
  OrderFeedback,
  OrderItemFeedback,
  Payment,
  PaymentStatus,
} from '../types'

export const TOKEN_KEY = 'olga_customer_token'
export const USER_KEY = 'olga_customer_user'

export const api = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
  timeout: 20000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  config.headers['X-Client-App'] = 'customer'
  return config
})

// Auto-retry configuration for weak network connections / old mobile devices
const MAX_RETRIES = 2
const INITIAL_RETRY_DELAY = 1000

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      return Promise.reject(error)
    }

    const config = error.config
    if (!config) return Promise.reject(error)

    // Only retry on network errors, timeouts, or temporary server errors (502, 503, 504)
    const isNetworkOrTimeout = !error.response || error.code === 'ECONNABORTED'
    const isServerError = error.response?.status >= 502 && error.response?.status <= 504

    // Retry safe GET requests or requests with an Idempotency-Key
    const isSafeOrIdempotent =
      config.method?.toUpperCase() === 'GET' || Boolean(config.headers?.['Idempotency-Key'])

    if ((isNetworkOrTimeout || isServerError) && isSafeOrIdempotent) {
      config.__retryCount = config.__retryCount || 0

      if (config.__retryCount < MAX_RETRIES) {
        config.__retryCount += 1
        const backoff = INITIAL_RETRY_DELAY * Math.pow(2, config.__retryCount - 1)
        const jitter = Math.random() * 200
        await new Promise((resolve) => setTimeout(resolve, backoff + jitter))
        return api(config)
      }
    }

    if (!axios.isCancel(error)) {
      const status: number | undefined = error.response?.status
      const method = (config.method || 'GET').toUpperCase()
      const endpoint = `${method} ${config.url || ''}`.trim()
      const traceId = error.response?.headers?.['x-trace-id'] as string | undefined
      const apiError = error.response?.data?.error
      const detail =
        typeof apiError === 'string' && apiError.trim()
          ? apiError
          : error.message || 'API request failed'

      if (status && status >= 500) {
        reportClientLog({
          level: 'error',
          category: 'api_error',
          message: `HTTP ${status}: ${detail}`,
          endpoint,
          http_status: status,
          trace_id: traceId,
        })
        markErrorLogged(error)
      } else if (status === 429 || isNetworkOrTimeout) {
        reportClientLog({
          level: 'warn',
          category: 'api_network',
          message: status ? `HTTP ${status}: ${detail}` : `${error.code || 'NETWORK_ERROR'}: ${detail}`,
          endpoint,
          http_status: status,
          trace_id: traceId,
        })
        markErrorLogged(error)
      }
    }

    return Promise.reject(error)
  }
)

/**
 * Pulls a human-readable message out of an axios error. The API always answers
 * with { success: false, error: "..." }; anything else is a transport failure.
 */
export function errorMessage(err: unknown, fallback = 'Terjadi kesalahan. Silakan coba lagi.'): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status
    const apiError = err.response?.data?.error

    // Translate 404 or backend generic not found into friendly Indonesian
    if (
      status === 404 ||
      apiError === 'resource not found' ||
      apiError === 'record not found' ||
      apiError === 'not found'
    ) {
      return fallback !== 'Terjadi kesalahan. Silakan coba lagi.'
        ? fallback
        : 'Data pesanan tidak ditemukan atau tautan sudah tidak berlaku.'
    }

    if (typeof apiError === 'string' && apiError.trim()) {
      const lower = apiError.toLowerCase()
      if (lower.includes('resource not found') || lower.includes('record not found')) {
        return fallback !== 'Terjadi kesalahan. Silakan coba lagi.'
          ? fallback
          : 'Data tidak ditemukan atau sudah tidak tersedia.'
      }
      if (lower.includes('unauthorized') || lower.includes('jwt') || lower.includes('token')) {
        return 'Sesi Bapak/Ibu telah kedaluwarsa. Silakan masuk kembali.'
      }
      if (lower.includes('forbidden')) {
        return 'Bapak/Ibu tidak memiliki akses ke data ini.'
      }
      if (lower.includes('internal server error') || lower.includes('database error')) {
        return 'Layanan kami sedang sibuk. Silakan coba beberapa saat lagi.'
      }
      return apiError
    }

    if (err.code === 'ECONNABORTED') return 'Koneksi timeout. Periksa jaringan Bapak/Ibu dan coba lagi.'
    if (!err.response) return 'Tidak dapat menghubungi server. Periksa koneksi internet Bapak/Ibu.'
  }
  return fallback
}

export function isLoggedIn(): boolean {
  return Boolean(localStorage.getItem(TOKEN_KEY))
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

/**
 * Normalizes user input strictly to "+628..." format.
 * Accepts "081234567890", "6281234567890", "+62 812-3456-7890".
 * Mirrors dto.NormalizeIndonesianPhone on the server, which re-validates.
 */
export function normalizePhone(rawPhone: string): { valid: boolean; normalized: string; error?: string } {
  let cleaned = rawPhone.trim().replace(/[\s\-().]/g, '')

  if (cleaned.startsWith('+62')) {
    cleaned = cleaned.substring(3)
  } else if (cleaned.startsWith('62')) {
    cleaned = cleaned.substring(2)
  } else if (cleaned.startsWith('0')) {
    cleaned = cleaned.substring(1)
  }

  if (!/^8[1-9][0-9]{7,11}$/.test(cleaned)) {
    return {
      valid: false,
      normalized: '',
      error: 'WhatsApp harus diawali 08 atau +628 dan terdiri dari 10-14 digit.',
    }
  }

  return { valid: true, normalized: '+62' + cleaned }
}

/**
 * Formats an Indonesian phone/WhatsApp number for wa.me links (e.g. "62812...").
 */
export function formatWhatsAppNumber(raw?: string | null): string {
  if (!raw) return ''
  const digits = raw.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  if (digits.startsWith('8')) return `62${digits}`
  return digits
}

/**
 * Builds a https://wa.me/... URL with an optional pre-filled message, or null when unusable.
 */
export function buildWhatsAppUrl(rawNumber?: string | null, message?: string): string | null {
  const phone = formatWhatsAppNumber(rawNumber)
  if (!phone) return null
  if (!message) return `https://wa.me/${phone}`
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value)
}

export interface CreateOrderPayload {
  branch_id: string
  order_type: 'delivery' | 'pickup' | 'scheduled'
  customer_name: string
  customer_phone: string
  delivery_address: string
  delivery_notes: string
  delivery_lat: number | null
  delivery_lon: number | null
  promo_code: string
  scheduled_at: string | null
  courier_company?: 'gojek' | 'grab'
  courier_type?: 'instant' | 'cod'
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  items: Array<{ menu_item_id: string; quantity: number; notes: string }>
}

export const customerApi = {
  // ---- Auth -------------------------------------------------------------
  lookupPhone: async (phone: string): Promise<{ found: boolean; name?: string }> => {
    const res = await api.get('/auth/customer-lookup', { params: { phone } })
    return res.data.data
  },

  login: async (phone: string, name: string) => {
    const res = await api.post('/auth/customer-login', { phone, name })
    const data = res.data.data
    if (data?.token) {
      localStorage.setItem(TOKEN_KEY, data.token)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    }
    return data
  },

  updateProfile: async (name: string, phone: string) => {
    const res = await api.put('/auth/customer-profile', { name, phone })
    const data = res.data.data
    if (data?.token) {
      localStorage.setItem(TOKEN_KEY, data.token)
      localStorage.setItem(USER_KEY, JSON.stringify(data.user))
    }
    return data
  },

  // ---- Branches & menu --------------------------------------------------
  getBranches: async (): Promise<Branch[]> => {
    const res = await api.get('/branches')
    return res.data.data ?? []
  },

  getBranch: async (slug: string): Promise<Branch> => {
    const res = await api.get(`/branches/${slug}`)
    return res.data.data
  },

  getCategories: async (): Promise<Category[]> => {
    const res = await api.get('/categories')
    return res.data.data ?? []
  },

  getMenuByBranch: async (branchSlugOrId: string): Promise<MenuItem[]> => {
    const res = await api.get(`/branches/${branchSlugOrId}/menu`)
    return res.data.data ?? []
  },

  getBestSellers: async (branchSlugOrId?: string): Promise<MenuItem[]> => {
    const res = await api.get('/menu/best-sellers', {
      params: branchSlugOrId ? { branch: branchSlugOrId } : undefined,
    })
    return res.data.data ?? []
  },

  // ---- Location & delivery pricing -------------------------------------
  /**
   * Prices delivery from every outlet to a coordinate. The backend is the only
   * place the fee is computed, so the figure shown here is the figure charged.
   */
  quoteDelivery: async (
    lat: number,
    lon: number,
    subtotal: number,
    orderType: 'delivery' | 'pickup' | 'scheduled' = 'delivery'
  ): Promise<DeliveryQuote> => {
    const res = await api.post('/delivery/quote', {
      lat,
      lon,
      subtotal,
      order_type: orderType,
    })
    return res.data.data
  },

  searchAddress: async (query: string, signal?: AbortSignal): Promise<GeocodeResult[]> => {
    const res = await api.get('/geocode/search', { params: { q: query, scope: 'surakarta' }, signal })
    return res.data.data ?? []
  },

  reverseGeocode: async (lat: number, lon: number): Promise<GeocodeResult> => {
    const res = await api.get('/geocode/reverse', { params: { lat, lon } })
    return res.data.data
  },

  // ---- Promo ------------------------------------------------------------
  validatePromo: async (code: string, subtotal: number, deliveryFee: number) => {
    const res = await api.post('/promos/validate', {
      code,
      subtotal,
      delivery_fee: deliveryFee,
    })
    return res.data.data as {
      code: string
      discount_amount: number
      final_total: number
      message: string
    }
  },

  // ---- Orders -----------------------------------------------------------
  createOrder: async (orderData: CreateOrderPayload): Promise<Order> => {
    const res = await api.post('/orders', orderData)
    return res.data.data
  },

  getOrder: async (id: string): Promise<Order> => {
    const res = await api.get(`/orders/${id}`)
    return res.data.data
  },

  getMyOrders: async (limit = 20): Promise<{ orders: Order[]; total: number }> => {
    const res = await api.get('/orders', { params: { limit } })
    return { orders: res.data.data ?? [], total: res.data.total ?? 0 }
  },

  cancelOrder: async (id: string): Promise<Order> => {
    const res = await api.post(`/orders/${id}/cancel`)
    return res.data.data
  },

  submitFeedback: async (
    id: string,
    payload:
      | {
          rating?: number
          resto_rating?: number
          app_rating?: number
          resto_reason?: string
          app_reason?: string
          comment?: string
          items_feedback?: OrderItemFeedback[]
        }
      | number,
    legacyComment?: string
  ): Promise<OrderFeedback> => {
    const body =
      typeof payload === 'number'
        ? { rating: payload, resto_rating: payload, comment: legacyComment ?? '' }
        : payload
    const res = await api.put(`/orders/${id}/feedback`, body)
    return res.data.data as OrderFeedback
  },

  // ---- Payments ---------------------------------------------------------
  /**
   * Opens a Midtrans Snap session. The caller MUST send the customer to
   * snap_redirect_url; returning without doing so leaves the order unpaid.
   */
  createPayment: async (
    orderId: string,
    paymentMethod: string,
    idempotencyKey: string
  ): Promise<Payment> => {
    const res = await api.post(
      '/payments',
      { order_id: orderId, payment_method: paymentMethod, idempotency_key: idempotencyKey },
      { headers: { 'Idempotency-Key': idempotencyKey } }
    )
    return res.data.data
  },

  getPaymentStatus: async (orderId: string): Promise<PaymentStatus> => {
    const res = await api.get(`/orders/${orderId}/payment`)
    return res.data.data
  },
}
