import React from 'react'
import type { Order } from '../types'

interface RouteProgressBannerProps {
  status: Order['status']
  orderType: Order['order_type']
  biteshipStatus?: string
  originName?: string
  destination?: string
  distanceKm?: number
  createdAt?: string
}

/** How far through fulfilment each status is, as a fraction of the bar. */
const PROGRESS: Partial<Record<Order['status'], number>> = {
  pending: 0.1,
  accepted: 0.5,
  // Legacy statuses remain readable, but new orders use accepted → completed.
  preparing: 0.5,
  ready: 0.5,
  on_the_way: 0.5,
  delivered: 1,
  completed: 1,
}

const HEADLINE: Partial<Record<Order['status'], string>> = {
  pending: 'Menunggu pembayaran',
  accepted: 'Belum diantar',
  preparing: 'Belum diantar',
  ready: 'Belum diantar',
  on_the_way: 'Belum diantar',
  delivered: 'Sudah diserahkan ke kurir',
  completed: 'Sudah diserahkan ke kurir',
  cancelled: 'Pesanan dibatalkan',
  rejected: 'Pesanan ditolak cabang',
}

function headlineFor(status: Order['status'], orderType: Order['order_type'], biteshipStatus?: string): string {
  if (orderType === 'pickup') {
    switch (status) {
      case 'pending':
        return 'Menunggu pembayaran'
      case 'accepted':
      case 'preparing':
      case 'ready':
      case 'on_the_way':
        return 'Pesanan disiapkan di cabang'
      case 'picked_up':
      case 'delivered':
      case 'completed':
        return 'Pesanan sudah diambil'
      case 'cancelled':
        return 'Pesanan dibatalkan'
      case 'rejected':
        return 'Pesanan ditolak cabang'
      default:
        return status
    }
  }
  if (status === 'completed' || status === 'delivered') {
    switch ((biteshipStatus || '').toLowerCase()) {
      case 'placed':
      case 'confirmed':
      case 'scheduled':
        return 'Mencari driver kurir'
      case 'allocated':
      case 'picking_up':
        return 'Driver menuju cabang'
      case 'picked':
      case 'in_transit':
      case 'dropping_off':
        return 'Pesanan sedang diantar'
      case 'delivered':
        return 'Pesanan sudah tiba'
      case 'on_hold':
        return 'Pengiriman ditahan sementara'
      case 'cancelled':
      case 'rejected':
      case 'courier_not_found':
      case 'return_in_transit':
      case 'returned':
        return 'Menunggu penjadwalan ulang kurir'
      default:
        break
    }
  }
  return HEADLINE[status] ?? status
}

export const RouteProgressBanner: React.FC<RouteProgressBannerProps> = ({
  status,
  orderType,
  biteshipStatus,
  originName,
  destination,
  distanceKm,
  createdAt,
}) => {
  const isStopped = status === 'cancelled' || status === 'rejected'
  const isCompletedPickup = orderType === 'pickup' && (status === 'completed' || status === 'picked_up')
  const progress = isStopped ? 0 : (PROGRESS[status] ?? 0.1)

  // Elapsed time since the order was placed. This is a real measurement; the
  // previous banner printed a fixed "Est. tiba ~10 mnt" and a made-up street
  // position ("Melintasi Jl. Jend. Sudirman, SCBD") regardless of the order.
  const elapsedMinutes = createdAt
    ? Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000))
    : null

  return (
    <div className="bg-stone-950 text-white rounded-3xl p-6 shadow-xl overflow-hidden relative border border-stone-800 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          {!isStopped && !isCompletedPickup ? (
            <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
          ) : (
            <i
              className={`fa-solid ${isStopped ? 'fa-circle-xmark text-red-400' : 'fa-circle-check text-emerald-400'} text-sm`}
              aria-hidden="true"
            ></i>
          )}
          <span
            className={`text-xs font-bold uppercase tracking-wider truncate ${
              isStopped ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {headlineFor(status, orderType, biteshipStatus)}
          </span>
        </div>

        {elapsedMinutes !== null && !isStopped && (
          <span className="text-xs text-amber-300 bg-white/10 px-3 py-1 rounded-full border border-white/15 font-semibold shrink-0">
            {elapsedMinutes < 1 ? 'baru saja' : `${elapsedMinutes} mnt lalu`}
          </span>
        )}
      </div>

      <div className="py-2">
        <div
          className="h-2.5 bg-stone-800 rounded-full w-full relative overflow-hidden border border-stone-700"
          role="progressbar"
          aria-valuenow={Math.round(progress * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progres pesanan"
        >
          <div
            className={`h-full rounded-full transition-colors duration-700 ${
              isStopped ? 'bg-red-500' : 'bg-gradient-to-r from-emerald-500 via-amber-400 to-brand-500'
            }`}
            style={{ width: `${Math.round(progress * 100)}%` }}
          ></div>
        </div>

        <div className="flex justify-between gap-4 text-xs text-stone-500 pt-3">
          <span className="flex items-center gap-1.5 min-w-0">
            <i className="fa-solid fa-store text-stone-500 shrink-0" aria-hidden="true"></i>
            <span className="truncate">{originName ?? 'Cabang'}</span>
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-emerald-400 min-w-0 justify-end">
            <i className="fa-solid fa-location-dot shrink-0" aria-hidden="true"></i>
            <span className="truncate">
              {orderType === 'pickup' ? 'Diambil di cabang' : (destination || 'Alamat Bapak/Ibu')}
            </span>
          </span>
        </div>
      </div>

      {orderType !== 'pickup' && distanceKm != null && distanceKm > 0 && (
        <div className="bg-stone-900/80 rounded-2xl p-3 border border-stone-800 text-xs text-stone-300 flex items-center gap-2.5">
          <i className="fa-solid fa-route text-amber-400 text-sm shrink-0" aria-hidden="true"></i>
          <span>
            Jarak tempuh <strong className="font-mono text-white">{distanceKm} km</strong> dari{' '}
            {originName ?? 'cabang'} ke alamat Bapak/Ibu
          </span>
        </div>
      )}
    </div>
  )
}
