import { useEffect, useMemo, useState } from 'react'
import { toast } from '../lib/toast'
import { withUndo } from '../db/undo'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import {
  Bell,
  CalendarCheck,
  ChevronLeft,
  CirclePlay,
  Flame,
  Moon,
  Plus,
  RotateCcw,
  Settings as Gear,
  Sun,
  X,
} from 'lucide-react'
import { TabScreen } from '../components/Layout'
import { TaskRow } from '../components/TaskRow'
import { TaskSheet } from '../components/TaskSheet'
import { Confetti } from '../components/Confetti'
import { Bar, ChoiceChip, Ring, RoundCheck, SectionHead, ghostBtn, inputCls } from '../components/ui'
import type { Category } from '../db/types'
import { db } from '../db/db'
import { useSettings } from '../db/settings'
import { CATEGORIES, addTask, carryToToday, dismissCarry, toggleTask, useCarryOver, useDayTasks, type DayTask } from '../db/tasks'
import { useDeadlines } from '../db/deadlines'
import { useGoalNames } from '../db/goals'
import { addHabit, archiveHabit, doneDates, renameHabit, reorderHabits, toggleHabit, useHabits } from '../db/habits'
import { SortableList } from '../components/SortableList'
import { fmtDayLong, fmtMins, fmtTime, fromDateStr, toDateStr, weekdayIndex } from '../lib/dates'
import { deadlineBadge, deadlineTone, liveToday, logicalDay, reminderActive, streak } from '../lib/calc'
import { useLocalFlag, useNow } from '../lib/hooks'
import { useMorningText } from '../lib/summary'

const QUOTES = [
  'مش لازم يومك يبقى مثالي، لازم بس يتعمل.',
  'ساعة مذاكرة النهارده أحسن من 5 بكرة.',
  'اللي بيبني حاجة لنفسه، بيبدأ بيومه.',
  'خلّص أصعب مهمة الأول، والباقي هيمشي.',
]

const TONE_CLS = {
  warn: 'bg-warn-bg text-warn-fg',
  soon: 'bg-soon-bg text-soon-fg',
  blue: 'bg-[var(--cat-study-bg)] text-accent-text',
  past: 'bg-chip text-muted',
}

