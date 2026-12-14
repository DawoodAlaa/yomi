import { useState } from 'react'
import { toast } from '../lib/toast'
import { withUndo } from '../db/undo'
import { Link, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays, addMonths, endOfMonth, format, startOfMonth } from 'date-fns'
import { Briefcase, CalendarCheck, ChevronLeft, ChevronRight, Moon, Plus, X } from 'lucide-react'
import { PageTitle, TabScreen } from '../components/Layout'
import { TaskRow } from '../components/TaskRow'
import { TaskSheet } from '../components/TaskSheet'
import { DurationPicker } from '../components/DurationPicker'
import { ChoiceChip, RoundCheck, Segmented, SectionHead, Label, inputCls, primaryBtn, ghostBtn } from '../components/ui'
import { db, newId } from '../db/db'
import { useSettings } from '../db/settings'
import {
  CATEGORIES,
  addTask,
  daysLabel,
  deleteTask,
  ruleDays,
  toggleTask,
  useActiveRecurrences,
  useTasksInRange,
  type AddTaskInput,
  type DayTask,
} from '../db/tasks'
import { useGoals } from '../db/goals'
import type { Category, Energy } from '../db/types'
import {
  LOCALE,
  WEEKDAY_NAMES,
  fmtDayMonth,
  fmtMins,
  fmtTime,
  fromDateStr,
  toDateStr,
  weekDays,
  weekStart,
  weekdayIndex,
} from '../lib/dates'
import { awakeMins, logicalTodayStr, planDay, timesFor } from '../lib/calc'

type View = 'day' | 'week' | 'month'

const TIPS: Record<Energy, string> = {
  high: 'طاقتك عالية؟ حط المذاكرة الصعبة أول اليوم.',
  mid: 'يوم عادي: مهمة كبيرة واحدة + الحاجات الصغيرة حواليها.',
  low: 'خليها خفيفة: مهمة واحدة مهمة، والباقي يتأجل من غير ذنب.',
}
const REPEATS: [AddTaskInput['repeat'], string][] = [
  ['once', 'مرة واحدة'],
  ['daily', 'كل يوم'],
  ['exceptFriday', 'ماعدا الجمعة'],
  ['weekly', 'كل أسبوع'],
]
const SHORT_DAYS = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة']

const sumBy = (list: DayTask[]) => {
  const o: Record<Category, number> = { study: 0, work: 0, project: 0, personal: 0 }
  list.forEach((t) => (o[t.category] += t.durationMins))
  return o
}

/** شريط ملوّن بالأنواع */
function StackBar({ list, awake, track, height = 10 }: { list: DayTask[]; awake: number; track: string; height?: number }) {
  const o = sumBy(list)
  return (
    <span className="flex w-full overflow-hidden rounded-full" style={{ background: track, height }}>
      {CATEGORIES.map((c) => (
        <span key={c.id} className="bar-fill" style={{ width: `${Math.min(100, (o[c.id] / (awake || 1)) * 100)}%`, background: c.bar }} />
      ))}
    </span>
  )
}

