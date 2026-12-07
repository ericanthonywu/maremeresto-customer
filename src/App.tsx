import React from 'react'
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

import { useEffect } from 'react'
import { ErrorBoundary } from './components/ErrorBoundary'
import { SelectBranchPage } from './pages/SelectBranchPage'
import { MenuPage } from './pages/MenuPage'
import { CartPage } from './pages/CartPage'
import { CheckoutPage } from './pages/CheckoutPage'
import { OrderSuccessPage } from './pages/OrderSuccessPage'
import { TrackingPage } from './pages/TrackingPage'
import { NotFoundPage } from './pages/NotFoundPage'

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
                  <div className="min-h-screen bg-brand-50/40 text-stone-800 font-sans flex flex-col selection:bg-brand-500 selection:text-white transition-colors duration-300">
                    <AppHeader />

                    <main className="flex-1">
                      <ErrorBoundary>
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
