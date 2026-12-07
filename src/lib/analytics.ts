const API_BASE = import.meta.env.VITE_API_URL || '/api/v1'
const GA_MEASUREMENT_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID || '').trim()

const VISITOR_KEY = 'mareme_visitor_id'
const SESSION_KEY = 'mareme_session_id'
const UTM_KEY = 'mareme_utm'
const UTM_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export interface UTMParams {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function getVisitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY)
    if (!id) {
      id = generateId()
      localStorage.setItem(VISITOR_KEY, id)
    }
    return id
  } catch {
    return generateId()
  }
}

function getSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_KEY)
    if (!id) {
      id = generateId()
      sessionStorage.setItem(SESSION_KEY, id)
    }
    return id
  } catch {
    return generateId()
  }
}

export function captureUTMFromURL(search: string = window.location.search): UTMParams {
  const params = new URLSearchParams(search)
  const source = params.get('utm_source')?.trim().toLowerCase() || ''
  const medium = params.get('utm_medium')?.trim().toLowerCase() || ''
  const campaign = params.get('utm_campaign')?.trim().toLowerCase() || ''

  if (source || medium || campaign) {
    const payload = {
      utm_source: source || undefined,
      utm_medium: medium || undefined,
      utm_campaign: campaign || undefined,
      expires_at: Date.now() + UTM_TTL_MS,
    }
    try {
      localStorage.setItem(UTM_KEY, JSON.stringify(payload))
    } catch {}
    return {
      utm_source: payload.utm_source,
      utm_medium: payload.utm_medium,
      utm_campaign: payload.utm_campaign,
    }
  }
  return getStoredUTM()
}

export function getStoredUTM(): UTMParams {
  try {
    const raw = localStorage.getItem(UTM_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    if (parsed.expires_at && Date.now() > parsed.expires_at) {
      localStorage.removeItem(UTM_KEY)
      return {}
    }
    return {
      utm_source: parsed.utm_source || undefined,
      utm_medium: parsed.utm_medium || undefined,
      utm_campaign: parsed.utm_campaign || undefined,
    }
  } catch {
    return {}
  }
}

let gaInitialized = false

export function initGA4(): void {
  if (gaInitialized || !GA_MEASUREMENT_ID) return
  gaInitialized = true

  window.dataLayer = window.dataLayer || []
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args)
  }
  window.gtag('js', new Date())
  window.gtag('config', GA_MEASUREMENT_ID, { send_page_view: false })

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`
  document.head.appendChild(script)
}

let lastTrackedKey = ''

export function trackPageView(pathname: string, search: string, selectedBranchSlug?: string): void {
  const utm = captureUTMFromURL(search)
  const params = new URLSearchParams(search)
  const menuMatch = pathname.match(/^\/menu\/([^/]+)/)
  let storedBranchSlug = ''
  try {
    storedBranchSlug = localStorage.getItem('olga_selected_branch_slug') || ''
  } catch {}

  const rawBranchSlug =
    (menuMatch ? decodeURIComponent(menuMatch[1]) : '') ||
    params.get('branch')?.trim() ||
    (pathname !== '/branches' && pathname !== '/' ? selectedBranchSlug || storedBranchSlug : '')
  const branchSlug = rawBranchSlug.trim().toLowerCase()

  const fullPath = `${pathname}${search}|${branchSlug}`
  if (lastTrackedKey === fullPath) return
  lastTrackedKey = fullPath

  // 1. Built-in Mareme Analytics
  try {
    fetch(`${API_BASE}/analytics/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        visitor_id: getVisitorId(),
        session_id: getSessionId(),
        event_type: 'page_view',
        path: pathname,
        utm_source: utm.utm_source || '',
        utm_medium: utm.utm_medium || '',
        utm_campaign: utm.utm_campaign || '',
        referrer: document.referrer || '',
        branch_slug: branchSlug || '',
      }),
    }).catch(() => {})
  } catch {}

  // 2. Google Analytics 4 (if VITE_GA_MEASUREMENT_ID is configured)
  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag('event', 'page_view', {
      page_path: fullPath,
      page_location: window.location.href,
      page_title: document.title,
    })
    if (utm.utm_source === 'qr') {
      window.gtag('event', 'qr_visit', {
        utm_source: utm.utm_source,
        utm_medium: utm.utm_medium || 'owner',
        page_path: pathname,
      })
    }
  }
}

export function trackEvent(name: string, params?: Record<string, unknown>): void {
  if (GA_MEASUREMENT_ID && window.gtag) {
    window.gtag('event', name, params)
  }
}

const TRACKED_PURCHASES_KEY = 'mareme_tracked_purchases'

/** Fires the GA4 purchase conversion event at most once per paid order. */
export function trackPurchaseOnce(order: {
  id: string
  order_number: string
  grand_total: number
}): void {
  try {
    const raw = localStorage.getItem(TRACKED_PURCHASES_KEY)
    const tracked: string[] = raw ? JSON.parse(raw) : []
    if (tracked.includes(order.id)) return

    const utm = getStoredUTM()
    trackEvent('purchase', {
      transaction_id: order.order_number,
      value: order.grand_total,
      currency: 'IDR',
      utm_source: utm.utm_source || 'direct',
    })
    localStorage.setItem(TRACKED_PURCHASES_KEY, JSON.stringify([order.id, ...tracked].slice(0, 50)))
  } catch {
    // Storage may be unavailable in private browsing; ignore.
  }
}