export default function Plan() {
  const settings = useSettings()
  const [params, setParams] = useSearchParams()
  const today = logicalTodayStr()
  const view: View = (params.get('view') as View) || settings.defaultPlanView
  const sel = params.get('date') || today
  const target = view === 'day' ? today : sel
  const targetDate = fromDateStr(target)

  const go = (patch: { view?: View; date?: string }) => {
    const next = new URLSearchParams(params)
    if (patch.view) next.set('view', patch.view)
    if (patch.date) next.set('date', patch.date)
    setParams(next, { replace: true })
  }

  // نجيب مهام الشهر كله أو الأسبوع (عشان النقط والأشرطة)
  const wk = weekDays(fromDateStr(sel))
  const mStart = startOfMonth(fromDateStr(sel))
  const rangeStart = view === 'month' ? toDateStr(mStart) : view === 'week' ? toDateStr(wk[0]) : target
  const rangeEnd = view === 'month' ? toDateStr(endOfMonth(mStart)) : view === 'week' ? toDateStr(wk[6]) : target
  const tasks = useTasksInRange(rangeStart, rangeEnd) ?? []
  const byDate = (d: string) => tasks.filter((t) => t.date === d)

  const dayList = byDate(target)
  const planned = dayList.reduce((a, t) => a + t.durationMins, 0)
  const { awake, free, overload } = planDay(settings.sleep, targetDate, planned)
  const times = timesFor(settings.sleep, targetDate)

  let targetTitle = 'خطة النهارده'
  if (target !== today) {
    targetTitle = view === 'month' ? `خطة ${fmtDayMonth(targetDate)}` : `خطة يوم ${WEEKDAY_NAMES[weekdayIndex(targetDate)]}`
  }

  return (
    <TabScreen>
      <PageTitle title="خطتي" sub="خطّط على مزاجك: يوم، أسبوع، أو شهر" />
      <Segmented
        label="نوع الخطة"
        value={view}
        options={[
          ['day', 'يوم'],
          ['week', 'أسبوع'],
          ['month', 'شهر'],
        ]}
        onChange={(v) => go({ view: v })}
      />

      {view === 'day' && <EnergyPicker date={today} />}
      {view === 'week' && (
        <WeekView
          days={wk}
          today={today}
          sel={sel}
          byDate={byDate}
          awakeOf={(d) => awakeMins(settings.sleep, d)}
          onPick={(d) => go({ date: d })}
        />
      )}
      {view === 'month' && <MonthView sel={sel} today={today} hasTasks={(d) => byDate(d).length > 0} onPick={(d) => go({ date: d })} />}

      {/* ملخص اليوم المختار */}
      <section aria-label="ملخص الوقت" className="flex flex-col gap-2.5 rounded-[22px] bg-hero p-4 text-white">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="m-0 text-base font-bold">{targetTitle}</h2>
          <span className="text-xs text-[#C7D0E4]">صاحي {fmtMins(awake)}</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[13px] text-[#C7D0E4]">فاضلك</span>
          <span className="text-[28px] leading-tight font-bold">{fmtMins(free)}</span>
          <span className="text-[13px] text-[#C7D0E4]">وقت حر</span>
        </div>
        <StackBar list={dayList} awake={awake} track="rgba(255,255,255,0.12)" />
        <span className="text-xs text-[#C7D0E4]">متخطط {fmtMins(planned)} من يومك (بعد خصم النوم)</span>
        <Link to="/sleep" className="flex min-h-9 items-center gap-1.5 text-xs text-[#C7D0E4]">
          <Moon size={14} aria-hidden />
          <span>
            صاحي {fmtTime(times.wake)} ← نايم {fmtTime(times.sleep)} · <span className="text-[#B9C8FF] underline">تعديل</span>
          </span>
        </Link>
        {overload && (
          <p className="m-0 rounded-xl bg-[rgba(247,162,59,0.16)] px-3 py-2.5 text-[13px] font-medium text-[#FFD29A]">
            الخطة أكبر من وقتك — شيل أو أجّل حاجة.
          </p>
        )}
      </section>

      <FixedLink today={today} />
      <AddForm date={target} label={view === 'day' ? 'ضيف للنهارده' : 'ضيف للخطة'} />

      <SectionHead title="المتخطط" meta={`${dayList.length} مهام · ${fmtMins(planned)}`} />
      {dayList.length === 0 && (
        <p className="m-0 rounded-2xl bg-card p-4 text-sm text-muted">لسه مفيش حاجة متخططة لليوم ده — ابدأ بحاجة واحدة.</p>
      )}
      <PlannedList list={dayList} />

      {view !== 'day' && (
        <PeriodGoals
          scope={view}
          period={view === 'week' ? toDateStr(weekStart(fromDateStr(sel))) : format(fromDateStr(sel), 'yyyy-MM')}
        />
      )}
    </TabScreen>
  )
}

function EnergyPicker({ date }: { date: string }) {
  const meta = useLiveQuery(() => db.dayMeta.get(date), [date])
  const energy: Energy = meta?.energy ?? 'mid'
  return (
    <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
      <span className="text-[15px] font-bold">طاقتك النهارده عاملة إزاي؟</span>
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ['high', 'عالية'],
            ['mid', 'متوسطة'],
            ['low', 'قليلة'],
          ] as const
        ).map(([id, label]) => (
          <ChoiceChip key={id} on={energy === id} onClick={() => db.dayMeta.put({ date, energy: id })}>
            {label}
          </ChoiceChip>
        ))}
      </div>
      <p className="m-0 text-[13px] text-muted">{TIPS[energy]}</p>
    </section>
  )
}

