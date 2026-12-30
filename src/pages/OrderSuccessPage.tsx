import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { buildWhatsAppUrl, customerApi, errorMessage, formatRupiah } from '../api/client'
import { trackPurchaseOnce } from '../lib/analytics'
import type { Order, PaymentStatus } from '../types'
import { OrderSuccessSkeleton } from '../components/Skeleton'

/** How long to keep polling for settlement before offering a manual refresh. */
const POLL_INTERVAL_MS = 4000
const POLL_TIMEOUT_MS = 3 * 60 * 1000

export const OrderSuccessPage: React.FC = () => {
  const { orderId } = useParams<{ orderId: string }>()

  const [order, setOrder] = useState<Order | null>(null)
  const [payment, setPayment] = useState<PaymentStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [pollingExpired, setPollingExpired] = useState(false)
  const [retrying, setRetrying] = useState(false)

  const [startedAt] = useState(() => Date.now())
  const openedWaRef = useRef<string | null>(null)


  const load = useCallback(async () => {
    if (!orderId) return
    try {
      const fetched = await customerApi.getOrder(orderId)
      setOrder(fetched)
      setError(null)

      try {
        setPayment(await customerApi.getPaymentStatus(orderId))
      } catch {
        // No payment record yet; the order screen handles that case.
        setPayment(null)
      }
    } catch (err) {
      setError(errorMessage(err, 'Pesanan tidak ditemukan atau Bapak/Ibu tidak memiliki akses.'))
    } finally {
      setLoading(false)
    }
  }, [orderId])

  useEffect(() => {
    void load()
  }, [load])

  const isRefunded = order?.status === 'refunded' || payment?.payment_status === 'refund'
  const isRejected = order?.status === 'rejected'
  const isCancelled = order?.status === 'cancelled'
  const isTerminatedNegative = isRefunded || isRejected || isCancelled
  const isPaid = Boolean(
    order &&
      !isTerminatedNegative &&
      (payment?.payment_status === 'settlement' || order.status !== 'pending')
  )

  useEffect(() => {
    if (order && !isTerminatedNegative && openedWaRef.current !== order.id) {
      const origin = typeof window !== 'undefined'
        ? (window.location.origin || `${window.location.protocol}//${window.location.host}`)
        : ''
      const trackingUrl = `${origin}/tracking/${order.id}`
      const waUrl = buildWhatsAppUrl(
        order.branch?.whatsapp_number,
        `Halo ${order.branch?.name ?? 'Mareme'}, saya sudah membuat pesanan ${order.order_number}. Saya bisa melacak orderan saya di ${trackingUrl}`
      )
      if (waUrl) {
        openedWaRef.current = order.id
        window.open(waUrl, '_blank', 'noopener,noreferrer')
      }
    }
  }, [order, isTerminatedNegative])

  // Fire GA4 purchase conversion only after payment is genuinely confirmed.
  useEffect(() => {
    if (order && isPaid) {
      trackPurchaseOnce(order)
    }
  }, [order, isPaid])

  // Midtrans confirms payment through a server-to-server webhook, so this page
  // polls until the order reflects it rather than assuming success.
  const isAwaitingPayment = payment?.payment_status === 'pending' && order?.status === 'pending'

  useEffect(() => {
    if (!isAwaitingPayment || pollingExpired) return

    const timer = window.setInterval(() => {
      if (Date.now() - startedAt > POLL_TIMEOUT_MS) {
        setPollingExpired(true)
        return
      }
      void load()
    }, POLL_INTERVAL_MS)

    return () => window.clearInterval(timer)
  }, [isAwaitingPayment, pollingExpired, load, startedAt])

  const copyOrderNumber = async () => {
    if (!order?.order_number) return
    try {
      await navigator.clipboard.writeText(order.order_number)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Gagal menyalin. Salin nomor pesanan secara manual.')
    }
  }

  // Reopens the Snap session for an order that has not been paid yet.
  // Use a fresh idempotency key so retries after a 15-minute expiry replace the
  // dead Snap session instead of replaying the expired link.
  const retryPayment = async () => {
    if (!order) return
    setRetrying(true)
    setError(null)
    try {
      const created = await customerApi.createPayment(order.id, 'snap', `pay-${order.id}-${Date.now()}`)
      if (created.snap_redirect_url) {
        window.location.assign(created.snap_redirect_url)
        return
      }
      setError('Halaman pembayaran belum tersedia. Silakan coba beberapa saat lagi.')
    } catch (err) {
      setError(errorMessage(err, 'Gagal membuka halaman pembayaran.'))
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div className="min-h-dvh bg-brand-50/40 pb-24 pt-8 px-4 sm:px-6 transition-colors duration-300">
      <div className="max-w-xl mx-auto space-y-6 text-center">
        {loading ? (
          <OrderSuccessSkeleton />
        ) : error && !order ? (
          <div className="bg-white rounded-3xl p-8 sm:p-10 border border-amber-200/80 shadow-sm space-y-4 max-w-lg mx-auto text-center animate-fadeIn">
            <div className="w-16 h-16 rounded-full bg-amber-50 text-amber-500 flex items-center justify-center text-3xl mx-auto border border-amber-200/60 shadow-xs">
              <i className="fa-solid fa-receipt" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-serif text-xl sm:text-2xl font-bold text-stone-900">
                Informasi Pesanan Tidak Ditemukan
              </h1>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed max-w-sm mx-auto">
                {error && error !== 'resource not found'
                  ? error
                  : 'Pesanan tidak ditemukan di sistem. Tautan mungkin telah kedaluwarsa atau pesanan sudah dibatalkan.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
              <Link
                to="/menu"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 bg-brand-600 hover:bg-brand-700 active:scale-[0.98] text-white rounded-2xl text-xs font-bold shadow-md transition-colors"
              >
                <i className="fa-solid fa-utensils text-xs" aria-hidden="true" />
                <span>Pesan Menu Lezat</span>
              </Link>
              <Link
                to="/tracking"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-2xl text-xs font-bold transition-colors"
              >
                <i className="fa-solid fa-clock-rotate-left text-xs" aria-hidden="true" />
                <span>Riwayat Pesanan</span>
              </Link>
            </div>
          </div>
        ) : order ? (
          <>
            {/* The headline reflects the real payment & order state. */}
            {isRefunded ? (
              <>
                <div
                  className="w-20 h-20 rounded-full bg-violet-100 text-violet-600 flex items-center justify-center text-4xl mx-auto shadow-md border-4 border-violet-200"
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-rotate-left"></i>
                </div>
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
                    Pesanan Telah Direfund
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Pengembalian dana untuk pesanan ini telah diproses oleh cabang {order.branch?.name}.
                  </p>
                  {order.rejection_reason && (
                    <p className="text-xs text-violet-800 bg-violet-50 border border-violet-200 rounded-xl px-3 py-2 inline-block mt-1">
                      Catatan: {order.rejection_reason}
                    </p>
                  )}
                </div>
              </>
            ) : isRejected ? (
              <>
                <div
                  className="w-20 h-20 rounded-full bg-red-100 text-red-600 flex items-center justify-center text-4xl mx-auto shadow-md border-4 border-red-200"
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-circle-xmark"></i>
                </div>
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
                    Pesanan Ditolak
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Mohon maaf, cabang {order.branch?.name} belum dapat memproses pesanan ini.
                  </p>
                  {order.rejection_reason && (
                    <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2 inline-block mt-1">
                      Alasan: {order.rejection_reason}
                    </p>
                  )}
                </div>
              </>
            ) : isCancelled ? (
              <>
                <div
                  className="w-20 h-20 rounded-full bg-stone-200 text-stone-600 flex items-center justify-center text-4xl mx-auto shadow-md border-4 border-stone-300"
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-ban"></i>
                </div>
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
                    Pesanan Dibatalkan
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Pesanan ini telah dibatalkan dan tidak perlu dibayar.
                  </p>
                  {order.rejection_reason && (
                    <p className="text-xs text-stone-700 bg-stone-100 border border-stone-200 rounded-xl px-3 py-2 inline-block mt-1">
                      Catatan: {order.rejection_reason}
                    </p>
                  )}
                </div>
              </>
            ) : isPaid ? (
              <>
                <div
                  className="bounce-in w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-4xl mx-auto shadow-md border-4 border-emerald-200"
                  aria-hidden="true"
                >
                  <i className="fa-solid fa-check"></i>
                </div>
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
                    Pembayaran Berhasil Diterima!
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Terima kasih banyak! Tim cabang {order.branch?.name} sedang siap meracik hidangan lezat pesanan Bapak/Ibu dengan hangat.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div
                  className="w-20 h-20 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center text-4xl mx-auto shadow-md border-4 border-amber-200"
                  aria-hidden="true"
                >
                  <i className={`fa-solid ${isAwaitingPayment ? 'fa-hourglass-half' : 'fa-clock'}`}></i>
                </div>
                <div className="space-y-1">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900">
                    Menunggu Pembayaran
                  </h1>
                  <p className="text-xs sm:text-sm text-stone-500">
                    Pesanan Bapak/Ibu sudah kami catat. Silakan selesaikan pembayaran agar dapur cabang kami bisa langsung mulai memasak.
                  </p>
                </div>

                <div className="space-y-2">
                  <button
                    onClick={retryPayment}
                    disabled={retrying}
                    className="w-full py-3.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white font-bold rounded-2xl text-xs sm:text-sm shadow-md flex items-center justify-center gap-2"
                  >
                    <i
                      className={`fa-solid ${retrying ? 'fa-circle-notch fa-spin' : 'fa-credit-card'}`}
                      aria-hidden="true"
                    ></i>
                    <span>{retrying ? 'Membuka pembayaran...' : 'Lanjutkan pembayaran'}</span>
                  </button>

                  {isAwaitingPayment && !pollingExpired && (
                    <p className="text-[11px] text-stone-500 flex items-center justify-center gap-1.5">
                      <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
                      Memeriksa status pembayaran secara otomatis...
                    </p>
                  )}
                  {pollingExpired && (
                    <button
                      onClick={() => void load()}
                      className="text-[11px] text-brand-600 hover:underline font-bold"
                    >
                      Periksa status pembayaran sekarang
                    </button>
                  )}
                </div>
              </>
            )}

            {error && (
              <p className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5" role="alert">
                {error}
              </p>
            )}

            <div className="bg-white rounded-3xl p-6 border border-stone-200 shadow-lg text-left space-y-4">
              <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] text-stone-500 font-bold uppercase tracking-wider block">
                    Nomor pesanan
                  </span>
                  <span className="font-mono text-base sm:text-lg font-extrabold text-stone-900 break-all">
                    {order.order_number}
                  </span>
                </div>
                <button
                  onClick={copyOrderNumber}
                  className="px-3 py-1.5 bg-white hover:bg-stone-100 border border-stone-300 rounded-xl text-xs font-bold text-stone-700 flex items-center gap-1.5 shadow-sm transition-colors shrink-0"
                >
                  <i className="fa-regular fa-copy text-xs" aria-hidden="true"></i>
                  <span>{copied ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>

              <div className="space-y-2 text-xs text-stone-600 py-1 border-b border-stone-100">
                <div className="flex justify-between gap-3">
                  <span>Cabang</span>
                  <span className="font-bold text-stone-900 text-right">{order.branch?.name}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>Metode</span>
                  <span className="font-bold text-stone-900 text-right">
                    {order.order_type === 'delivery'
                      ? 'Diantar kurir'
                      : order.order_type === 'pickup'
                        ? 'Ambil di cabang'
                        : 'Dijadwalkan'}
                  </span>
                </div>
                {order.order_type === 'scheduled' && order.scheduled_at && (
                  <div className="flex justify-between gap-3">
                    <span>Jadwal Antar</span>
                    <span className="font-bold text-amber-700 text-right">
                      {new Date(order.scheduled_at).toLocaleString('id-ID', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                )}
                {order.order_type === 'pickup' && order.branch?.address && (
                  <div className="flex justify-between gap-3">
                    <span>Lokasi Ambil</span>
                    <span className="font-medium text-stone-800 text-right">{order.branch.address}</span>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span>Pemesan</span>
                  <span className="font-bold text-stone-900 text-right">{order.customer_name}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span>WhatsApp</span>
                  <span className="font-mono font-bold text-stone-900 text-right">{order.customer_phone}</span>
                </div>
              </div>

              <div className="space-y-2 text-xs py-1">
                <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">
                  Item pesanan
                </span>
                {order.items?.map((item) => (
                  <div key={item.id} className="flex justify-between items-start gap-3 text-stone-800">
                    <span className="min-w-0">
                      {item.quantity}× {item.item_name}
                      {item.notes && <span className="block text-[10px] text-stone-500 italic">{item.notes}</span>}
                    </span>
                    <span className="font-mono font-semibold shrink-0">{formatRupiah(item.line_total)}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-stone-200 flex justify-between items-center text-sm font-extrabold text-stone-900">
                <span>Total tagihan</span>
                <span className="text-brand-700 text-lg font-mono">{formatRupiah(order.grand_total)}</span>
              </div>

              {order.order_type !== 'pickup' && order.courier_type === 'cod' && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 flex items-start gap-2">
                  <i className="fa-solid fa-circle-info mt-0.5 shrink-0 text-amber-600" aria-hidden="true"></i>
                  <span>
                    <strong>Catatan Ongkir (COD):</strong> Ongkos kirim tetap ditanggung pelanggan dan dibayarkan langsung ke kurir saat pengantaran (COD).
                  </span>
                </div>
              )}

              <div className="pt-3 space-y-2">
                <Link
                  to={`/tracking/${order.id}`}
                  className="w-full py-3.5 bg-stone-900 hover:bg-black text-white font-bold rounded-2xl text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
                >
                  <i className="fa-solid fa-location-crosshairs" aria-hidden="true"></i>
                  <span>Lacak Status Pesanan Saya</span>
                </Link>

                {/* The outlet's real WhatsApp number, from branch settings. */}
                {(() => {
                  const branchWaUrl = buildWhatsAppUrl(
                    order.branch?.whatsapp_number,
                    `Halo ${order.branch?.name ?? 'Mareme'}, saya sudah membuat pesanan ${order.order_number}. Saya bisa melacak orderan saya di ${
                      typeof window !== 'undefined'
                        ? (window.location.origin || `${window.location.protocol}//${window.location.host}`)
                        : ''
                    }/tracking/${order.id}`
                  )
                  if (!branchWaUrl || !order.branch) return null
                  return (
                    <a
                      href={branchWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold rounded-2xl text-xs border border-emerald-200 flex items-center justify-center gap-2 transition-colors"
                    >
                      <i className="fa-brands fa-whatsapp text-sm" aria-hidden="true"></i>
                      <span>Hubungi {order.branch.name}</span>
                    </a>
                  )
                })()}
              </div>
            </div>

            <Link to="/menu" className="inline-block text-xs text-brand-700 hover:underline font-bold pt-2">
              ← Kembali ke menu
            </Link>
          </>
        ) : null}
      </div>
    </div>
  )
}
