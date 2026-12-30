import React, { useEffect, useState } from 'react'

interface MapPinTutorialProps {
  visible: boolean
}

type TutorialStep = 'pinch' | 'drag'

const STEPS: { id: TutorialStep; text: string }[] = [
  {
    id: 'pinch',
    text: 'Cubit 2 jari untuk zoom in / out',
  },
  {
    id: 'drag',
    text: 'Geser peta ke titik rumah Bapak/Ibu',
  },
]

const AUTO_SWITCH_MS = 3000

export const MapPinTutorial: React.FC<MapPinTutorialProps> = ({ visible }) => {
  const [stepIndex, setStepIndex] = useState(0)

  useEffect(() => {
    if (!visible) return
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev + 1) % STEPS.length)
    }, AUTO_SWITCH_MS)
    return () => window.clearInterval(timer)
  }, [visible])

  const step = STEPS[stepIndex]

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 z-[410] pointer-events-none transition-opacity duration-500 flex flex-col items-center justify-center ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Subtle transparent tint directly over the map */}
      <div className="absolute inset-0 bg-stone-950/20" />

      {/* Floating gesture directly on top of the live map */}
      <div className="relative w-full h-full flex items-center justify-center">
        {step.id === 'pinch' ? (
          <div className="relative flex items-center justify-center">
            {/* Diagonal dashed guide */}
            <div className="map-tutorial-arrow w-14 h-[1.5px] border-t-2 border-dashed border-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)] rotate-[-36deg]" />

            {/* Finger 1 (bottom-left) */}
            <div className="map-tutorial-pinch-a absolute flex items-center justify-center">
              <span className="map-tutorial-pulse absolute w-10 h-10 rounded-full bg-white/45" />
              <span className="relative w-7 h-7 rounded-full bg-white/90 border-2 border-brand-600 shadow-lg flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
              </span>
            </div>

            {/* Finger 2 (top-right) */}
            <div className="map-tutorial-pinch-b absolute flex items-center justify-center">
              <span className="map-tutorial-pulse absolute w-10 h-10 rounded-full bg-white/45" />
              <span className="relative w-7 h-7 rounded-full bg-white/90 border-2 border-brand-600 shadow-lg flex items-center justify-center">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-600" />
              </span>
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center">
            {/* Motion trail line */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rotate-[-30deg] origin-left">
              <div className="map-tutorial-drag-trail h-1 rounded-full bg-gradient-to-r from-white/0 via-white/80 to-amber-300/95 -ml-7 shadow-sm" />
            </div>

            {/* Animated hand cursor */}
            <div className="map-tutorial-drag absolute flex items-center justify-center">
              <span className="map-tutorial-pulse absolute w-11 h-11 rounded-full bg-white/40" />
              <span className="relative w-9 h-9 rounded-full bg-white/90 text-stone-900 shadow-xl border border-stone-200 flex items-center justify-center text-base">
                <i className="fa-regular fa-hand-pointer" aria-hidden="true" />
              </span>
            </div>
          </div>
        )}

        {/* Minimal floating pill hint */}
        <div className="absolute top-11 left-1/2 -translate-x-1/2 bg-stone-900/75 backdrop-blur-[2px] text-white text-[11px] font-semibold px-3 py-1 rounded-full whitespace-nowrap shadow-md flex items-center gap-1.5">
          <i
            className={`fa-solid ${
              step.id === 'pinch' ? 'fa-up-right-and-down-left-from-center' : 'fa-hand-pointer'
            } text-[10px] text-amber-300`}
            aria-hidden="true"
          />
          <span>{step.text}</span>
        </div>
      </div>
    </div>
  )
}
