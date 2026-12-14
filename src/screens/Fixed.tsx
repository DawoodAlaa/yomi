// «حاجاتي الثابتة»: حاجات بتتكرر كل يوم أو في أيام معيّنة (زي الشغل 8 ساعات)
import { useState } from 'react'
import { Briefcase, ChevronLeft, Plus, X } from 'lucide-react'
import { PageTitle, SubScreen } from '../components/Layout'
import { Sheet } from '../components/Sheet'
import { DurationPicker } from '../components/DurationPicker'
import { ChoiceChip, Label, ghostBtn, inputCls, primaryBtn } from '../components/ui'
import { useSettings } from '../db/settings'
import {
  CATEGORIES,
  addRecurrence,
  changeRecurrenceFrom,
  daysLabel,
  ruleDays,
  stopRecurrenceFrom,
  useActiveRecurrences,
} from '../db/tasks'
import { withUndo } from '../db/undo'
import type { Category, Recurrence } from '../db/types'
import { WEEKDAY_NAMES, fmtMins, fmtTime, fromDateStr, weekdayIndex } from '../lib/dates'
import { awakeMins, logicalDay, logicalTodayStr } from '../lib/calc'
import { toast } from '../lib/toast'

const DAY_LETTER = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'] // السبت … الجمعة
const PRESETS: [string, number[]][] = [
  ['كل يوم', [0, 1, 2, 3, 4, 5, 6]],
  ['ماعدا الجمعة', [0, 1, 2, 3, 4, 5]],
  ['الحد لـ الخميس', [1, 2, 3, 4, 5]],
]
const DURS = [60, 120, 240, 360, 480]
const sameDays = (a: number[], b: number[]) => a.length === b.length && a.every((x) => b.includes(x))

function DaysPicker({ value, onChange }: { value: number[]; onChange: (d: number[]) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-7 gap-1">
        {WEEKDAY_NAMES.map((name, i) => {
          const on = value.includes(i)
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              aria-label={name}
              onClick={() => onChange(on ? value.filter((x) => x !== i) : [...value, i].sort())}
              className={`flex h-11 items-center justify-center rounded-full border-[1.5px] text-sm font-bold ${
                on ? 'border-primary bg-primary text-white' : 'border-line bg-card text-muted'
              }`}
            >
              {DAY_LETTER[i]}
            </button>
          )
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map(([label, days]) => (
          <ChoiceChip key={label} on={sameDays(value, days)} onClick={() => onChange(days)} className="px-3 text-[13px]">
            {label}
          </ChoiceChip>
        ))}
      </div>
      <span className="text-[13px] font-semibold text-accent-text">{value.length ? daysLabel(value) : 'اختار يوم واحد على الأقل'}</span>
    </div>
  )
}

/** الفورم المشترك بين الإضافة والتعديل */
function FixedFields({
  title,
  setTitle,
  cat,
  setCat,
  dur,
  setDur,
  days,
  setDays,
  time,
  setTime,
  idPrefix,
}: {
  title: string
  setTitle: (v: string) => void
  cat: Category
  setCat: (v: Category) => void
  dur: number
  setDur: (v: number) => void
  days: number[]
  setDays: (v: number[]) => void
  time: string
  setTime: (v: string) => void
  idPrefix: string
}) {
  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-title`}>إيه هي؟</Label>
        <input
          id={`${idPrefix}-title`}
          className={inputCls}
          value={title}
          placeholder="مثلاً: الشغل، الجيم، الجامعة"
          onChange={(e) => setTitle(e.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>بتاخد كام ساعة؟</Label>
        <DurationPicker value={dur} onChange={setDur} presets={DURS} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>في أنهي أيام؟</Label>
        <DaysPicker value={days} onChange={setDays} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>نوعها</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {CATEGORIES.map((c) => (
            <ChoiceChip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)} color={{ bg: `var(--cat-${c.id}-bg)`, fg: `var(--cat-${c.id}-fg)` }}>
              {c.label}
            </ChoiceChip>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${idPrefix}-time`}>بتبدأ الساعة كام؟ (اختياري)</Label>
        <div className="flex items-center gap-1">
          <input id={`${idPrefix}-time`} type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
          {time && (
            <button type="button" aria-label="شيل الساعة" onClick={() => setTime('')} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted">
              <X size={18} aria-hidden />
            </button>
          )}
        </div>
        {time && <span className="text-xs text-muted">لحد {fmtTime(endTime(time, dur))}</span>}
      </div>
    </>
  )
}

