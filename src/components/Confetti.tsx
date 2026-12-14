import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'

const COLORS = ['#2F5BEA', '#F7A23B', '#3CCB9A', '#8B5CF6', '#6B8DFF', '#F59E3B']

/** احتفال صغير: كل ما الرقم `fire` يزيد، بتطلع حتت ملونة */
export function Confetti({ fire }: { fire: number }) {
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!fire) return
    setShown(fire)
    const id = setTimeout(() => setShown(0), 1700)
    return () => clearTimeout(id)
  }, [fire])

  const pieces = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 34 + Math.random() * 0.4
        const dist = 120 + Math.random() * 140
        return {
          left: 50 + (Math.random() - 0.5) * 10,
          dx: `${Math.cos(angle) * dist}px`,
          dy: `${Math.sin(angle) * dist * 0.8 + 160}px`,
          rot: `${Math.random() * 720 - 360}deg`,
          color: COLORS[i % COLORS.length],
          w: 6 + Math.random() * 5,
          h: 8 + Math.random() * 8,
          delay: Math.random() * 120,
          round: Math.random() > 0.6,
        }
      }),
    [shown], // eslint-disable-line react-hooks/exhaustive-deps
  )

  if (!shown || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
  return createPortal(
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-[28%] z-50 h-0">
      {pieces.map((p, i) => (
        <span
          key={`${shown}-${i}`}
          className="absolute"
          style={
            {
              left: `${p.left}%`,
              width: p.w,
              height: p.h,
              background: p.color,
              borderRadius: p.round ? '50%' : 2,
              '--dx': p.dx,
              '--dy': p.dy,
              '--rot': p.rot,
              animation: `yomi-confetti 1400ms cubic-bezier(0.15,0.7,0.3,1) ${p.delay}ms both`,
            } as CSSProperties
          }
        />
      ))}
    </div>,
    document.body,
  )
}
