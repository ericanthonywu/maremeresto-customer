export interface Branch {
  id: string
  slug: string
  name: string
  address: string
  phone: string
  latitude: number
  longitude: number
  gradient_theme: 'brand' | 'emerald' | 'indigo' | 'shopee' | 'gojek' | 'gopay'
  icon: string
  facility_tags: string[]
  rating: number
  /** Manual master switch set by staff. */
  is_open: boolean
  /** Derived server-side from is_open AND today's operating hours. Trust this. */
  is_open_now: boolean
  /** Today's schedule, e.g. "08.00–22.00". Empty when none is configured. */
  today_hours?: string
  whatsapp_number?: string
  halal_certificate_id?: string
  service_fee?: number
  max_delivery_radius_km?: number
}

export interface Category {
  id: string
  name: string
  slug: string
  emoji: string
  sort_order: number
}

export interface MenuItem {
  id: string
  branch_id: string
  category_id: string
  category?: Category
  name: string
  description: string
  price: number
  icon: string
  icon_bg_class: string
  image_url?: string
  tag?: string
  is_available: boolean
  sort_order: number
  is_best_seller?: boolean
  branch_name?: string
  branch_slug?: string
}

export interface CartItem {
  id: string
  menu_item_id: string
  name: string
  price: number
  icon: string
  icon_bg_class: string
  quantity: number
  notes?: string
}

export interface Order {
  id: string
  order_number: string
  branch_id: string
  branch?: Branch
  order_type: 'delivery' | 'pickup' | 'scheduled'
  status: 'pending' | 'accepted' | 'preparing' | 'ready' | 'on_the_way' | 'picked_up' | 'delivered' | 'completed' | 'rejected' | 'cancelled' | 'refunded'
  customer_name: string
  customer_phone: string
  delivery_address?: string
  delivery_notes?: string
  delivery_distance_km: number
  subtotal: number
  delivery_fee: number
  service_fee: number
  discount: number
  grand_total: number
  promo_code?: string
  scheduled_at?: string
  courier_company?: 'gojek' | 'grab' | string
  courier_type?: string
  courier_name?: string
  biteship_order_id?: string
  biteship_tracking_id?: string
  biteship_waybill_id?: string
  biteship_tracking_url?: string
  biteship_status?: string
  driver_name?: string
  driver_phone?: string
  driver_plate?: string
  driver_photo_url?: string
  courier_dispatched_at?: string
  rejection_reason?: string
  feedback?: OrderFeedback
  is_first_order?: boolean
  version: number
  items?: OrderItem[]
  payment?: Payment
  created_at: string
}

export interface OrderItemFeedback {
  order_item_id: string
  menu_item_id?: string
  item_name: string
  rating: number
  reason?: string
}

export interface OrderFeedback {
  rating: number
  resto_rating?: number
  app_rating?: number
  resto_reason?: string
  app_reason?: string
  comment?: string
  items_feedback?: OrderItemFeedback[]
  created_at: string
  updated_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  menu_item_id?: string
  item_name: string
  item_price: number
  item_icon: string
  quantity: number
  notes?: string
  line_total: number
  rating?: number
  review_reason?: string
}

export interface Payment {
  id: string
  order_id: string
  payment_method: 'qris' | 'gopay' | 'shopeepay'
  status: 'pending' | 'settlement' | 'expire' | 'cancel' | 'refund'
  amount: number
  snap_token?: string
  snap_redirect_url?: string
  qr_string?: string
}

export interface CourierOption {
  courier_company: 'gojek' | 'grab'
  courier_type: 'instant'
  courier_name: string
  duration: string
  price: number
  is_cheapest?: boolean
}

/** One branch's live delivery quote, priced entirely by the backend. */
export interface BranchDeliveryQuote {
  branch_id: string
  branch_slug: string
  branch_name: string
  branch_address?: string
  distance_km: number
  distance_meters: number
  delivery_fee: number
  biteship_enabled?: boolean
  courier_options?: CourierOption[]
  courier_unavailable?: boolean
  courier_error?: string
  service_fee: number
  min_order_amount: number
  eta_minutes: number
  max_radius_km: number
  within_radius: boolean
  within_solo?: boolean
  free_delivery_from: number
  is_open_now: boolean
  is_nearest: boolean
}

export interface DeliveryQuote {
  quotes: BranchDeliveryQuote[]
  nearest_branch_id?: string
  within_solo?: boolean
  biteship_enabled?: boolean
}

export interface GeocodeResult {
  label: string
  full_address: string
  latitude: number
  longitude: number
  postcode?: string
}

/**
 * How the customer's delivery point was established. The UI must be able to
 * say so, because a guessed location silently mispriced delivery before.
 */
export type LocationSource = 'gps' | 'search' | 'manual' | 'pin'

export interface UserLocation {
  lat: number
  lon: number
  address: string
  source: LocationSource
  /** Epoch ms when the fix was taken, so a stale GPS position can be refreshed. */
  capturedAt: number
}

export interface PaymentStatus {
  order_status: Order['status']
  payment_status: Payment['status']
  expires_at: string
  paid_at?: string | null
  redirect_url?: string | null
  snap_token?: string | null
}