export default function Today() {
  const now = useNow(30000)
  const settings = useSettings()
  const day = logicalDay(now)
  const today = toDateStr(day)
  const tasks = useDayTasks(today)
  const carry = useCarryOver(today)
  const deadlines = useDeadlines(now)
  const goalNames = useGoalNames()
  const [msg, setMsg] = useState<string | null>(null)
  const [editing, setEditing] = useState<DayTask | null>(null)
  const [fire, setFire] = useState(0)

  useEffect(() => {
    if (!msg) return
    const id = setTimeout(() => setMsg(null), 6000)
    return () => clearTimeout(id)
  }, [msg])

  const list = tasks ?? []
  const left = list.filter((t) => !t.done).reduce((a, t) => a + t.durationMins, 0)
  const live = liveToday(settings.sleep, now, left)
  const doneCount = list.filter((t) => t.done).length
  const greeting = now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير'

  const upcoming = (deadlines ?? []).filter((d) => d.days >= 0)
  const nearest = upcoming[0]
  const otherReminders = settings.notifications.deadlines
    ? upcoming.slice(1).filter((d) => reminderActive(d.days, d.remindDaysBefore))
    : []

  return (
    <TabScreen>
      <header className="flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h1 className="m-0 text-[22px] leading-snug font-bold">{greeting} يا داوود</h1>
          <p className="m-0 text-[13px] text-muted">{fmtDayLong(now)}</p>
        </div>
        <Link
          to="/settings"
          aria-label="الإعدادات"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-card text-ink"
        >
          <Gear size={22} aria-hidden />
        </Link>
      </header>

      {/* الكارت الكبير: الوقت الحر */}
      <section aria-label="الوقت المتبقي" className="flex flex-col gap-2 rounded-3xl bg-hero px-5 pt-4 pb-3 text-white">
        <div className="flex items-center gap-[18px]">
          <Ring size={132} stroke={14} frac={live.frac} color="#F7A23B" track="#6B8DFF">
            <span className="text-xs text-[#C7D0E4]">فاضلك</span>
            <span className="text-[21px] leading-snug font-bold">{fmtMins(live.free)}</span>
            <span className="text-xs text-[#C7D0E4]">وقت حر</span>
          </Ring>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-[#C7D0E4]">صاحي لحد النوم</span>
              <span className="text-[17px] font-semibold">{fmtMins(live.awakeLeft)}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="flex items-center gap-1.5 text-xs text-[#C7D0E4]">
                <span className="h-[9px] w-[9px] rounded-full bg-[#F7A23B]" />
                مهام فاضلة
              </span>
              <span className="text-[17px] font-semibold">{fmtMins(left)}</span>
            </div>
          </div>
        </div>
        <Link to="/sleep" className="flex min-h-11 items-center gap-1.5 border-t border-white/10 text-xs text-[#C7D0E4]">
          <Moon size={14} aria-hidden />
          <span>
            نومك {fmtTime(live.sleepAt)}
            {settings.sleep.split.on && ` + قيلولة ${fmtTime(settings.sleep.split.from)}`} ·{' '}
            <span className="text-[#B9C8FF] underline">تعديل</span>
          </span>
        </Link>
        {live.overloaded && (
          <p className="m-0 mb-1.5 rounded-xl bg-[rgba(247,162,59,0.16)] px-3 py-2.5 text-[13px] font-medium text-[#FFD29A]">
            مهامك أكتر من وقتك النهارده — أجّل حاجة لبكرة.
          </p>
        )}
        {live.bedtime && (
          <p className="m-0 mb-1.5 rounded-xl bg-[rgba(107,141,255,0.18)] px-3 py-2.5 text-[13px] font-medium text-[#C9D6FF]">
            ميعاد نومك عدّى — كفاية كده النهارده، تصبح على خير.
          </p>
        )}
      </section>

      <MorningCard today={today} />
      {weekdayIndex(day) === 6 && <FridayCard today={today} />}

      {/* مهام متخلصتش */}
      {carry && carry.length > 0 && (
        <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
          <div className="flex items-center gap-2">
            <RotateCcw size={18} className="text-warn-fg" aria-hidden />
            <span className="text-sm font-bold">
              {carry.length === 1 ? 'مهمة متخلصتش امبارح' : `${carry.length} مهام متخلصتش امبارح`}
            </span>
          </div>
          <span className="text-[13px] leading-relaxed text-muted">{carry.map((c) => c.title).join(' · ')}</span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={async () => {
                await carryToToday(carry.map((c) => c.id), today)
                toast('اتنقلوا للنهارده', { tone: 'success' })
              }}
              className="min-h-11 flex-[2] rounded-xl bg-primary text-sm font-bold text-white"
            >
              انقلهم للنهارده
            </button>
            <button type="button" onClick={() => dismissCarry(carry.map((c) => c.id))} className={`${ghostBtn} flex-1`}>
              سيبهم
            </button>
          </div>
        </section>
      )}

      {/* أقرب معاد */}
      {nearest && (
        <Link to="/dates" className="flex items-center gap-3 rounded-[18px] bg-card py-3 ps-3 pe-3.5 text-ink">
          <DaysBadge days={nearest.days} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {(() => {
              const reminding = settings.notifications.deadlines && reminderActive(nearest.days, nearest.remindDaysBefore)
              const goal = nearest.goalId ? goalNames?.get(nearest.goalId) : undefined
              if (!reminding && !goal) return <span className="text-xs font-semibold text-muted">أقرب معاد</span>
              return (
                <span className={`flex items-center gap-1 text-xs font-semibold ${reminding ? 'text-warn-fg' : 'text-muted'}`}>
                  {reminding && <Bell size={13} fill="#F7A23B" aria-hidden />}
                  {[reminding && 'تذكير', goal && `مرتبط بـ ${goal}`].filter(Boolean).join(' · ')}
                </span>
              )
            })()}
            <span className="text-[15px] font-semibold">{nearest.title}</span>
            <span className="text-xs text-muted">{fmtDayLong(fromDateStr(nearest.date))}</span>
          </div>
          <ChevronLeft size={18} className="shrink-0 text-muted" aria-hidden />
        </Link>
      )}
      {otherReminders.map((d) => (
        <Link
          key={d.id}
          to="/dates"
          className="flex min-h-11 items-center gap-2 rounded-xl bg-warn-bg px-3 text-[13px] font-semibold text-warn-fg"
        >
          <Bell size={14} fill="#F7A23B" aria-hidden />
          التذكير شغال: {d.title} — {deadlineBadge(d.days).big} {deadlineBadge(d.days).unit}
        </Link>
      ))}

      {/* مهام النهارده */}
      <section className="flex flex-col gap-2.5">
        <SectionHead title="مهام النهارده" meta={list.length ? `${doneCount} من ${list.length} خلصت` : undefined} />
        <Bar pct={list.length ? (doneCount / list.length) * 100 : 0} />
        {msg && (
          <p role="status" className="anim-drop m-0 rounded-xl bg-success-bg px-3 py-2.5 text-[13px] font-semibold text-success-fg">
            {msg}
          </p>
        )}
        {tasks && list.length === 0 && (
          <div className="flex flex-col items-start gap-2 rounded-2xl bg-card p-4 text-sm text-muted">
            لسه مفيش مهام النهارده — ابدأ بحاجة واحدة.
          </div>
        )}
        {list.map((t) => (
          <TaskRow
            key={t.id}
            task={t}
            goalName={t.goalId ? goalNames?.get(t.goalId) : undefined}
            onToggle={async () => {
              const wasLast = !t.done && list.filter((x) => !x.done).length === 1
              const m = await toggleTask(t)
              setMsg(m)
              if (wasLast) {
                setFire((f) => f + 1)
                toast('خلصت كل مهام النهارده — عاش!', { tone: 'success' })
              } else if (m?.includes('← 100%')) setFire((f) => f + 1)
            }}
            onOpen={() => setEditing(t)}
            trailing={
              <Link
                to={`/focus?task=${encodeURIComponent(t.id)}`}
                aria-label={`ابدأ تركيز على: ${t.title}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-accent-text"
              >
                <CirclePlay size={22} aria-hidden />
              </Link>
            }
          />
        ))}
        <QuickAdd today={today} />
      </section>

      <HabitsCard today={today} />
      <MotivationCard today={day} />
      {editing && <TaskSheet task={editing} onClose={() => setEditing(null)} />}
      <Confetti fire={fire} />
    </TabScreen>
  )
}

function DaysBadge({ days }: { days: number }) {
  const b = deadlineBadge(days)
  return (
    <div
      aria-hidden
      className={`flex h-[52px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[14px] ${TONE_CLS[deadlineTone(days)]}`}
    >
      <span className={`${b.big.length > 3 ? 'text-[13px]' : 'text-xl'} leading-tight font-bold`}>{b.big}</span>
      {b.unit && <span className="text-[11px] font-semibold">{b.unit}</span>}
    </div>
  )
}

/** ملخص الصبح — بيظهر أول فتحة في اليوم لحد ما تقفله */
function MorningCard({ today }: { today: string }) {
  const settings = useSettings()
  const text = useMorningText()
  const [closed, close] = useLocalFlag(`yomi.morning.${today}`)
  if (!settings.notifications.morning.on || closed) return null
  return (
    <section className="flex items-start gap-3 rounded-[18px] bg-card p-3.5">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-flame-bg" aria-hidden>
        <Sun size={20} className="text-flame-fg" />
      </span>
      <div className="flex flex-1 flex-col gap-0.5">
        <span className="text-sm font-bold">ملخص الصبح</span>
        <span className="text-[13px] leading-relaxed text-muted">{text}</span>
      </div>
      <button type="button" aria-label="اقفل ملخص الصبح" onClick={close} className="-m-2 flex h-11 w-11 items-center justify-center text-muted">
        <X size={18} aria-hidden />
      </button>
    </section>
  )
}

function FridayCard({ today }: { today: string }) {
  const [closed, close] = useLocalFlag(`yomi.friday.${today}`)
  if (closed) return null
  return (
    <section className="flex items-center gap-2 rounded-[18px] bg-[var(--cat-study-bg)] p-1.5 ps-3.5 text-accent-text">
      <CalendarCheck size={20} aria-hidden />
      <Link to="/review" className="flex min-h-11 flex-1 items-center text-sm font-bold">
        النهارده الجمعة — وقت مراجعة الأسبوع
      </Link>
      <button type="button" aria-label="اقفل" onClick={close} className="flex h-11 w-11 items-center justify-center">
        <X size={18} aria-hidden />
      </button>
    </section>
  )
}

function HabitsCard({ today }: { today: string }) {
  const data = useHabits()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const todayDate = fromDateStr(today)
  const last7 = useMemo(() => Array.from({ length: 7 }, (_, i) => toDateStr(addDays(todayDate, i - 6))), [today]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!data) return null
  const { habits, logs } = data

  const add = async () => {
    const name = draft.trim()
    if (!name) return
    await addHabit(name)
    setDraft('')
  }

  return (
    <section className="flex flex-col gap-0.5 rounded-[18px] bg-card px-3.5 py-3">
      <div className="flex items-center justify-between pb-1.5">
        <h2 className="m-0 text-base font-bold">عاداتي</h2>
        <span className="flex items-center gap-2 text-xs text-muted">
          {habits.length > 0 && !editing && 'آخر 7 أيام'}
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="min-h-9 px-1 font-semibold text-accent-text"
          >
            {editing ? 'خلصت' : habits.length ? 'تعديل' : 'ضيف عادة'}
          </button>
        </span>
      </div>
      {habits.length === 0 && !editing && (
        <p className="m-0 pb-1 text-[13px] text-muted">ضيف عادة صغيرة تعملها كل يوم، زي «مشي نص ساعة».</p>
      )}
      {editing ? (
        <SortableList
          items={habits}
          onReorder={reorderHabits}
          render={(h, handle) => (
            <div className="flex min-h-12 items-center gap-1 border-t border-line">
              {handle}
              <input
                aria-label={`اسم العادة: ${h.name}`}
                className={`${inputCls} min-h-10 flex-1 text-sm`}
                defaultValue={h.name}
                onBlur={(e) => {
                  const v = e.target.value.trim()
                  if (v && v !== h.name) renameHabit(h.id, v)
                }}
              />
              <button
                type="button"
                aria-label={`امسح عادة: ${h.name}`}
                onClick={() => withUndo(['habits'], `اتشالت «${h.name}»`, () => archiveHabit(h))}
                className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
              >
                <X size={18} aria-hidden />
              </button>
            </div>
          )}
        />
      ) : (
        habits.map((h) => {
          const set = doneDates(logs, h.id)
          const doneToday = set.has(today)
          const st = streak((d) => set.has(d), todayDate)
          return (
            <div key={h.id} className="flex min-h-12 items-center gap-2 border-t border-line">
              <span className="-ms-2.5">
                <RoundCheck
                  square
                  done={doneToday}
                  color="#10A37F"
                  onClick={() => toggleHabit(h.id, today, !doneToday)}
                  label={(doneToday ? 'إلغاء: ' : 'عملتها النهارده: ') + h.name}
                />
              </span>
              <span className="min-w-0 flex-1 text-sm font-medium">{h.name}</span>
              <div aria-hidden className="flex gap-[3px]">
                {last7.map((d) => (
                  <span key={d} className="h-2 w-2 rounded-[3px]" style={{ background: set.has(d) ? '#10A37F' : 'var(--dot-off)' }} />
                ))}
              </div>
              <span
                className="flex w-[46px] items-center justify-end gap-[3px] text-[13px] font-bold"
                style={{ color: st >= 3 ? '#E0851B' : 'var(--muted)' }}
                aria-label={`${st} أيام ورا بعض`}
              >
                <Flame size={13} strokeWidth={2.2} aria-hidden />
                {st}
              </span>
            </div>
          )
        })
      )}
      {editing && (
        <div className="flex gap-2 border-t border-line pt-2.5">
          <label htmlFor="habit-input" className="sr-only">
            عادة جديدة
          </label>
          <input
            id="habit-input"
            className={inputCls}
            value={draft}
            placeholder="مثلاً: قراءة 15 دقيقة"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
          />
          <button type="button" onClick={add} className="min-h-12 shrink-0 rounded-xl bg-[var(--cat-study-bg)] px-4 text-sm font-bold text-accent-text">
            ضيف
          </button>
        </div>
      )}
    </section>
  )
}

/** الجملة اليومية + عدد الأيام اللي إنت ملتزم فيها ورا بعض */
function MotivationCard({ today }: { today: Date }) {
  const activeDays = useLiveQuery(async () => {
    const [tasks, logs] = await Promise.all([db.tasks.filter((t) => t.done).toArray(), db.habitLogs.toArray()])
    return new Set([...tasks.map((t) => t.date), ...logs.filter((l) => l.done).map((l) => l.date)])
  }, [])
  const st = activeDays ? streak((d) => activeDays.has(d), today) : 0
  return (
    <section className="flex items-center gap-3.5 rounded-[18px] bg-card px-4 py-3.5">
      <div aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-flame-bg">
        <Flame size={22} color="#E0851B" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="m-0 text-[15px] leading-normal font-semibold">{QUOTES[new Date().getDate() % QUOTES.length]}</p>
        {st >= 2 && <span className="text-xs font-medium text-flame-fg">ملتزم {st} أيام ورا بعض — كمّل!</span>}
      </div>
    </section>
  )
}

/** ضيف مهمة للنهارده من غير ما تروح «الخطة» */
function QuickAdd({ today }: { today: string }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [dur, setDur] = useState(30)
  const [cat, setCat] = useState<Category>('study')
  const add = async () => {
    const t = title.trim()
    if (!t) return
    await addTask({ title: t, date: today, durationMins: dur, category: cat, repeat: 'once' })
    toast(`اتضافت «${t}»`, { tone: 'success' })
    setTitle('')
  }
  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-line text-sm font-semibold text-accent-text"
      >
        <Plus size={16} aria-hidden />
        ضيف مهمة للنهارده
      </button>
    )
  return (
    <section className="anim-drop flex flex-col gap-2.5 rounded-2xl bg-card p-3">
      <div className="flex gap-2">
        <label htmlFor="quick-add" className="sr-only">
          مهمة جديدة للنهارده
        </label>
        <input
          id="quick-add"
          autoFocus
          className={inputCls}
          value={title}
          placeholder="عايز تعمل إيه؟"
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <button
          type="button"
          aria-label="اقفل"
          onClick={() => setOpen(false)}
          className="flex h-12 w-11 shrink-0 items-center justify-center text-muted"
        >
          <X size={18} aria-hidden />
        </button>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {(
          [
            [30, '30د'],
            [60, '1س'],
            [90, '1.5س'],
            [120, '2س'],
          ] as const
        ).map(([m, l]) => (
          <ChoiceChip key={m} on={dur === m} onClick={() => setDur(m)}>
            {l}
          </ChoiceChip>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {CATEGORIES.map((c) => (
          <ChoiceChip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)} color={{ bg: `var(--cat-${c.id}-bg)`, fg: `var(--cat-${c.id}-fg)` }}>
            {c.label}
          </ChoiceChip>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={add}
          disabled={!title.trim()}
          className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary text-sm font-bold text-white disabled:opacity-50"
        >
          <Plus size={16} aria-hidden />
          ضيف
        </button>
        <Link to="/plan" className="flex min-h-11 items-center px-2 text-[13px] font-semibold text-accent-text">
          خيارات أكتر في «الخطة»
        </Link>
      </div>
    </section>
  )
}
