// اختيار المدة: أزرار سريعة + أي عدد ساعات ودقايق
import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ChoiceChip } from './ui'
import { fmtMins } from '../lib/dates'

const fmtChip = (m: number) => (m < 60 ? `${m}د` : `${m / 60}س`)

function Stepper({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center gap-1 rounded-xl border-[1.5px] border-line bg-card p-1">
      <button
        type="button"
        aria-label={`زوّد ${label}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className="flex h-10 w-10 items-center justify-center rounded-lg bg-chip text-ink disabled:opacity-40"
      >
        <Plus size={18} aria-hidden />
      </button>
      <span className="flex min-w-[64px] flex-1 flex-col items-center leading-tight" aria-live="polite">
        <span className="text-lg font-bold">{value}</span>
        <span className="text-[11px] text-muted">{unit}</span>
      </span>
      <button
        type="button"
        aria-label={`قلّل ${label}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="flex h-10 w-10 items-center justify-center rounded-lg bg-chip text-ink disabled:opacity-40"
      >
        <Minus size={18} aria-hidden />
      </button>
    </div>
  )
}

export function DurationPicker({
  value,
  onChange,
  presets = [15, 30, 60, 90, 120, 180],
  startCustom = false,
}: {
  value: number
  onChange: (mins: number) => void
  presets?: number[]
  startCustom?: boolean
}) {
  const [custom, setCustom] = useState(startCustom || !presets.includes(value))
  const h = Math.floor(value / 60)
  const m = value % 60
  const set = (hh: number, mm: number) => onChange(Math.max(5, hh * 60 + mm))

  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${presets.length + 1}, minmax(0, 1fr))` }}>
        {presets.map((p) => (
          <ChoiceChip
            key={p}
            on={!custom && value === p}
            onClick={() => {
              setCustom(false)
              onChange(p)
            }}
            className="px-0"
          >
            {fmtChip(p)}
          </ChoiceChip>
        ))}
        <ChoiceChip on={custom} onClick={() => setCustom(true)} className="px-0 text-[13px]">
          غيره
        </ChoiceChip>
      </div>
      {custom && (
        <div className="anim-drop flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-2">
            <Stepper label="الساعات" value={h} min={0} max={16} step={1} unit="ساعة" onChange={(v) => set(v, m)} />
            <Stepper label="الدقايق" value={m} min={0} max={45} step={15} unit="دقيقة" onChange={(v) => set(h, v)} />
          </div>
          <span className="text-center text-[13px] font-semibold text-accent-text">المدة: {fmtMins(value)}</span>
        </div>
      )}
    </div>
  )
}
