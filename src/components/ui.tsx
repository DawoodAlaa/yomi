// قطع الواجهة اللي بتتكرر في كل الشاشات
import { useState, type ReactNode } from 'react'
import { Check, Repeat2, Target } from 'lucide-react'
import type { Category } from '../db/types'
import { catLabel } from '../db/tasks'
import { haptic } from '../lib/haptics'

/** زرار شكل «chip» بيتعلّم عليه */
export function ChoiceChip({
  on,
  onClick,
  children,
  className = '',
  color,
}: {
  on: boolean
  onClick: () => void
  children: ReactNode
  className?: string
  color?: { bg: string; fg: string } // لون مخصوص (للأنواع)
}) {
  const style = color
    ? { background: on ? color.bg : 'var(--card)', color: color.fg, borderColor: on ? color.fg : 'var(--line)' }
    : undefined
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      style={style}
      className={`min-h-11 rounded-xl border-[1.5px] px-2 text-sm font-semibold leading-tight ${
        color ? '' : on ? 'border-primary bg-[var(--cat-study-bg)] text-accent-text' : 'border-line bg-card text-ink'
      } ${className}`}
    >
      {children}
    </button>
  )
}

/** تبديل شكل «segmented» زي يوم/أسبوع/شهر */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 rounded-2xl bg-track p-1">
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${
            value === id ? 'bg-[var(--seg-on)] text-ink shadow-sm' : 'text-muted'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

/** مفتاح تشغيل/قفل */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        haptic()
        onChange(!on)
      }}
      className="flex h-11 w-14 shrink-0 items-center justify-center"
    >
      <span className={`relative h-7 w-12 rounded-full transition-colors ${on ? 'bg-primary' : 'bg-ring-off'}`}>
        <span
          className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-all ${
            on ? 'left-[3px]' : 'left-[23px]'
          }`}
        />
      </span>
    </button>
  )
}

/** دايرة العلامة بتاعة المهام */
export function RoundCheck({
  done,
  onClick,
  label,
  color = 'var(--primary)',
  square = false,
}: {
  done: boolean
  onClick: () => void
  label: string
  color?: string
  square?: boolean
}) {
  const [pop, setPop] = useState(false)
  return (
    <button
      type="button"
      onClick={() => {
        if (!done) {
          haptic()
          setPop(true)
        }
        onClick()
      }}
      aria-label={label}
      aria-pressed={done}
      className="flex h-11 w-11 shrink-0 items-center justify-center"
    >
      <span
        className={`flex items-center justify-center border-2 transition-colors duration-200 ${square ? 'h-6 w-6 rounded-lg' : 'h-[26px] w-[26px] rounded-full'} ${done && pop ? 'anim-pop' : ''}`}
        onAnimationEnd={() => setPop(false)}
        style={{ borderColor: done ? color : 'var(--ring-off)', background: done ? color : 'transparent' }}
      >
        {done && <Check size={14} strokeWidth={3.5} color="#fff" aria-hidden />}
      </span>
    </button>
  )
}

export function CategoryChip({ category }: { category: Category }) {
  return (
    <span
      className="rounded-full px-2 py-px text-xs font-semibold"
      style={{ background: `var(--cat-${category}-bg)`, color: `var(--cat-${category}-fg)` }}
    >
      {catLabel(category)}
    </span>
  )
}

export function GoalChip({ name }: { name: string }) {
  return (
    <span className="flex items-center gap-1 text-xs font-semibold text-accent-text">
      <Target size={12} strokeWidth={2.2} aria-hidden />
      {name}
    </span>
  )
}

export function RepeatLabel({ text }: { text: string }) {
  return (
    <span className="flex items-center gap-1 text-xs text-muted">
      <Repeat2 size={12} strokeWidth={2.2} aria-hidden />
      {text}
    </span>
  )
}

/** دايرة تقدم بسيطة */
export function Ring({
  size,
  stroke,
  frac,
  color,
  track,
  children,
}: {
  size: number
  stroke: number
  frac: number
  color: string
  track: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const C = 2 * Math.PI * r
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden className="block -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        {(
          <circle
            className="ring-arc"
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${(Math.max(0, Math.min(1, frac)) * C).toFixed(1)} ${C.toFixed(1)}`}
            opacity={frac > 0 ? 1 : 0}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  )
}

/** شريط تقدم */
export function Bar({ pct, color = 'var(--primary)', height = 6 }: { pct: number; color?: string; height?: number }) {
  return (
    <div className="overflow-hidden rounded-full bg-track" style={{ height }}>
      <div className="bar-fill h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }} />
    </div>
  )
}

export const inputCls =
  'min-h-12 w-full rounded-xl border-[1.5px] border-line bg-card px-3.5 text-[15px] text-ink placeholder:text-muted focus:border-primary focus:outline-none'

export const primaryBtn =
  'flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-[15px] font-bold text-white disabled:opacity-50'

export const ghostBtn =
  'flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-line bg-transparent px-3 text-sm font-semibold text-ink'

export function SectionHead({ title, meta }: { title: string; meta?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h2 className="m-0 text-[17px] font-bold">{title}</h2>
      {meta != null && <span className="text-[13px] text-muted">{meta}</span>}
    </div>
  )
}

export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-[13px] font-semibold text-muted">
      {children}
    </label>
  )
}
