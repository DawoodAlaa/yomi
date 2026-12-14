// أدوات التاريخ والوقت. الأسبوع بيبدأ يوم السبت.
import { addDays, format, parse, startOfWeek } from 'date-fns'

export const LOCALE = 'ar-EG-u-nu-latn' // عربي بأرقام إنجليزي

/** YYYY-MM-DD بالتوقيت المحلي */
export const toDateStr = (d: Date) => format(d, 'yyyy-MM-dd')
export const fromDateStr = (s: string) => parse(s, 'yyyy-MM-dd', new Date())
export const todayStr = () => toDateStr(new Date())

/** 0 = السبت … 6 = الجمعة */
export const weekdayIndex = (d: Date) => (d.getDay() + 1) % 7

export const weekStart = (d: Date) => startOfWeek(d, { weekStartsOn: 6 })
export const weekDays = (d: Date) => {
  const s = weekStart(d)
  return Array.from({ length: 7 }, (_, i) => addDays(s, i))
}

export const WEEKDAY_NAMES = ['السبت', 'الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة']

/** "HH:mm" → دقايق من نص الليل */
export const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** تاريخ معين بساعة معينة */
export const at = (base: Date, hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(base)
  d.setHours(h, m, 0, 0)
  return d
}

/** 90 → «1س 30د» ، 60 → «1 ساعة» ، 45 → «45 دقيقة» */
export const fmtMins = (mins: number) => {
  const m = Math.max(0, Math.round(mins))
  const h = Math.floor(m / 60)
  const r = m % 60
  if (!h) return `${r} دقيقة`
  return r ? `${h}س ${r}د` : `${h} ساعة`
}

/** «الاتنين، 14 ديسمبر» */
export const fmtDayLong = (d: Date) =>
  d.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })

/** «14 ديسمبر» */
export const fmtDayMonth = (d: Date) => d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })

/** "00:30" → «12:30 ص» ، "13:15" → «1:15 م» (نظام 12 ساعة) */
export const fmtTime = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h)) return hhmm
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`
}

/** وقت من timestamp بنظام 12 ساعة */
export const fmtClock = (ts: number) => {
  const d = new Date(ts)
  return fmtTime(`${d.getHours()}:${d.getMinutes()}`)
}
