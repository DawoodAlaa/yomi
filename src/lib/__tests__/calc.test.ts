// اختبارات الحسابات (القسم 5 في الـ SPEC) — شغّلها بـ: npm test
import { describe, expect, it } from 'vitest'
import { DEFAULT_SETTINGS } from '../../db/settings'
import { occursOn } from '../../db/tasks'
import type { Recurrence, Settings } from '../../db/types'
import {
  awakeMins,
  dayUnit,
  deadlineBadge,
  deadlineTone,
  goalPct,
  liveToday,
  planDay,
  reminderActive,
  streak,
  studyPlan,
} from '../calc'
import { fmtTime, toDateStr, weekStart, weekdayIndex } from '../dates'

const sleep = (patch: Partial<Settings['sleep']> = {}): Settings['sleep'] => ({ ...DEFAULT_SETTINGS.sleep, ...patch })
const split = { on: true, from: '15:00', to: '16:30' }
// الاتنين 14 ديسمبر 2026
const d = (day: number, h = 0, m = 0) => new Date(2026, 11, day, h, m)

describe('§5.1 الصحيان والوقت الحر في يوم متخطط', () => {
  it('09:00 → 00:30 = 15.5 ساعة', () => expect(awakeMins(sleep(), d(14))).toBe(930))
  it('القيلولة بتتشال', () => expect(awakeMins(sleep({ split }), d(14))).toBe(840))
  it('الوقت الحر والزيادة', () => {
    expect(planDay(sleep(), d(14), 360)).toEqual({ awake: 930, free: 570, overload: false })
    expect(planDay(sleep(), d(14), 1000)).toEqual({ awake: 930, free: 0, overload: true })
  })
  it('معاد لكل يوم بيستخدم يوم الأسبوع (0 = السبت)', () => {
    const days = DEFAULT_SETTINGS.sleep.days.map((x, i) => (i === 6 ? { wake: '11:00', sleep: '01:00' } : x))
    expect(awakeMins(sleep({ mode: 'perDay', days }), d(18))).toBe(840) // الجمعة
    expect(awakeMins(sleep({ mode: 'perDay', days }), d(17))).toBe(930) // الخميس
  })
})

describe('§5.2 الوقت الحر النهارده دلوقتي', () => {
  it('الساعة 10 الصبح، ونايم 00:30', () => {
    const r = liveToday(sleep(), d(14, 10), 330)
    expect(r.awakeLeft).toBe(870)
    expect(r.free).toBe(540)
    expect(r.frac).toBeCloseTo(330 / 870)
    expect(r.overloaded).toBe(false)
    expect(r.bedtime).toBe(false)
  })
  it('بعد نص الليل لسه في يوم امبارح', () => {
    expect(liveToday(sleep(), d(15, 0, 10), 0).awakeLeft).toBe(20)
  })
  it('ميعاد النوم عدّى', () => {
    const r = liveToday(sleep(), d(15, 1), 60)
    expect(r.awakeLeft).toBe(0)
    expect(r.bedtime).toBe(true)
    expect(r.frac).toBe(1)
  })
  it('القيلولة اللي جاية بتتشال', () => {
    expect(liveToday(sleep({ split }), d(14, 14), 0).awakeLeft).toBe(630 - 90)
  })
  it('القيلولة نصها عدّى', () => {
    expect(liveToday(sleep({ split }), d(14, 16), 0).awakeLeft).toBe(510 - 30)
  })
  it('مهام أكتر من الوقت', () => {
    const r = liveToday(sleep(), d(14, 22), 300)
    expect(r.awakeLeft).toBe(150)
    expect(r.free).toBe(0)
    expect(r.overloaded).toBe(true)
  })
})

describe('§5.3 نسبة الهدف', () => {
  it('بتتقرّب', () => {
    expect(goalPct(3, 7)).toBe(43)
    expect(goalPct(4, 7)).toBe(57)
    expect(goalPct(0, 0)).toBe(0)
  })
})

