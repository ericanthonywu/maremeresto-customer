import React, { useState } from 'react'
import type { CartItem } from '../types'
import { useCart } from '../context/CartContext'
import { formatRupiah } from '../api/client'

interface CartItemCardProps {
  item: CartItem
  index: number
  isUnavailable?: boolean
  unavailableReason?: string
}

export const CartItemCard: React.FC<CartItemCardProps> = ({
  item,
  index,
  isUnavailable,
  unavailableReason,
}) => {
  const { changeQuantity, removeFromCart, updateNotes } = useCart()
  const [isEditingNotes, setIsEditingNotes] = useState(false)
  const [notesText, setNotesText] = useState(item.notes || '')

  const handleSaveNotes = () => {
    updateNotes(index, notesText)
    setIsEditingNotes(false)
  }

  return (
    <div
      className={`rounded-2xl p-4 sm:p-5 border shadow-sm space-y-3 transition-colors ${
        isUnavailable ? 'bg-red-50/30 border-red-300 ring-1 ring-red-200' : 'bg-white border-stone-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className={`w-12 h-12 rounded-xl ${item.icon_bg_class} flex items-center justify-center text-xl text-brand-700 shrink-0`}>
            <i className={`fa-solid ${item.icon}`}></i>
          </div>
          <div className="min-w-0">
            <h4 className="font-bold text-stone-900 text-sm truncate">{item.name}</h4>
            <p className="text-xs text-stone-500">{formatRupiah(item.price)} / porsi</p>

            {/* Out of stock warning */}
            {isUnavailable && (
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-bold text-red-700 bg-red-100/90 px-2.5 py-0.5 rounded-lg border border-red-200">
                <i className="fa-solid fa-triangle-exclamation text-red-600 text-[10px]"></i>
                <span>{unavailableReason || 'Stok habis di cabang ini'}</span>
              </div>
            )}

            {/* Note badge */}
            {item.notes && !isEditingNotes && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs text-stone-600 bg-stone-50 px-2 py-0.5 rounded-md border border-stone-200 max-w-fit">
                <i className="fa-solid fa-note-sticky text-brand-600 text-xs" aria-hidden="true"></i>
                <span className="italic">{item.notes}</span>
                <button
                  type="button"
                  onClick={() => setIsEditingNotes(true)}
                  aria-label={`Ubah catatan ${item.name}`}
                  className="text-stone-500 hover:text-brand-600 p-1 ml-1"
                >
                  <i className="fa-solid fa-pen text-[10px]" aria-hidden="true"></i>
                </button>
              </div>
            )}
            {!item.notes && !isEditingNotes && (
              <button
                type="button"
                onClick={() => setIsEditingNotes(true)}
                className="mt-1 text-xs text-brand-600 hover:underline flex items-center gap-1"
              >
                <i className="fa-solid fa-plus text-[10px]" aria-hidden="true"></i> Tambah catatan
              </button>
            )}
          </div>
        </div>

        {/* Delete button */}
        <button
          type="button"
          onClick={() => removeFromCart(index)}
          className="w-11 h-11 rounded-xl text-stone-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition-colors shrink-0"
          title="Hapus menu"
          aria-label={`Hapus ${item.name} dari keranjang`}
        >
          <i className="fa-solid fa-trash-can text-sm" aria-hidden="true"></i>
        </button>
      </div>

      {/* Edit note input */}
      {isEditingNotes && (
        <div className="pt-2 flex gap-2">
          <input
            type="text"
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            placeholder="mis. Kurang manis, dipanaskan..."
            maxLength={200}
            className="flex-1 px-3 py-2 text-base sm:text-sm bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:border-brand-600"
          />
          <button
            type="button"
            onClick={handleSaveNotes}
            className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors"
          >
            Simpan
          </button>
        </div>
      )}

      {/* Bottom row: Subtotal & Quantity controls */}
      <div className="flex items-center justify-between pt-3 border-t border-stone-100">
        <div>
          <span className="text-xs text-stone-500 uppercase tracking-wider block">Subtotal</span>
          <span className="font-extrabold text-sm text-stone-900 tabular-nums">
            {formatRupiah(item.price * item.quantity)}
          </span>
        </div>

        {/* Quantity Stepper */}
        <div className="flex items-center gap-1.5 bg-stone-50 rounded-xl p-1 border border-stone-200">
          <button
            type="button"
            onClick={() => changeQuantity(index, -1)}
            aria-label={`Kurangi ${item.name}`}
            className="w-10 h-10 rounded-lg bg-white text-stone-700 hover:bg-stone-200 flex items-center justify-center font-bold text-sm shadow-sm active:scale-95 transition-colors"
          >
            −
          </button>
          <span className="font-bold text-stone-900 w-7 text-center text-sm tabular-nums">{item.quantity}</span>
          <button
            type="button"
            onClick={() => changeQuantity(index, 1)}
            aria-label={`Tambah ${item.name}`}
            className="w-10 h-10 rounded-lg bg-white text-stone-700 hover:bg-stone-200 flex items-center justify-center font-bold text-sm shadow-sm active:scale-95 transition-colors"
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}