function WeekView({
  days,
  today,
  sel,
  byDate,
  awakeOf,
  onPick,
}: {
  days: Date[]
  today: string
  sel: string
  byDate: (d: string) => DayTask[]
  awakeOf: (d: Date) => number
  onPick: (d: string) => void
}) {
  const total = days.reduce((a, d) => a + byDate(toDateStr(d)).reduce((x, t) => x + t.durationMins, 0), 0)
  const isThis = days.some((d) => toDateStr(d) === today)
  return (
    <>
      <section className="flex flex-col gap-1.5 rounded-[18px] bg-card p-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="الأسبوع اللي فات"
            onClick={() => onPick(toDateStr(addDays(days[0], -7)))}
            className="flex h-11 w-9 items-center justify-center text-muted"
          >
            <ChevronRight size={20} aria-hidden />
          </button>
          <div className="flex flex-1 flex-col">
            <h2 className="m-0 text-base font-bold">{isThis ? 'الأسبوع ده' : `أسبوع ${fmtDayMonth(days[0])}`}</h2>
            <span className="text-xs text-muted">{Math.round((total / 60) * 10) / 10} ساعة · دوس على يوم تخططه</span>
          </div>
          <button
            type="button"
            aria-label="الأسبوع الجاي"
            onClick={() => onPick(toDateStr(addDays(days[0], 7)))}
            className="flex h-11 w-9 items-center justify-center text-muted"
          >
            <ChevronLeft size={20} aria-hidden />
          </button>
        </div>
        {days.map((d, i) => {
          const ds = toDateStr(d)
          const list = byDate(ds)
          const mins = list.reduce((a, t) => a + t.durationMins, 0)
          const on = ds === sel
          const isToday = ds === today
          return (
            <button
              key={ds}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(ds)}
              className={`grid min-h-11 grid-cols-[56px_1fr_40px] items-center gap-2 rounded-xl border-[1.5px] px-2 ${
                on ? 'border-primary bg-[var(--cat-study-bg)]' : 'border-transparent'
              }`}
            >
              <span className={`text-start text-sm ${isToday ? 'font-bold text-accent-text' : 'font-medium'}`}>
                {WEEKDAY_NAMES[i]}
              </span>
              <StackBar list={list} awake={awakeOf(d)} track="var(--track)" />
              <span className="text-end text-[13px] font-semibold text-muted">{Math.round((mins / 60) * 10) / 10}س</span>
            </button>
          )
        })}
      </section>
      <Link to="/review" className="flex items-center gap-3 rounded-[18px] bg-card p-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--cat-study-bg)]" aria-hidden>
          <CalendarCheck size={22} className="text-accent-text" />
        </span>
        <span className="flex flex-1 flex-col">
          <span className="text-[15px] font-bold">مراجعة الأسبوع</span>
          <span className="text-xs text-muted">كل جمعة: خلصت كام، ذاكرت قد إيه، وإيه اللي اتأجّل</span>
        </span>
        <ChevronLeft size={18} className="text-muted" aria-hidden />
      </Link>
    </>
  )
}

