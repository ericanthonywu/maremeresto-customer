import React, { useEffect, useRef, useState } from 'react'
import { Link, useLocation as useRouterLocation } from 'react-router-dom'
import { useBranch } from '../context/BranchContext'
import { useCart } from '../context/CartContext'
import { useCustomerAuth } from '../context/CustomerAuthContext'
import { customerApi } from '../api/client'
import type { Order } from '../types'
import { CustomerProfileModal } from './CustomerProfileModal'


export const AppHeader: React.FC = () => {
  const { selectedBranch } = useBranch()
  const { totalCount } = useCart()
  const { user, isLoggedIn, openAuthModal, logout } = useCustomerAuth()
  const routerLocation = useRouterLocation()

  const [ordersSummary, setOrdersSummary] = useState<{
    pending: Order[]
    active: Order[]
    total: number
  }>({ pending: [], active: [], total: 0 })

  const [accountOpen, setAccountOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setAccountOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [])

  useEffect(() => {
    let cancelled = false
    const fetchOrders = async () => {
      try {
        let orders: Order[] = []
        if (isLoggedIn) {
          const res = await customerApi.getMyOrders(15)
          orders = res.orders || []
        } else {
          // Check local storage for recent order IDs for guest
          try {
            const raw = localStorage.getItem('mareme_recent_orders')
            if (raw) {
              const ids: string[] = JSON.parse(raw).slice(0, 5)
              const results = await Promise.allSettled(ids.map((id) => customerApi.getOrder(id)))
              orders = results
                .filter((r): r is PromiseFulfilledResult<Order> => r.status === 'fulfilled')
                .map((r) => r.value)
            }
          } catch {}
        }

        if (cancelled) return

        const pending = orders.filter((o) => o.status === 'pending')
        const active = orders.filter((o) =>
          ['accepted', 'preparing', 'ready', 'on_the_way', 'picked_up'].includes(o.status)
        )
        setOrdersSummary({ pending, active, total: orders.length })
      } catch {
        if (!cancelled) setOrdersSummary({ pending: [], active: [], total: 0 })
      }
    }

    void fetchOrders()
    return () => {
      cancelled = true
    }
    // Re-check on navigation so newly placed/updated orders reflect without reload.
  }, [routerLocation.pathname, isLoggedIn])

  const pendingCount = ordersSummary.pending.length
  const activeCount = ordersSummary.active.length

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-stone-200/80 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="flex items-center gap-3 group shrink-0">
            <img
              src="/logo.png"
              alt="Mareme Group logo"
              width={1040}
              height={708}
              decoding="async"
              className="h-11 sm:h-12 w-auto object-contain shrink-0"
            />
            <div className="hidden sm:block">
              <span className="font-bold text-base text-logo-red leading-tight block tracking-wide uppercase">MAREMÈ</span>
              <span className="text-[11px] text-logo-gold font-semibold tracking-wide">Pesan Makanan Online</span>
            </div>
          </Link>

          {selectedBranch && (
            <Link
              to="/branches"
              title="Ganti cabang"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors border border-stone-200 ml-2 min-w-0"
            >
              <i className="fa-solid fa-store text-brand-600 text-xs shrink-0" aria-hidden="true"></i>
              <span className="truncate max-w-[10rem]">{selectedBranch.name}</span>
              <i className="fa-solid fa-chevron-down text-[10px] text-stone-500 shrink-0" aria-hidden="true"></i>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {/* Conditional Alert Pill: Prioritise pending payment, then active delivery */}
          {pendingCount > 0 ? (
            <Link
              to="/tracking?tab=pending"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold shadow-sm transition-colors animate-pulse"
              title="Ada pesanan menunggu pembayaran"
            >
              <i className="fa-solid fa-credit-card text-xs" aria-hidden="true" />
              <span className="tabular-nums">{pendingCount} Perlu Dibayar</span>
            </Link>
          ) : activeCount > 0 ? (
            <Link
              to={`/tracking/${ordersSummary.active[0].id}`}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold shadow-sm transition-colors"
              title="Pesanan aktif sedang diproses"
            >
              <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="hidden sm:inline">Pesanan Aktif</span>
              <span className="font-mono text-emerald-700">
                {ordersSummary.active[0].order_number.split('-').pop()}
              </span>
            </Link>
          ) : null}

          {/* Dedicated Web Entry Point: Pesanan Saya */}
          <Link
            to="/tracking"
            title="Riwayat & Lacak Pesanan"
            aria-label="Pesanan Saya"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors border ${
              routerLocation.pathname.startsWith('/tracking')
                ? 'bg-brand-50 border-brand-300 text-brand-700'
                : 'bg-stone-100 hover:bg-stone-200 border-stone-200 text-stone-700'
            }`}
          >
            <i className="fa-solid fa-receipt text-xs text-brand-600" aria-hidden="true"></i>
            <span className="hidden md:inline">Pesanan Saya</span>
            {pendingCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[1.2rem] h-[1.2rem] px-1 text-[10px] font-black text-white bg-amber-700 rounded-full tabular-nums">
                {pendingCount}
              </span>
            )}
            {activeCount > 0 && pendingCount === 0 && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            )}
          </Link>

          <Link
            to="/cart"
            aria-label={`Keranjang, ${totalCount} item`}
            className={`relative p-2.5 rounded-xl border transition-colors ${
              routerLocation.pathname === '/cart'
                ? 'bg-brand-50 border-brand-300 text-brand-700'
                : 'bg-stone-100 hover:bg-brand-50 border-transparent text-stone-700 hover:text-brand-600'
            }`}
          >
            <i className="fa-solid fa-cart-shopping text-base" aria-hidden="true"></i>
            {totalCount > 0 && (
              <span className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-5 h-5 px-1 text-[11px] font-extrabold text-white bg-brand-600 rounded-full shadow">
                {totalCount > 99 ? '99+' : totalCount}
              </span>
            )}
          </Link>

          {isLoggedIn && user ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                title={`Akun: ${user.name}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold transition-colors border border-stone-200 shadow-sm"
              >
                <i className="fa-solid fa-circle-user text-brand-600 text-sm"></i>
                <span className="hidden sm:inline max-w-[6rem] truncate">{user.name}</span>
                <i className="fa-solid fa-chevron-down text-[9px] text-stone-500" aria-hidden="true"></i>
              </button>

              {accountOpen && (
                <div role="menu" className="absolute right-0 mt-2 w-56 rounded-2xl bg-white border border-stone-200 shadow-xl p-1.5 z-40">
                  <div className="px-3 py-2 border-b border-stone-100 mb-1">
                    <span className="block text-xs font-bold text-stone-900 truncate">{user.name}</span>
                    <span className="block text-[10px] text-stone-500 font-mono truncate">{user.phone}</span>
                  </div>
                  <Link
                    to="/tracking"
                    role="menuitem"
                    onClick={() => setAccountOpen(false)}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <i className="fa-solid fa-receipt w-4 text-center text-brand-600" aria-hidden="true"></i>
                      <span>Pesanan Saya</span>
                    </div>
                    {pendingCount > 0 ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-700 text-white rounded-full tabular-nums">
                        {pendingCount} belum bayar
                      </span>
                    ) : activeCount > 0 ? (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-emerald-500 text-white rounded-full">
                        {activeCount} aktif
                      </span>
                    ) : null}
                  </Link>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAccountOpen(false); setProfileOpen(true) }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 flex items-center gap-2"
                  >
                    <i className="fa-solid fa-pen-to-square w-4 text-center" aria-hidden="true"></i>
                    Ubah profil
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => { setAccountOpen(false); logout() }}
                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-red-700 hover:bg-red-50 flex items-center gap-2"
                  >
                    <i className="fa-solid fa-arrow-right-from-bracket w-4 text-center" aria-hidden="true"></i>
                    Keluar
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openAuthModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm transition-colors"
            >
              <i className="fa-solid fa-right-to-bracket text-xs"></i>
              <span>Masuk</span>
            </button>
          )}
        </div>
      </div>
      <CustomerProfileModal isOpen={profileOpen} onClose={() => setProfileOpen(false)} />
    </header>
  )
}
