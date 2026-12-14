import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

/** لوحة بتطلع من تحت (للتعديل) */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [closing, setClosing] = useState(false)
  // اقفل بحركة: اللوحة تنزل والخلفية تختفي
  const close = useCallback(() => {
    setClosing(true)
    setTimeout(onClose, 170)
  }, [onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [close])

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center" dir="rtl">
      <button
        type="button"
        aria-label="اقفل"
        onClick={close}
        className="absolute inset-0 cursor-default bg-black/45"
        style={{ animation: closing ? 'yomi-fade-out 170ms ease-in both' : 'yomi-fade-in 180ms ease-out' }}
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="relative flex max-h-[88vh] w-full max-w-[560px] flex-col rounded-t-3xl bg-bg text-ink shadow-2xl outline-none"
        style={{ animation: closing ? 'yomi-sheet-out 170ms ease-in both' : 'yomi-sheet-in 220ms cubic-bezier(0.2,0.8,0.2,1)' }}
      >
        <div className="flex items-center gap-2 px-5 pt-3 pb-2">
          <span aria-hidden className="absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full bg-ring-off" />
          <h2 className="m-0 mt-2 flex-1 text-lg font-bold">{title}</h2>
          <button type="button" aria-label="اقفل" onClick={close} className="mt-2 flex h-11 w-11 items-center justify-center text-muted">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div
          className="flex flex-col gap-3 overflow-y-auto px-5"
          style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body,
  )
}
