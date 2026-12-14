import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Pause, Play, RotateCcw, SkipBack } from 'lucide-react'
import { SubScreen } from '../components/Layout'
import { db } from '../db/db'
import { useSettings } from '../db/settings'
import { useDayTasks } from '../db/tasks'
import { useGoalNames } from '../db/goals'
import { focus, lengthOf, secsLeft, useFocusState, useLengths, type FocusMode } from '../lib/focus'
import { fmtMins, weekStart } from '../lib/dates'
import { logicalDay, logicalTodayStr } from '../lib/calc'

const fmtShort = (m: number) => {
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r}د`
  return r ? `${h}س ${r}د` : `${h}س`
}

export default function Focus() {
  const [params] = useSearchParams()
  const L = useLengths()
  const settings = useSettings()
  const s = useFocusState()
  const today = logicalTodayStr()
  const tasks = useDayTasks(today)
  const goalNames = useGoalNames()
  const [, force] = useState(0)

  // لو جاي من ▶ على مهمة، اختارها
  const taskParam = params.get('task')
  useEffect(() => {
    if (!taskParam || !tasks) return
    const t = tasks.find((x) => x.id === taskParam)
    if (t) focus.setTask({ id: t.id, title: t.title, goalId: t.goalId }, L)
  }, [taskParam, tasks]) // eslint-disable-line react-hooks/exhaustive-deps

  // حدّث الشاشة كل نص ثانية والعداد شغال
  useEffect(() => {
    if (!s.running) return
    const id = setInterval(() => force((n) => n + 1), 500)
    return () => clearInterval(id)
  }, [s.running])

  const dayStart = logicalDay(new Date())
  dayStart.setHours(6, 0, 0, 0)
  const wkStart = weekStart(logicalDay(new Date()))
  const sessions = useLiveQuery(() => db.focusSessions.where('start').aboveOrEqual(wkStart.getTime()).reverse().sortBy('start'), [
    wkStart.getTime(),
  ])
  const todaySessions = (sessions ?? []).filter((x) => x.start >= dayStart.getTime())
  const todayMins = todaySessions.reduce((a, x) => a + x.mins, 0)
  const weekMins = (sessions ?? []).reduce((a, x) => a + x.mins, 0)

  const total = lengthOf(s.mode, L)
  const left = secsLeft(s)
  const frac = Math.min(1, Math.max(0, 1 - left / total))
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const isFocus = s.mode === 'focus'
  const statusLine = isFocus ? (s.running ? 'ركّز… الموبايل على جنب' : 'جاهز تبدأ؟') : 'راحة — قوم اتحرك واشرب مية'
  const inCycle = s.done % 4
  const goalName = s.goalId ? goalNames?.get(s.goalId) : undefined
  const mainLabel = s.running ? 'إيقاف مؤقت' : left < total ? 'كمّل' : 'ابدأ'

  // الدايرة
  const R = 110
  const C = 2 * Math.PI * R
  const angle = frac * 2 * Math.PI - Math.PI / 2
  const ringColor = isFocus ? '#6B8DFF' : '#3CCB9A'

  const modes: [FocusMode, string][] = [
    ['focus', `تركيز ${L.focus}`],
    ['short', `راحة ${L.short}`],
    ['long', `راحة ${L.long}`],
  ]

  return (
    <SubScreen back="/" backLabel="رجوع للنهارده" dark>
      <header className="flex flex-col gap-1.5">
        <h1 className="m-0 text-[22px] font-bold">وقت التركيز</h1>
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#C7D0E4]">
          {s.taskTitle ? (
            <span>
              بتشتغل على: <b className="text-white">{s.taskTitle}</b>
            </span>
          ) : (
            <span>تركيز حر — أو دوس ▶ جنب أي مهمة في «النهارده»</span>
          )}
          {goalName && (
            <span className="rounded-full bg-[#22305A] px-2 py-px text-xs font-semibold text-[#B9C8FF]">{goalName}</span>
          )}
        </div>
        {!s.running && tasks && tasks.some((t) => !t.done) && (
          <select
            aria-label="اختار مهمة"
            className="min-h-11 rounded-xl border-[1.5px] border-white/15 bg-white/[0.06] px-3 text-sm text-white"
            value={s.taskId ?? ''}
            onChange={(e) => {
              const t = tasks.find((x) => x.id === e.target.value)
              focus.setTask(t ? { id: t.id, title: t.title, goalId: t.goalId } : null, L)
            }}
          >
            <option value="">تركيز حر</option>
            {tasks
              .filter((t) => !t.done)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </select>
        )}
      </header>

      <div role="group" aria-label="نوع الجلسة" className="flex gap-1 rounded-2xl bg-white/[0.06] p-1">
        {modes.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={s.mode === id}
            onClick={() => focus.setMode(id, L)}
            className={`min-h-11 flex-1 rounded-xl text-sm font-bold ${s.mode === id ? 'bg-white text-[#121A2B]' : 'text-[#C7D0E4]'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex justify-center py-2">
        <div className="relative h-[250px] w-[250px]">
          <svg width="250" height="250" viewBox="0 0 250 250" aria-hidden className="block">
            <circle cx="125" cy="125" r={R} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="12" />
            <circle
              cx="125"
              cy="125"
              r={R}
              fill="none"
              stroke={ringColor}
              strokeWidth="12"
              strokeLinecap="round"
              style={{ transition: 'stroke-dasharray 600ms linear' }}
              strokeDasharray={`${(frac * C).toFixed(1)} ${C.toFixed(1)}`}
              transform="rotate(-90 125 125)"
            />
            <circle cx={125 + R * Math.cos(angle)} cy={125 + R * Math.sin(angle)} r="8" fill={ringColor} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
            <span role="timer" aria-live="off" className="ltr-nums text-[60px] leading-none font-bold tracking-tight">
              {mm}:{ss}
            </span>
            <span className="text-sm text-[#C7D0E4]">{statusLine}</span>
            <div aria-label={`${inCycle} من 4 جلسات قبل الراحة الطويلة`} className="mt-1 flex gap-1.5">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className="h-2 w-2 rounded-full" style={{ background: i < inCycle ? '#F7A23B' : 'rgba(255,255,255,0.2)' }} />
              ))}
            </div>
          </div>
        </div>
      </div>

      {s.msg && (
        <p role="status" className="anim-drop m-0 rounded-xl bg-[#163228] px-3 py-2.5 text-center text-sm font-semibold text-[#7EE0B8]">
          {s.msg}
        </p>
      )}

      <div className="flex items-center gap-2.5">
        <button
          type="button"
          aria-label="ابدأ من الأول"
          onClick={() => focus.reset(L)}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-white/15"
        >
          <RotateCcw size={22} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => (s.running ? focus.pause() : focus.start())}
          className={`flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl text-[17px] font-bold ${
            s.running ? 'bg-white/[0.12]' : 'bg-[#2F5BEA]'
          }`}
        >
          {s.running ? <Pause size={20} aria-hidden /> : <Play size={18} fill="currentColor" aria-hidden />}
          {mainLabel}
        </button>
        <button
          type="button"
          aria-label="تخطّي الجلسة"
          onClick={() => focus.finish(L, { notify: settings.notifications.focusEnd, skipped: true })}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-white/15"
        >
          <SkipBack size={22} aria-hidden />
        </button>
      </div>

      <section className="flex flex-col gap-3 rounded-[18px] bg-white/[0.06] p-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-[#C7D0E4]">ذاكرت النهارده</span>
            <span className="text-xl font-bold">{fmtShort(todayMins)}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-[#C7D0E4]">جلسات</span>
            <span className="text-xl font-bold">{todaySessions.length}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-[#C7D0E4]">الأسبوع</span>
            <span className="text-xl font-bold">{fmtShort(weekMins)}</span>
          </div>
        </div>
        {todaySessions.length > 0 && (
          <div className="flex flex-col gap-1.5 border-t border-white/10 pt-2.5">
            {todaySessions.slice(0, 4).map((x) => (
              <div key={x.id} className="flex items-center gap-3 text-[13px]">
                <span className="text-[#C7D0E4]">
                  {new Date(x.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                </span>
                <span className="flex-1 truncate">{x.taskTitle ?? 'تركيز حر'}</span>
                <span className="font-semibold text-[#7EE0B8]">{x.mins} د</span>
              </div>
            ))}
          </div>
        )}
        <p className="m-0 text-xs text-[#C7D0E4]">الوقت ده بيتسجّل لوحده في «أهدافي» و«مراجعة الأسبوع».</p>
        {weekMins > 0 && (
          <p className="m-0 text-xs text-[#C7D0E4]">
            هدفك في الأسبوع: {fmtMins(settings.weeklyStudyTargetMins)}
          </p>
        )}
      </section>
    </SubScreen>
  )
}