function MonthView({
  sel,
  today,
  hasTasks,
  onPick,
}: {
  sel: string
  today: string
  hasTasks: (d: string) => boolean
  onPick: (d: string) => void
}) {
  const first = startOfMonth(fromDateStr(sel))
  const offset = weekdayIndex(first)
  const count = endOfMonth(first).getDate()
  const cells: (Date | null)[] = [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: count }, (_, i) => addDays(first, i)),
  ]
  const moveMonth = (n: number) => {
    const m = addMonths(first, n)
    const t = fromDateStr(today)
    onPick(toDateStr(m.getMonth() === t.getMonth() && m.getFullYear() === t.getFullYear() ? t : m))
  }
  return (
    <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3">
      <div className="flex items-center justify-between gap-2">
        <button type="button" aria-label="الشهر اللي فات" onClick={() => moveMonth(-1)} className="flex h-11 w-9 items-center justify-center text-muted">
          <ChevronRight size={20} aria-hidden />
        </button>
        <div className="flex flex-1 flex-col">
          <h2 className="m-0 text-base font-bold">{first.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}</h2>
          <span className="text-xs text-muted">دوس على يوم تخططه</span>
        </div>
        <button type="button" aria-label="الشهر الجاي" onClick={() => moveMonth(1)} className="flex h-11 w-9 items-center justify-center text-muted">
          <ChevronLeft size={20} aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-muted">
        {SHORT_DAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <span key={`b${i}`} />
          const ds = toDateStr(d)
          const on = ds === sel
          const isToday = ds === today
          const dot = hasTasks(ds)
          return (
            <button
              key={ds}
              type="button"
              aria-pressed={on}
              aria-label={`يوم ${d.getDate()}`}
              onClick={() => onPick(ds)}
              className={`flex h-11 flex-col items-center justify-center rounded-xl border-[1.5px] text-sm ${
                on
                  ? 'border-primary bg-primary font-bold text-white'
                  : isToday
                    ? 'border-primary font-bold'
                    : `border-transparent font-medium ${ds < today ? 'text-muted' : ''}`
              }`}
            >
              {d.getDate()}
              <span
                className="h-1 w-1 rounded-full"
                style={{ background: dot ? (on ? '#fff' : 'var(--primary)') : 'transparent' }}
              />
            </button>
          )
        })}
      </div>
    </section>
  )
}

