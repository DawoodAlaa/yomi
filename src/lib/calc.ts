// كل الحسابات المهمة (القسم 5 في الـ SPEC) — لازم تطلع بالظبط زي المكتوب.
import { addDays, differenceInCalendarDays } from 'date-fns'
import type { Settings, SleepTimes } from '../db/types'
import { at, fromDateStr, minutesOf, toDateStr, weekdayIndex } from './dates'

type Sleep = Settings['sleep']

/** «اليوم المنطقي»: بعد نص الليل ولحد 6 الصبح لسه إنت في يوم امبارح */
export const logicalDay = (now: Date) => (now.getHours() < 6 ? addDays(now, -1) : new Date(now))
export const logicalTodayStr = (now = new Date()) => toDateStr(logicalDay(now))

/** مواعيد الصحيان والنوم ليوم معين */
export const timesFor = (sleep: Sleep, d: Date): SleepTimes =>
  sleep.mode === 'perDay' ? sleep.days[weekdayIndex(d)] : sleep.same

/** مدة من وقت لوقت بالدقايق (لو عدّت نص الليل بتتلف) */
export const spanMins = (from: string, to: string) => {
  let m = minutesOf(to) - minutesOf(from)
  if (m <= 0) m += 1440
  return m
}

/** مدة النوم من ميعاد النوم لميعاد الصحيان */
export const sleepLength = (t: SleepTimes) => spanMins(t.sleep, t.wake)

/** §5.1 — دقايق الصحيان في يوم متخطط */
export function awakeMins(sleep: Sleep, d: Date) {
  const t = timesFor(sleep, d)
  let awake = minutesOf(t.sleep) - minutesOf(t.wake)
  if (awake <= 0) awake += 1440
  if (sleep.split.on) awake -= spanMins(sleep.split.from, sleep.split.to)
  return Math.max(0, awake)
}

/** §5.1 — الوقت الحر في يوم متخطط */
export function planDay(sleep: Sleep, d: Date, plannedMins: number) {
  const awake = awakeMins(sleep, d)
  return { awake, free: Math.max(0, awake - plannedMins), overload: plannedMins > awake }
}

/** §5.2 — الوقت الحر اللي فاضل النهارده دلوقتي */
export function liveToday(sleep: Sleep, now: Date, tasksLeft: number) {
  const refDay = logicalDay(now)
  const t = timesFor(sleep, refDay)
  const sleepAt = at(now, t.sleep)
  if (sleepAt <= now && now.getTime() - sleepAt.getTime() > 6 * 3600000) sleepAt.setDate(sleepAt.getDate() + 1)
  let awakeLeft = Math.max(0, Math.round((sleepAt.getTime() - now.getTime()) / 60000))
  if (sleep.split.on) {
    const a = at(refDay, sleep.split.from)
    const b = at(refDay, sleep.split.to)
    if (b <= a) b.setDate(b.getDate() + 1)
    const overlap = Math.max(0, Math.min(b.getTime(), sleepAt.getTime()) - Math.max(a.getTime(), now.getTime()))
    awakeLeft = Math.max(0, awakeLeft - Math.round(overlap / 60000))
  }
  const free = Math.max(0, awakeLeft - tasksLeft)
  const frac = awakeLeft ? Math.min(1, tasksLeft / awakeLeft) : 1
  return {
    sleepAt: t.sleep,
    awakeLeft,
    free,
    frac,
    overloaded: awakeLeft > 0 && tasksLeft > awakeLeft,
    bedtime: awakeLeft === 0,
  }
}

/** §5.3 — نسبة الهدف */
export const goalPct = (done: number, total: number) => (total ? Math.round((done / total) * 100) : 0)

/** §5.4 — كام يوم فاضل (أيام تقويم كاملة) */
export const daysLeft = (dateStr: string, today = new Date()) => differenceInCalendarDays(fromDateStr(dateStr), today)

export type Tone = 'warn' | 'soon' | 'blue' | 'past'
export const deadlineTone = (days: number): Tone => (days < 0 ? 'past' : days <= 3 ? 'warn' : days <= 7 ? 'soon' : 'blue')

/** «3 أيام» / «11 يوم» */
export const dayUnit = (n: number) => (n >= 3 && n <= 10 ? 'أيام' : 'يوم')

/** الرقم أو الكلمة اللي بتظهر في بادج المعاد */
export function deadlineBadge(days: number): { big: string; unit: string } {
  if (days < 0) return { big: 'عدّى', unit: '' }
  if (days === 0) return { big: 'النهارده', unit: '' }
  if (days === 1) return { big: 'بكرة', unit: '' }
  return { big: String(days), unit: dayUnit(days) }
}

/** التذكير شغال من (التاريخ - أيام التذكير) لحد التاريخ */
export const reminderActive = (days: number, remindDaysBefore: number) => days >= 0 && days <= remindDaysBefore

/** §5.5 — عدد الأيام ورا بعض. لو النهارده لسه متعملش بنبدأ من امبارح */
export function streak(isDone: (dateStr: string) => boolean, today: Date) {
  let d = new Date(today)
  if (!isDone(toDateStr(d))) d = addDays(d, -1)
  let n = 0
  while (isDone(toDateStr(d)) && n < 3650) {
    n++
    d = addDays(d, -1)
  }
  return n
}

/** §5.6 — خطة مذاكرة لحد معاد */
export function studyPlan<T>(remaining: T[], days: number, today: Date) {
  const N = remaining.length
  const A = days - 2
  const rows = remaining.map((item, i) => ({ item, date: addDays(today, 1 + Math.floor((i * A) / N)) }))
  const review = [addDays(today, days - 2), addDays(today, days - 1)]
  const step = A / N
  const every = step < 1 ? 'أكتر من حاجة في اليوم' : Math.round(step) === 1 ? 'حاجة كل يوم' : `حاجة كل ${Math.round(step)} أيام`
  return { rows, review, A, N, every }
}