describe('§5.4 المواعيد', () => {
  it('الكلمات بدل الأرقام', () => {
    expect(deadlineBadge(0).big).toBe('النهارده')
    expect(deadlineBadge(1).big).toBe('بكرة')
    expect(deadlineBadge(-2).big).toBe('عدّى')
    expect(deadlineBadge(5)).toEqual({ big: '5', unit: 'أيام' })
    expect(deadlineBadge(26)).toEqual({ big: '26', unit: 'يوم' })
  })
  it('الوحدة', () => {
    expect(dayUnit(3)).toBe('أيام')
    expect(dayUnit(10)).toBe('أيام')
    expect(dayUnit(11)).toBe('يوم')
  })
  it('الألوان', () => {
    expect(deadlineTone(3)).toBe('warn')
    expect(deadlineTone(7)).toBe('soon')
    expect(deadlineTone(8)).toBe('blue')
    expect(deadlineTone(-1)).toBe('past')
  })
  it('التذكير', () => {
    expect(reminderActive(3, 3)).toBe(true)
    expect(reminderActive(4, 3)).toBe(false)
    expect(reminderActive(-1, 3)).toBe(false)
  })
})

describe('§5.5 الأيام ورا بعض', () => {
  const today = d(14)
  it('النهارده متعملش لسه → بنبدأ من امبارح', () => {
    const set = new Set(['2026-12-13', '2026-12-12', '2026-12-10'])
    expect(streak((x) => set.has(x), today)).toBe(2)
  })
  it('النهارده اتعمل', () => {
    const set = new Set(['2026-12-14', '2026-12-13'])
    expect(streak((x) => set.has(x), today)).toBe(2)
  })
  it('مفيش', () => expect(streak(() => false, today)).toBe(0))
})

describe('§5.6 خطة المذاكرة', () => {
  it('4 حاجات في 43 يوم', () => {
    const p = studyPlan(['1', '2', '3', '4'], 45, d(14))
    expect(p.A).toBe(43)
    expect(p.every).toBe('حاجة كل 11 أيام')
    expect(p.rows.map((r) => toDateStr(r.date))).toEqual(['2026-12-15', '2026-12-25', '2027-01-05', '2027-01-16'])
    expect(p.review.map(toDateStr)).toEqual(['2027-01-26', '2027-01-27'])
  })
  it('حاجة كل يوم / أكتر من حاجة', () => {
    expect(studyPlan(['a', 'b', 'c'], 5, d(14)).every).toBe('حاجة كل يوم')
    expect(studyPlan(['a', 'b', 'c', 'd', 'e'], 6, d(14)).every).toBe('أكتر من حاجة في اليوم')
  })
})

describe('الأسبوع والتكرار', () => {
  it('الأسبوع بيبدأ السبت', () => {
    expect(toDateStr(weekStart(d(14)))).toBe('2026-12-12')
    expect(toDateStr(weekStart(d(12)))).toBe('2026-12-12')
    expect(toDateStr(weekStart(d(18)))).toBe('2026-12-12')
    expect(weekdayIndex(d(12))).toBe(0)
    expect(weekdayIndex(d(18))).toBe(6)
  })
  const rec = (rule: Recurrence['rule'], extra: Partial<Recurrence> = {}): Recurrence => ({
    id: 'r',
    title: 't',
    durationMins: 60,
    category: 'work',
    rule,
    startDate: '2026-12-12',
    skipDates: [],
    ...extra,
  })
  it('«ماعدا الجمعة» بيسيب الجمعة', () => {
    expect(occursOn(rec('exceptFriday'), '2026-12-17')).toBe(true)
    expect(occursOn(rec('exceptFriday'), '2026-12-18')).toBe(false)
  })
  it('كل أسبوع في نفس اليوم', () => {
    expect(occursOn(rec('weekly', { weekday: 2 }), '2026-12-14')).toBe(true)
    expect(occursOn(rec('weekly', { weekday: 2 }), '2026-12-15')).toBe(false)
  })
  it('«المرة دي بس» والبداية والنهاية', () => {
    expect(occursOn(rec('daily', { skipDates: ['2026-12-14'] }), '2026-12-14')).toBe(false)
    expect(occursOn(rec('daily'), '2026-12-11')).toBe(false)
    expect(occursOn(rec('daily', { endDate: '2026-12-15' }), '2026-12-16')).toBe(false)
  })
})

describe('نظام 12 ساعة', () => {
  it('ص و م', () => {
    expect(fmtTime('00:30')).toBe('12:30 ص')
    expect(fmtTime('09:00')).toBe('9:00 ص')
    expect(fmtTime('12:00')).toBe('12:00 م')
    expect(fmtTime('13:15')).toBe('1:15 م')
    expect(fmtTime('23:30')).toBe('11:30 م')
  })
})
