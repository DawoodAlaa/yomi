import { useDayTasks } from '../db/tasks'
import { afterDays, nearestUpcoming, useDeadlines } from '../db/deadlines'
import { useSettings } from '../db/settings'
import { logicalDay, logicalTodayStr, planDay } from './calc'

const hoursWord = (n: number) => (n === 0 ? 'أقل من ساعة' : n === 1 ? 'ساعة' : n === 2 ? 'ساعتين' : n <= 10 ? `${n} ساعات` : `${n} ساعة`)
const tasksWord = (n: number) => (n === 0 ? 'مفيش مهام' : n === 1 ? 'مهمة واحدة' : n === 2 ? 'مهمتين' : n <= 10 ? `${n} مهام` : `${n} مهمة`)

/** نص «ملخص الصبح» من البيانات الحقيقية */
export function useMorningText() {
  const settings = useSettings()
  const now = new Date()
  const today = logicalTodayStr(now)
  const tasks = useDayTasks(today) ?? []
  const deadlines = useDeadlines()
  const planned = tasks.reduce((a, t) => a + t.durationMins, 0)
  const { free } = planDay(settings.sleep, logicalDay(now), planned)
  const n = nearestUpcoming(deadlines)
  let text = `النهارده ${tasksWord(tasks.length)} وفاضلك حوالي ${hoursWord(Math.max(0, Math.round(free / 60)))} وقت حر.`
  if (n) text += ` أقرب معاد: ${n.title} ${afterDays(n.days)}.`
  return text
}

export const NIGHT_TEXT = 'خلصت إيه النهارده؟ علّم على مهامك قبل ما تنام، واللي متخلصش هتلاقيه بكرة.'
