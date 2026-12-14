import { useEffect, useState } from 'react'
import { toast } from '../lib/toast'
import { useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { PageTitle, SubScreen } from '../components/Layout'
import { Bar, Ring, inputCls, primaryBtn, ghostBtn } from '../components/ui'
import { db } from '../db/db'
import { useSettings } from '../db/settings'
import { moveTask, useTasksInRange } from '../db/tasks'
import { nearestUpcoming, useDeadlines } from '../db/deadlines'
import { useHabits, doneDates } from '../db/habits'
import { LOCALE, WEEKDAY_NAMES, fromDateStr, toDateStr, weekDays } from '../lib/dates'
import { dayUnit, logicalDay } from '../lib/calc'

const SHORT_DAYS = ['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة']
const hrs = (m: number) => Math.round((m / 60) * 10) / 10
const fmtShort = (m: number) => {
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r}د`
  return r ? `${h}س ${r}د` : `${h}س`
}

export default function Review() {
  const nav = useNavigate()
  const settings = useSettings()
  const todayD = logicalDay(new Date())
  const today = toDateStr(todayD)
  const days = weekDays(todayD)
  const ws = toDateStr(days[0])
  const we = toDateStr(days[6])
  const prev = weekDays(addDays(days[0], -7))

  const tasks = useTasksInRange(ws, we) ?? []
  const lastTasks = useTasksInRange(toDateStr(prev[0]), toDateStr(prev[6])) ?? []
  const sessions = useLiveQuery(
    () => db.focusSessions.where('start').between(days[0].getTime(), addDays(days[6], 1).getTime() + 6 * 3600000).toArray(),
    [ws],
  )
  const habits = useHabits()
  const deadlines = useDeadlines()
  const review = useLiveQuery(() => db.weeklyReviews.get(ws), [ws])

  const done = tasks.filter((t) => t.done).length
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const lastPct = lastTasks.length ? Math.round((lastTasks.filter((t) => t.done).length / lastTasks.length) * 100) : null
  let compare = ''
  if (lastPct !== null && tasks.length) {
    const d = pct - lastPct
    compare = d > 0 ? `أحسن من الأسبوع اللي فات بـ ${d}%` : d < 0 ? `أقل من الأسبوع اللي فات بـ ${-d}% — عادي، كمّل` : 'زي الأسبوع اللي فات بالظبط'
  }

  // تركيز كل يوم (الجلسة بتتحسب على يومها المنطقي)
  const perDay = days.map((d) => {
    const ds = toDateStr(d)
    return (sessions ?? []).filter((x) => toDateStr(logicalDay(new Date(x.start))) === ds).reduce((a, x) => a + x.mins, 0)
  })
  const focusMins = perDay.reduce((a, b) => a + b, 0)
  const max = Math.max(...perDay)
  const best = max > 0 ? perDay.indexOf(max) : -1

  // الأيام اللي كل العادات اتعملت فيها
  let habitDays = 0
  if (habits && habits.habits.length) {
    const sets = habits.habits.map((h) => doneDates(habits.logs, h.id))
    habitDays = days.filter((d) => sets.every((s) => s.has(toDateStr(d)))).length
  }

  const next = nearestUpcoming(deadlines)
  const postponed = tasks.filter((t) => !t.done && !t.recurrenceId && t.date <= today)

  const range =
    'من ' +
    days[0].toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric' }) +
    ' لـ ' +
    days[6].toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })

  const moveNext = async (ids: string[]) => {
    await Promise.all(
      postponed.filter((t) => ids.includes(t.id)).map((t) => moveTask(t, toDateStr(addDays(fromDateStr(t.date), 7)))),
    )
    toast(ids.length > 1 ? 'اتنقلوا للأسبوع الجاي' : 'اتنقلت للأسبوع الجاي', { tone: 'success' })
  }

  return (
    <SubScreen back="/plan" backLabel="رجوع للخطة">
      <PageTitle title="مراجعة الأسبوع" sub={range} />

      <section className="flex items-center gap-4 rounded-[22px] bg-hero p-4 text-white">
        <Ring size={96} stroke={12} frac={pct / 100} color="#3CCB9A" track="rgba(255,255,255,0.14)">
          <span className="text-[22px] font-bold">{pct}%</span>
        </Ring>
        <div className="flex flex-1 flex-col gap-0.5">
          <span className="text-xs text-[#C7D0E4]">خلصت من خطتك</span>
          <span className="text-xl font-bold">
            {tasks.length ? `${done} من ${tasks.length} مهمة` : 'لسه مفيش مهام الأسبوع ده'}
          </span>
          {compare && <span className="text-xs text-[#7EE0B8]">{compare}</span>}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1.5 rounded-2xl bg-card p-3">
          <span className="text-xs text-muted">ساعات تركيز</span>
          <span className="text-xl font-bold">
            {hrs(focusMins)} <span className="text-[13px] font-medium text-muted">من {hrs(settings.weeklyStudyTargetMins)}</span>
          </span>
          <Bar pct={(focusMins / settings.weeklyStudyTargetMins) * 100} />
        </div>
        <div className="flex flex-col gap-1.5 rounded-2xl bg-card p-3">
          <span className="text-xs text-muted">التزام بالعادات</span>
          <span className="text-xl font-bold">
            {habitDays} <span className="text-[13px] font-medium text-muted">من 7 أيام</span>
          </span>
          <Bar pct={(habitDays / 7) * 100} color="#10A37F" />
        </div>
        <div className="flex flex-col gap-0.5 rounded-2xl bg-card p-3">
          <span className="text-xs text-muted">أكتر يوم إنتاج</span>
          <span className="text-xl font-bold">{best >= 0 ? WEEKDAY_NAMES[best] : '—'}</span>
          <span className="text-xs text-muted">{best >= 0 ? `${fmtShort(max)} تركيز` : 'لسه مفيش جلسات تركيز'}</span>
        </div>
        <div className="flex flex-col gap-0.5 rounded-2xl bg-card p-3">
          <span className="text-xs text-muted">أقرب معاد</span>
          <span className="truncate text-lg font-bold">{next ? next.title : '—'}</span>
          {next && (
            <span className={`text-xs font-semibold ${next.days <= 7 ? 'text-warn-fg' : 'text-muted'}`}>
              {next.days === 0 ? 'النهارده' : next.days === 1 ? 'بكرة' : `فاضل ${next.days} ${dayUnit(next.days)}`}
            </span>
          )}
        </div>
      </div>

      <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5">
        <h2 className="m-0 text-base font-bold">تركيزك كل يوم</h2>
        <div className="flex h-[96px] items-end gap-2 border-b border-line">
          {perDay.map((m, i) => (
            <div
              key={i}
              title={fmtShort(m)}
              className="flex-1 rounded-t-md"
              style={{
                height: max ? `${Math.max(3, Math.round((m / max) * 86))}px` : '3px',
                background: i === best ? '#2F5BEA' : '#9AB0F0',
              }}
            />
          ))}
        </div>
        <div className="flex gap-2 text-center text-[11px] text-muted">
          {SHORT_DAYS.map((d) => (
            <span key={d} className="flex-1">
              {d}
            </span>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-1 rounded-[18px] bg-card p-3.5">
        <div className="flex items-baseline justify-between pb-1">
          <h2 className="m-0 text-base font-bold">اتأجّل</h2>
          <span className="text-xs text-muted">{postponed.length ? `${postponed.length} حاجات مستنية` : 'كله تمام'}</span>
        </div>
        {postponed.length === 0 && <p className="m-0 text-[13px] text-muted">مفيش حاجة اتأجلت الأسبوع ده — عاش!</p>}
        {postponed.map((t) => (
          <div key={t.id} className="flex min-h-14 items-center gap-2 border-t border-line">
            <span className="flex-1 text-sm">{t.title}</span>
            <button
              type="button"
              onClick={() => moveNext([t.id])}
              className="min-h-11 rounded-xl bg-[var(--cat-study-bg)] px-3 text-[13px] font-bold text-accent-text"
            >
              للأسبوع الجاي
            </button>
          </div>
        ))}
        {postponed.length > 1 && (
          <button type="button" className={`${ghostBtn} mt-2`} onClick={() => moveNext(postponed.map((t) => t.id))}>
            انقلهم كلهم
          </button>
        )}
      </section>

      <Reflection weekStart={ws} initial={review} />

      <button
        type="button"
        className={primaryBtn}
        onClick={async () => {
          const cur = (await db.weeklyReviews.get(ws)) ?? { weekStart: ws, wentWell: '', improve: '' }
          await db.weeklyReviews.put({ ...cur, completedAt: Date.now() })
          nav(`/plan?view=week&date=${toDateStr(addDays(days[0], 7))}`)
        }}
      >
        ابدأ خطة الأسبوع الجاي
      </button>
    </SubScreen>
  )
}

function Reflection({ weekStart, initial }: { weekStart: string; initial?: { wentWell: string; improve: string } }) {
  const [good, setGood] = useState('')
  const [better, setBetter] = useState('')
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!loaded && initial !== undefined) {
      setGood(initial.wentWell)
      setBetter(initial.improve)
      setLoaded(true)
    }
  }, [initial, loaded])
  // بنحفظ وإنت بتكتب
  const save = async (wentWell: string, improve: string) => {
    const cur = await db.weeklyReviews.get(weekStart)
    await db.weeklyReviews.put({ ...cur, weekStart, wentWell, improve })
  }
  return (
    <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5">
      <label htmlFor="good" className="text-[15px] font-bold">
        إيه اللي مشي كويس؟
      </label>
      <textarea
        id="good"
        rows={2}
        className={`${inputCls} py-2.5`}
        value={good}
        placeholder="مثلاً: ذاكرت الصبح بدري قبل الشيفت"
        onChange={(e) => {
          setLoaded(true)
          setGood(e.target.value)
          save(e.target.value, better)
        }}
      />
      <label htmlFor="better" className="text-[15px] font-bold">
        هتحسّن إيه الأسبوع الجاي؟
      </label>
      <textarea
        id="better"
        rows={2}
        className={`${inputCls} py-2.5`}
        value={better}
        placeholder="مثلاً: أقلّل الموبايل قبل النوم"
        onChange={(e) => {
          setLoaded(true)
          setBetter(e.target.value)
          save(good, e.target.value)
        }}
      />
    </section>
  )
}
