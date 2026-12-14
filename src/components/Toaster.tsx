import { useLocation } from 'react-router-dom'
import { Check, Undo2 } from 'lucide-react'
import { dismiss, useToasts } from '../lib/toast'

/** مكان الرسايل الصغيرة — فوق شريط التنقل */
export function Toaster() {
  const list = useToasts()
  const { pathname } = useLocation()
  const hasTabs = ['/', '/plan', '/dates', '/goals'].includes(pathname)
  if (!list.length) return null
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 z-40 flex flex-col items-center gap-2 px-4"
      style={{ bottom: hasTabs ? 'calc(84px + env(safe-area-inset-bottom))' : 'calc(20px + env(safe-area-inset-bottom))' }}
    >
      {list.map((t) => (
        <div
          key={t.id}
          role="status"
          className="pointer-events-auto flex w-full max-w-[420px] items-center gap-2 rounded-2xl bg-[#172033] py-1.5 ps-4 pe-1.5 text-sm font-semibold text-white shadow-xl"
          style={{ animation: 'yomi-toast-in 240ms cubic-bezier(0.2,0.8,0.2,1)' }}
        >
          {t.tone === 'success' && <Check size={16} className="shrink-0 text-[#7EE0B8]" aria-hidden />}
          <span className="flex-1 py-2">{t.text}</span>
          {t.undo && (
            <button
              type="button"
              onClick={async () => {
                dismiss(t.id)
                await t.undo?.()
              }}
              className="flex min-h-10 items-center gap-1 rounded-xl px-3 text-[#AFC2FF]"
            >
              <Undo2 size={16} aria-hidden />
              تراجع
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