const endTime = (start: string, mins: number) => {
  const [h, m] = start.split(':').map(Number)
  const t = (h * 60 + m + mins) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

export default function Fixed() {
  const settings = useSettings()
  const today = logicalTodayStr()
  const todayIdx = weekdayIndex(fromDateStr(today))
  const list = useActiveRecurrences(today) ?? []
  const [editing, setEditing] = useState<Recurrence | null>(null)

  const [title, setTitle] = useState('')
  const [cat, setCat] = useState<Category>('work')
  const [dur, setDur] = useState(480)
  const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 5])
  const [time, setTime] = useState('')

  const add = async () => {
    const t = title.trim()
    if (!t || !days.length) return
    await addRecurrence({ title: t, durationMins: dur, category: cat, time: time || undefined, days, startDate: today })
    toast(`اتضافت «${t}» — ${fmtMins(dur)} ${daysLabel(days)}`, { tone: 'success' })
    setTitle('')
    setTime('')
  }

  // الحاجات الثابتة في كل يوم من أيام الأسبوع (من النهارده ورايح)
  const fixedOn = (wd: number) => list.filter((r) => ruleDays(r).includes(wd)).reduce((a, r) => a + r.durationMins, 0)
  const awakeOn = (wd: number) => {
    const d = logicalDay(new Date())
    d.setDate(d.getDate() + ((wd - todayIdx + 7) % 7))
    return awakeMins(settings.sleep, d)
  }
  const todayFixed = fixedOn(todayIdx)
  const todayAwake = awakeOn(todayIdx)

  return (
    <SubScreen back="/plan" backLabel="رجوع للخطة">
      <PageTitle title="حاجاتي الثابتة" sub="حاجات بتعملها كل يوم أو في أيام معيّنة، زي الشغل أو الجامعة. بتظهر لوحدها في يومك وبتتشال من وقتك الحر." />

      <section className="flex flex-col gap-3 rounded-[22px] bg-hero p-4 text-white">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-[#C7D0E4]">النهارده</span>
          <span className="text-xs text-[#C7D0E4]">صاحي {fmtMins(todayAwake)}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] text-[#C7D0E4]">الثابت بياخد</span>
          <span className="text-[26px] leading-tight font-bold">{fmtMins(todayFixed)}</span>
        </div>
        <span className="text-[13px] text-[#C7D0E4]">
          ويفضلك {fmtMins(Math.max(0, todayAwake - todayFixed))} لباقي حاجاتك
        </span>
        <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
          {WEEKDAY_NAMES.map((name, i) => {
            const f = fixedOn(i)
            const a = awakeOn(i)
            return (
              <div key={i} className="grid grid-cols-[52px_1fr_44px] items-center gap-2 text-xs">
                <span className={i === todayIdx ? 'font-bold text-white' : 'text-[#C7D0E4]'}>{name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-white/10">
                  <span className="bar-fill block h-full rounded-full bg-[#F7A23B]" style={{ width: `${Math.min(100, (f / (a || 1)) * 100)}%` }} />
                </span>
                <span className="text-end text-[#C7D0E4]">{Math.round((f / 60) * 10) / 10}س</span>
              </div>
            )
          })}
        </div>
      </section>

      {list.length === 0 && (
        <p className="m-0 rounded-2xl bg-card p-4 text-sm leading-relaxed text-muted">
          لسه مفيش حاجات ثابتة. ضيف شغلك أو أي حاجة بتتكرر تحت، وهتظهر لوحدها في «النهارده» و«الخطة» كل يوم.
        </p>
      )}
      {list.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => setEditing(r)}
          className="anim-item flex items-center gap-3 rounded-[18px] bg-card p-3.5 text-start"
        >
          <span
            aria-hidden
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
            style={{ background: `var(--cat-${r.category}-bg)`, color: `var(--cat-${r.category}-fg)` }}
          >
            <Briefcase size={20} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-[15px] font-bold">{r.title}</span>
            <span className="text-xs text-muted">
              {fmtMins(r.durationMins)} · {daysLabel(ruleDays(r))}
              {r.time ? ` · ${fmtTime(r.time)} ← ${fmtTime(endTime(r.time, r.durationMins))}` : ''}
            </span>
            {r.startDate > today && <span className="text-xs text-accent-text">بتبدأ {r.startDate}</span>}
          </span>
          <ChevronLeft size={18} className="text-muted" aria-hidden />
        </button>
      ))}

      <section className="flex flex-col gap-3 rounded-[18px] bg-card p-3.5">
        <h2 className="m-0 text-base font-bold">ضيف حاجة ثابتة</h2>
        <FixedFields
          idPrefix="fx"
          title={title}
          setTitle={setTitle}
          cat={cat}
          setCat={setCat}
          dur={dur}
          setDur={setDur}
          days={days}
          setDays={setDays}
          time={time}
          setTime={setTime}
        />
        <button type="button" className={primaryBtn} onClick={add} disabled={!title.trim() || !days.length}>
          <Plus size={18} aria-hidden />
          ضيف للحاجات الثابتة
        </button>
        <p className="m-0 text-xs leading-relaxed text-muted">
          بتبدأ من النهارده. كل يوم هتلاقيها في مهامك وتقدر تعلّم عليها، ولو يوم معيّن مش هتعملها امسحها «المرة دي بس».
        </p>
      </section>

      {editing && <FixedSheet r={editing} today={today} onClose={() => setEditing(null)} />}
    </SubScreen>
  )
}

