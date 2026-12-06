import React, { useEffect, useState } from 'react'
import { useBranch } from '../context/BranchContext'
import { useLocation } from '../context/LocationContext'
import { BranchCard } from '../components/BranchCard'
import { LocationModal } from '../components/LocationModal'
import { BranchSkeletonGrid } from '../components/Skeleton'
import { SEO } from '../components/SEO'
import { BestSellerPreview } from '../components/BestSellerPreview'
import { RatingReminderModal } from '../components/RatingReminderModal'

export const SelectBranchPage: React.FC = () => {
  const { branches, loading, error, reload, quotesError, quotesLoading } = useBranch()
  const { location, permission, hasBeenPrompted, detecting, requestGps } = useLocation()
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false)

  // Ask once, on the first visit, and only where the browser will actually
  // show a prompt. The app never assumes a location on the customer's behalf.
  useEffect(() => {
    if (!location && !hasBeenPrompted && permission === 'prompt') {
      void requestGps()
    }
  }, [location, hasBeenPrompted, permission, requestGps])

  return (
    <div className="min-h-screen bg-brand-50/40 pb-24 lg:pb-16 transition-colors duration-300">
      <SEO
        title="Pilih Cabang & Menu Best Seller | Mareme Group Solo"
        description="Nikmati aneka menu best seller pilihan favorit dari Mareme Group di Surakarta / Solo. Pilih cabang terdekat dan pesan online langsung diantar hangat ke rumah."
      />

      <section className="hero-bg text-white py-12 px-4 sm:px-6 lg:px-8 text-center relative overflow-hidden">
        <div className="max-w-3xl mx-auto space-y-4 relative z-10">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-amber-200 border border-white/15 text-xs font-semibold">
            <i className="fa-solid fa-mug-hot" aria-hidden="true"></i>
            <span>Pesan Online & Diantar Sampai Rumah 🛵</span>
          </span>

          <h1 className="font-serif text-3xl sm:text-5xl font-bold tracking-tight">Pilih Cabang Terdekat 🏪</h1>

          <p className="text-stone-300 text-xs sm:text-sm max-w-xl mx-auto leading-relaxed">
            Yuk atur lokasi tempat tinggal Bapak/Ibu agar kami bisa menunjukkan cabang terdekat, ongkir hemat, dan estimasi waktu antar ☕✨
          </p>

          <div className="pt-2">
            <button
              onClick={() => setIsLocationModalOpen(true)}
              className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/20 border border-white/25 text-white text-xs font-medium shadow-md transition-all active:scale-95 max-w-full"
            >
              <i
                className={`fa-solid ${detecting ? 'fa-circle-notch fa-spin' : 'fa-location-dot'} text-amber-300 shrink-0`}
                aria-hidden="true"
              ></i>
              <span className="truncate max-w-[16rem] sm:max-w-md">
                {detecting
                  ? 'Mencari lokasi Bapak/Ibu... ⏳'
                  : location
                    ? location.address
                    : 'Pilih alamat pengiriman di Kota Surakarta 📍'}
              </span>
              <i className="fa-solid fa-chevron-down text-[10px] text-stone-400 shrink-0" aria-hidden="true"></i>
            </button>

            {!location && !detecting && (
              <p className="text-[11px] text-amber-200/80 mt-2">
                Biaya pengiriman akan muncul setelah Bapak/Ibu memilih alamat (khusus area Kota Surakarta).
              </p>
            )}
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6">
        {quotesError && (
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-800 flex items-start gap-2">
            <i className="fa-solid fa-triangle-exclamation mt-0.5" aria-hidden="true"></i>
            <span>{quotesError}</span>
          </div>
        )}

        {loading ? (
          <BranchSkeletonGrid />
        ) : error ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-stone-200 shadow-sm space-y-3">
            <i className="fa-solid fa-triangle-exclamation text-3xl text-amber-500" aria-hidden="true"></i>
            <h3 className="font-bold text-stone-800 text-sm">Gagal memuat cabang</h3>
            <p className="text-xs text-stone-500">{error}</p>
            <button
              onClick={() => void reload()}
              className="px-5 py-2.5 bg-brand-600 hover:bg-brand-700 text-white rounded-2xl text-xs font-bold shadow-md"
            >
              Coba lagi
            </button>
          </div>
        ) : branches.length === 0 ? (
          <div className="bg-white rounded-3xl p-10 text-center border border-stone-200 shadow-sm">
            <i className="fa-solid fa-store-slash text-3xl text-stone-300 mb-2" aria-hidden="true"></i>
            <h3 className="font-bold text-stone-800 text-sm">Belum ada cabang tersedia</h3>
          </div>
        ) : (
          <>
            {quotesLoading && (
              <p className="text-[11px] text-stone-400 mb-3 flex items-center gap-2">
                <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
                Menghitung ongkos kirim...
              </p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {branches.map((b) => (
                <BranchCard key={b.id} branch={b} onNeedLocation={() => setIsLocationModalOpen(true)} />
              ))}
            </div>
          </>
        )}

        {/* Best Seller Preview Section */}
        <BestSellerPreview />
      </main>

      <LocationModal isOpen={isLocationModalOpen} onClose={() => setIsLocationModalOpen(false)} />
      <RatingReminderModal suppressed={isLocationModalOpen} />
    </div>
  )
}