function AddForm({ date, label }: { date: string; label: string }) {
  const goals = useGoals() ?? []
  const [title, setTitle] = useState('')
  const [dur, setDur] = useState(60)
  const [cat, setCat] = useState<Category>('study')
  const [repeat, setRepeat] = useState<AddTaskInput['repeat']>('once')
  const [time, setTime] = useState('')
  const [goalId, setGoalId] = useState('')
  const [itemId, setItemId] = useState('')
  const [more, setMore] = useState(false)
  const goal = goals.find((g) => g.id === goalId)

  const add = async () => {
    const t = title.trim()
    if (!t) return
    await addTask({
      title: t,
      date,
      durationMins: dur,
      category: cat,
      time: time || undefined,
      goalId: goalId || undefined,
      goalItemId: repeat === 'once' ? itemId || undefined : undefined,
      repeat,
    })
    toast(label === 'ضيف للنهارده' ? `اتضافت «${t}» للنهارده` : `اتضافت «${t}» للخطة`, { tone: 'success' })
    setTitle('')
    setItemId('')
  }

  return (
    <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
      <label htmlFor="task-input" className="text-[15px] font-bold">
        عايز تعمل إيه؟
      </label>
      <input
        id="task-input"
        className={inputCls}
        value={title}
        placeholder="مثلاً: مذاكرة الوحدة 4"
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
      />
      <Label>هتاخد قد إيه؟</Label>
      <DurationPicker value={dur} onChange={setDur} presets={[15, 30, 60, 90, 120]} />
      <Label>نوعها</Label>
      <div className="grid grid-cols-4 gap-1.5">
        {CATEGORIES.map((c) => (
          <ChoiceChip
            key={c.id}
            on={cat === c.id}
            onClick={() => setCat(c.id)}
            color={{ bg: `var(--cat-${c.id}-bg)`, fg: `var(--cat-${c.id}-fg)` }}
          >
            {c.label}
          </ChoiceChip>
        ))}
      </div>
      <Label>بتتكرر؟</Label>
      <div className="grid grid-cols-4 gap-1.5">
        {REPEATS.map(([id, l]) => (
          <ChoiceChip key={id} on={repeat === id} onClick={() => setRepeat(id)} className="text-[13px]">
            {l}
          </ChoiceChip>
        ))}
      </div>

      {!more ? (
        <button type="button" onClick={() => setMore(true)} className="min-h-11 text-start text-sm font-semibold text-accent-text">
          + ميعاد أو ربط بهدف (اختياري)
        </button>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-xl bg-bg p-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="task-time" className="w-16 shrink-0 text-[13px] font-semibold text-muted">
              الساعة
            </label>
            <input id="task-time" type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
            {time && (
              <button type="button" aria-label="شيل الساعة" onClick={() => setTime('')} className="flex h-11 w-11 shrink-0 items-center justify-center text-muted">
                <X size={18} aria-hidden />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="task-goal" className="w-16 shrink-0 text-[13px] font-semibold text-muted">
              الهدف
            </label>
            <select
              id="task-goal"
              className={inputCls}
              value={goalId}
              onChange={(e) => {
                setGoalId(e.target.value)
                setItemId('')
              }}
            >
              <option value="">من غير هدف</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>
          {goal && repeat === 'once' && goal.items.some((i) => !i.done) && (
            <div className="flex items-center gap-2">
              <label htmlFor="task-item" className="w-16 shrink-0 text-[13px] font-semibold text-muted">
                الجزء
              </label>
              <select
                id="task-item"
                className={inputCls}
                value={itemId}
                onChange={(e) => {
                  setItemId(e.target.value)
                  const it = goal.items.find((i) => i.id === e.target.value)
                  if (it && !title.trim()) setTitle(it.title)
                }}
              >
                <option value="">من غير جزء معيّن</option>
                {goal.items
                  .filter((i) => !i.done)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.title}
                    </option>
                  ))}
              </select>
            </div>
          )}
          {itemId && <span className="text-xs text-muted">لما تخلّص المهمة دي، الجزء ده هيتعلّم في «أهدافي» لوحده.</span>}
        </div>
      )}

      <button type="button" className={primaryBtn} onClick={add} disabled={!title.trim()}>
        <Plus size={18} aria-hidden />
        {label}
      </button>
    </section>
  )
}