function FixedSheet({ r, today, onClose }: { r: Recurrence; today: string; onClose: () => void }) {
  const [title, setTitle] = useState(r.title)
  const [cat, setCat] = useState<Category>(r.category)
  const [dur, setDur] = useState(r.durationMins)
  const [days, setDays] = useState<number[]>(ruleDays(r))
  const [time, setTime] = useState(r.time ?? '')
  const [askStop, setAskStop] = useState(false)
  const from = r.startDate > today ? r.startDate : today

  const save = async () => {
    if (!days.length) return
    await changeRecurrenceFrom(r.id, from, {
      title: title.trim() || r.title,
      category: cat,
      durationMins: dur,
      time: time || undefined,
      rule: days.length === 7 ? 'daily' : 'days',
      days: [...days].sort(),
      weekday: undefined,
    })
    toast('اتحفظت — التعديل من النهارده ورايح', { tone: 'success' })
    onClose()
  }
  const stop = async () => {
    await withUndo(['tasks', 'recurrences'], `اتوقفت «${r.title}» من النهارده`, () => stopRecurrenceFrom(r.id, from))
    onClose()
  }

  return (
    <Sheet title="تعديل حاجة ثابتة" onClose={onClose}>
      <FixedFields
        idPrefix="fxe"
        title={title}
        setTitle={setTitle}
        cat={cat}
        setCat={setCat}
        dur={dur}
        setDur={setDur}
        days={days}
        setDays={setDays}
        time={time}
        setTime={setTime}
      />
      <p className="m-0 text-xs text-muted">التعديل بيبدأ من النهارده، والأيام اللي فاتت بتفضل زي ما هي.</p>
      <button type="button" className={primaryBtn} onClick={save} disabled={!days.length}>
        احفظ
      </button>
      {!askStop ? (
        <button type="button" onClick={() => setAskStop(true)} className="min-h-11 text-sm font-semibold text-warn-fg">
          وقّفها (مش هعملها تاني)
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-3 text-[13px] font-semibold text-warn-fg">
          هتختفي من النهارده ورايح، واللي فات هيفضل في سجلك.
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={stop}>
              أيوه، وقّفها
            </button>
            <button type="button" className={ghostBtn} onClick={() => setAskStop(false)}>
              لأ
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
