import React, { Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { initGA4, trackPageView } from './lib/analytics'
import { LocationProvider } from './context/LocationContext'
import { BranchProvider, useBranch } from './context/BranchContext'
import { CartProvider } from './context/CartContext'
import { WebSocketProvider } from './context/WebSocketContext'
import { CustomerAuthProvider } from './context/CustomerAuthContext'
import { AppHeader } from './components/AppHeader'
import { MobileBottomNav } from './components/MobileBottomNav'
import { WhatsAppFab } from './components/WhatsAppFab'
import { CustomerAuthModal } from './components/CustomerAuthModal'
import { ErrorBoundary } from './components/ErrorBoundary'
import { lazyWithRetry } from './utils/lazyWithRetry'

const SelectBranchPage = lazyWithRetry(() =>
  import('./pages/SelectBranchPage').then((m) => ({ default: m.SelectBranchPage })),
)
const MenuPage = lazyWithRetry(() =>
  import('./pages/MenuPage').then((m) => ({ default: m.MenuPage })),
)
const CartPage = lazyWithRetry(() =>
  import('./pages/CartPage').then((m) => ({ default: m.CartPage })),
)
const CheckoutPage = lazyWithRetry(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })),
)
const OrderSuccessPage = lazyWithRetry(() =>
  import('./pages/OrderSuccessPage').then((m) => ({ default: m.OrderSuccessPage })),
)
const TrackingPage = lazyWithRetry(() =>
  import('./pages/TrackingPage').then((m) => ({ default: m.TrackingPage })),
)
const NotFoundPage = lazyWithRetry(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
)

const RouteFallback: React.FC = () => (
  <div className="min-h-[50dvh] flex items-center justify-center" role="status" aria-live="polite">
    <i className="fa-solid fa-circle-notch fa-spin text-2xl text-brand-600" aria-hidden="true"></i>
    <span className="sr-only">Memuat halaman...</span>
  </div>
)

declare global {
  interface Window {
    dismissPWALoader?: () => void
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
})

const RouteTracker: React.FC = () => {
  const location = useLocation()
  const { selectedBranch, loading: branchLoading } = useBranch()
  useEffect(() => {
    initGA4()
    // Wait for BranchContext to finish hydrating on branch-scoped routes so we
    // never emit a premature branch_slug=NULL hit followed by a duplicate hit.
    if (branchLoading && location.pathname !== '/branches' && location.pathname !== '/') {
      return
    }
    trackPageView(location.pathname, location.search, selectedBranch?.slug)
  }, [location.pathname, location.search, selectedBranch?.slug, branchLoading])
  return null
}

export const App: React.FC = () => {
  useEffect(() => {
    // Dismiss the HTML-level PWA loading screen once React has mounted
    if (typeof window !== 'undefined' && window.dismissPWALoader) {
      window.dismissPWALoader()
    }
  }, [])

  return (
    <QueryClientProvider client={queryClient}>
      {/* LocationProvider wraps BranchProvider: delivery quotes are derived
          from the customer's location, so it must resolve first. */}
      <CustomerAuthProvider>
        <LocationProvider>
          <BranchProvider>
            <CartProvider>
              <WebSocketProvider>
                <BrowserRouter>
                  <RouteTracker />
                  <div className="min-h-dvh bg-brand-50/40 text-stone-800 font-sans flex flex-col selection:bg-brand-600 selection:text-white transition-colors duration-300">
                    <a
                      href="#main-content"
                      className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[200] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-brand-600 focus:text-white focus:font-bold focus:text-sm focus:shadow-lg"
                    >
                      Langsung ke konten utama
                    </a>
                    <AppHeader />

                    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
                      <ErrorBoundary>
                        <Suspense fallback={<RouteFallback />}>
                          <Routes>
                            <Route path="/" element={<Navigate to="/branches" replace />} />
                            <Route path="/branches" element={<SelectBranchPage />} />
                            <Route path="/menu" element={<MenuPage />} />
                            <Route path="/cart" element={<CartPage />} />
                            <Route path="/checkout" element={<CheckoutPage />} />
                            <Route path="/order-success/:orderId" element={<OrderSuccessPage />} />
                            <Route path="/tracking" element={<TrackingPage />} />
                            <Route path="/tracking/:orderId" element={<TrackingPage />} />
                            <Route path="*" element={<NotFoundPage />} />
                          </Routes>
                        </Suspense>
                      </ErrorBoundary>
                    </main>

                    <MobileBottomNav />
                    <WhatsAppFab />

                    {/* Authenticate customer phone when opening the app */}
                    <CustomerAuthModal />
                  </div>
                </BrowserRouter>
              </WebSocketProvider>
            </CartProvider>
          </BranchProvider>
        </LocationProvider>
      </CustomerAuthProvider>
    </QueryClientProvider>
  )
}

export default App