function PlannedList({ list }: { list: DayTask[] }) {
  const goals = useGoals()
  const names = new Map((goals ?? []).map((g) => [g.id, g.title]))
  const [confirm, setConfirm] = useState<string | null>(null)
  const [editing, setEditing] = useState<DayTask | null>(null)
  return (
    <div className="flex flex-col gap-2">
      {editing && <TaskSheet task={editing} onClose={() => setEditing(null)} />}
      {list.map((t) => (
        <div key={t.id} className="flex flex-col gap-1.5">
          <TaskRow
            task={t}
            goalName={t.goalId ? names.get(t.goalId) : undefined}
            onToggle={() => toggleTask(t)}
            onOpen={() => setEditing(t)}
            trailing={
              <button
                type="button"
                aria-label={`امسح: ${t.title}`}
                onClick={() => (t.recurrenceId ? setConfirm(confirm === t.id ? null : t.id) : withUndo(['tasks', 'recurrences'], `اتمسحت «${t.title}»`, () => deleteTask(t)))}
                className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
              >
                <X size={18} aria-hidden />
              </button>
            }
          />
          {confirm === t.id && (
            <div className="flex flex-col gap-2 rounded-2xl bg-warn-bg p-3 text-[13px] font-semibold text-warn-fg">
              دي مهمة بتتكرر. تمسح إيه؟
              <div className="grid grid-cols-3 gap-2">
                <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={() => withUndo(['tasks', 'recurrences'], `اتمسحت «${t.title}» المرة دي`, () => deleteTask(t, 'one'))}>
                  المرة دي بس
                </button>
                <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={() => withUndo(['tasks', 'recurrences'], `اتمسحت «${t.title}» من النهارده ورايح`, () => deleteTask(t, 'all'))}>
                  كل المرات
                </button>
                <button type="button" className={ghostBtn} onClick={() => setConfirm(null)}>
                  ولا حاجة
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function PeriodGoals({ scope, period }: { scope: 'week' | 'month'; period: string }) {
  const goals = useLiveQuery(() => db.periodGoals.where('[scope+period]').equals([scope, period]).toArray(), [scope, period])
  const [draft, setDraft] = useState('')
  const add = async () => {
    const text = draft.trim()
    if (!text) return
    await db.periodGoals.add({ id: newId(), scope, period, text, done: false })
    setDraft('')
  }
  return (
    <section className="flex flex-col gap-1 rounded-[18px] bg-card p-3.5">
      <h2 className="m-0 pb-1 text-base font-bold">{scope === 'month' ? 'أهداف الشهر' : 'أهداف الأسبوع'}</h2>
      {goals?.length === 0 && <p className="m-0 text-[13px] text-muted">حط 2 أو 3 حاجات عايز توصلها.</p>}
      {goals?.map((g) => (
        <div key={g.id} className="flex items-center gap-1 border-b border-line last:border-0">
          <RoundCheck done={g.done} onClick={() => db.periodGoals.update(g.id, { done: !g.done })} label={(g.done ? 'إلغاء: ' : 'خلصت: ') + g.text} />
          <span className={`flex-1 text-sm ${g.done ? 'text-done-ink line-through' : ''}`}>{g.text}</span>
          <button type="button" aria-label={`امسح: ${g.text}`} onClick={() => withUndo(['periodGoals'], `اتمسح «${g.text}»`, () => db.periodGoals.delete(g.id))} className="flex h-11 w-11 items-center justify-center text-muted">
            <X size={16} aria-hidden />
          </button>
        </div>
      ))}
      <div className="flex gap-2 pt-2">
        <label htmlFor="goal-input" className="sr-only">
          هدف جديد
        </label>
        <input
          id="goal-input"
          className={inputCls}
          value={draft}
          placeholder="ضيف هدف جديد…"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button type="button" onClick={add} className="min-h-12 shrink-0 rounded-xl bg-[var(--cat-study-bg)] px-4 text-sm font-bold text-accent-text">
          ضيف
        </button>
      </div>
    </section>
  )
}

/** لينك «حاجاتي الثابتة» وملخص صغير ليها */
function FixedLink({ today }: { today: string }) {
  const list = useActiveRecurrences(today) ?? []
  const summary = list.length
    ? list
        .slice(0, 2)
        .map((r) => `${r.title} ${fmtMins(r.durationMins)} (${daysLabel(ruleDays(r))})`)
        .join(' · ') + (list.length > 2 ? ` +${list.length - 2}` : '')
    : 'الشغل وأي حاجة بتتكرر — حدد ساعاتها وأيامها مرة واحدة'
  return (
    <Link to="/fixed" className="flex items-center gap-3 rounded-[18px] bg-card p-3.5">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--cat-work-bg)]" aria-hidden>
        <Briefcase size={22} className="text-[var(--cat-work-fg)]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-[15px] font-bold">حاجاتي الثابتة</span>
        <span className="truncate text-xs text-muted">{summary}</span>
      </span>
      <ChevronLeft size={18} className="text-muted" aria-hidden />
    </Link>
  )
}
