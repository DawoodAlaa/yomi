// المهام: قراءة (مع المهام المتكررة) وكتابة. كل الشاشات بتستخدم الملف ده.
import { useLiveQuery } from 'dexie-react-hooks'
import { addDays } from 'date-fns'
import { db, newId } from './db'
import type { Category, Recurrence, RecurrenceRule, Task } from './types'
import { fromDateStr, toDateStr, weekdayIndex } from '../lib/dates'
import { goalPct } from '../lib/calc'

/** مهمة زي ما بتظهر في الشاشة: ممكن تكون متسجلة، أو نسخة متكررة لسه متسجلتش */
export interface DayTask extends Task {
  virtual?: boolean // نسخة من مهمة متكررة لسه مش متسجلة في الجدول
  rule?: RecurrenceRule
  ruleText?: string // «السبت لـ الخميس» مثلاً
}

export const CATEGORIES: { id: Category; label: string; bar: string }[] = [
  { id: 'study', label: 'مذاكرة', bar: '#2F5BEA' },
  { id: 'work', label: 'شغل', bar: '#F59E3B' },
  { id: 'project', label: 'مشروع', bar: '#10A37F' },
  { id: 'personal', label: 'شخصي', bar: '#8B5CF6' },
]
export const catLabel = (c: Category) => CATEGORIES.find((x) => x.id === c)?.label ?? ''

export const RULE_LABELS: Record<RecurrenceRule, string> = {
  daily: 'كل يوم',
  exceptFriday: 'كل يوم ماعدا الجمعة',
  weekly: 'كل أسبوع',
  days: 'أيام معيّنة',
}

const DAY_SHORT = ['السبت', 'الحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة']

/** وصف أيام المهمة الثابتة: «كل يوم» / «ماعدا الجمعة» / «السبت لـ الخميس» / «الحد والتلات» */
export function daysLabel(days: number[]) {
  const d = [...new Set(days)].sort((a, b) => a - b)
  if (d.length === 7) return 'كل يوم'
  if (d.length === 0) return 'ولا يوم'
  if (d.length === 6) return `كل يوم ماعدا ${DAY_SHORT[[0, 1, 2, 3, 4, 5, 6].find((x) => !d.includes(x))!]}`
  const consecutive = d.every((x, i) => i === 0 || x === d[i - 1] + 1)
  if (consecutive && d.length >= 3) return `${DAY_SHORT[d[0]]} لـ ${DAY_SHORT[d[d.length - 1]]}`
  if (d.length === 1) return `كل ${DAY_SHORT[d[0]]}`
  return d.slice(0, -1).map((x) => DAY_SHORT[x]).join('، ') + ` و${DAY_SHORT[d[d.length - 1]]}`
}

/** الأيام اللي القاعدة بتشتغل فيها (0 = السبت) */
export function ruleDays(r: Pick<Recurrence, 'rule' | 'weekday' | 'days'>): number[] {
  if (r.rule === 'daily') return [0, 1, 2, 3, 4, 5, 6]
  if (r.rule === 'exceptFriday') return [0, 1, 2, 3, 4, 5]
  if (r.rule === 'weekly') return r.weekday === undefined ? [] : [r.weekday]
  return r.days ?? []
}

export const ruleText = (r: Pick<Recurrence, 'rule' | 'weekday' | 'days'>) =>
  r.rule === 'days' || r.rule === 'weekly' ? daysLabel(ruleDays(r)) : RULE_LABELS[r.rule]

/** هل المهمة المتكررة دي ليها نسخة في اليوم ده؟ */
export function occursOn(r: Recurrence, dateStr: string) {
  if (dateStr < r.startDate) return false
  if (r.endDate && dateStr > r.endDate) return false
  if (r.skipDates.includes(dateStr)) return false
  const wd = weekdayIndex(fromDateStr(dateStr))
  if (r.rule === 'exceptFriday') return wd !== 6
  if (r.rule === 'weekly') return wd === r.weekday
  if (r.rule === 'days') return (r.days ?? []).includes(wd)
  return true
}

const virtualId = (recId: string, date: string) => `r:${recId}:${date}`

/** كل المهام بين يومين (شامل)، مع المهام المتكررة */
export async function loadTasksInRange(start: string, end: string): Promise<DayTask[]> {
  const [real, recs] = await Promise.all([
    db.tasks.where('date').between(start, end, true, true).toArray(),
    db.recurrences.toArray(),
  ])
  const out: DayTask[] = [...real]
  if (recs.length) {
    // النسخ اللي اتسجلت (حتى لو اتنقلت ليوم تاني) متتكررش
    const materialized = new Set(
      (await db.tasks.where('recurrenceId').anyOf(recs.map((r) => r.id)).toArray()).map(
        (t) => `${t.recurrenceId}|${t.recurrenceDate}`,
      ),
    )
    const recMap = new Map(recs.map((r) => [r.id, r]))
    for (const t of out as DayTask[]) {
      const r = t.recurrenceId ? recMap.get(t.recurrenceId) : undefined
      if (r) {
        t.rule = r.rule
        t.ruleText = ruleText(r)
      }
    }
    for (let d = fromDateStr(start); toDateStr(d) <= end; d = addDays(d, 1)) {
      const ds = toDateStr(d)
      for (const r of recs) {
        if (!occursOn(r, ds) || materialized.has(`${r.id}|${ds}`)) continue
        out.push({
          id: virtualId(r.id, ds),
          title: r.title,
          date: ds,
          time: r.time,
          durationMins: r.durationMins,
          category: r.category,
          goalId: r.goalId,
          done: false,
          recurrenceId: r.id,
          recurrenceDate: ds,
          virtual: true,
          rule: r.rule,
          ruleText: ruleText(r),
        })
      }
    }
  }
  return out.sort(byTime)
}

const byTime = (a: Task, b: Task) =>
  a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title)

/** مهام يوم واحد — بتتحدث لوحدها مع أي تغيير */
export function useDayTasks(date: string) {
  return useLiveQuery(() => loadTasksInRange(date, date), [date])
}

export function useTasksInRange(start: string, end: string) {
  return useLiveQuery(() => loadTasksInRange(start, end), [start, end])
}

/** لو المهمة نسخة متكررة، سجّلها في الجدول وارجع الـ id الحقيقي */
async function materialize(t: DayTask, patch: Partial<Task> = {}): Promise<string> {
  if (!t.virtual) {
    if (Object.keys(patch).length) await db.tasks.update(t.id, patch)
    return t.id
  }
  const { virtual: _v, rule: _r, ruleText: _t, ...rest } = t
  const id = newId()
  await db.tasks.add({ ...rest, ...patch, id })
  return id
}

export interface AddTaskInput {
  title: string
  date: string
  durationMins: number
  category: Category
  time?: string
  goalId?: string
  goalItemId?: string
  repeat: 'once' | RecurrenceRule
}

export async function addTask(input: AddTaskInput) {
  const { repeat, ...base } = input
  if (repeat === 'once') {
    await db.tasks.add({ ...base, id: newId(), done: false })
    return
  }
  await db.recurrences.add({
    id: newId(),
    title: base.title,
    durationMins: base.durationMins,
    category: base.category,
    time: base.time,
    goalId: base.goalId,
    rule: repeat,
    weekday: repeat === 'weekly' ? weekdayIndex(fromDateStr(base.date)) : undefined,
    startDate: base.date,
    skipDates: [],
  })
}

/** علّم/شيل العلامة. بيرجع رسالة التقدم لو المهمة مربوطة بجزء من هدف */
export async function toggleTask(t: DayTask): Promise<string | null> {
  const done = !t.done
  let msg: string | null = null
  await db.transaction('rw', db.tasks, db.goalItems, db.goals, async () => {
    await materialize(t, { done, doneAt: done ? Date.now() : undefined })
    if (t.goalItemId) {
      const item = await db.goalItems.get(t.goalItemId)
      if (item && item.done !== done) {
        const items = await db.goalItems.where('goalId').equals(item.goalId).toArray()
        const total = items.length
        const before = items.filter((x) => x.done).length
        await db.goalItems.update(item.id, { done, doneAt: done ? Date.now() : undefined })
        if (done) {
          const goal = await db.goals.get(item.goalId)
          msg = `${goal?.title ?? ''}: ${goalPct(before, total)}% ← ${goalPct(before + 1, total)}% — كمّل كده!`
        }
      }
    }
  })
  return msg
}

/** امسح مهمة. للمتكررة: «المرة دي بس» أو «كل المرات» (من النهارده ورايح) */
export async function deleteTask(t: DayTask, scope: 'one' | 'all' = 'one') {
  await db.transaction('rw', db.tasks, db.recurrences, async () => {
    if (!t.recurrenceId) {
      await db.tasks.delete(t.id)
      return
    }
    const r = await db.recurrences.get(t.recurrenceId)
    const origin = t.recurrenceDate ?? t.date
    if (scope === 'one') {
      if (!t.virtual) await db.tasks.delete(t.id)
      if (r && !r.skipDates.includes(origin)) await db.recurrences.update(r.id, { skipDates: [...r.skipDates, origin] })
      return
    }
    if (r) {
      if (origin <= r.startDate) await db.recurrences.delete(r.id)
      else await db.recurrences.update(r.id, { endDate: toDateStr(addDays(fromDateStr(origin), -1)) })
    }
    // امسح النسخ المتسجلة اللي لسه متعملتش من اليوم ده ورايح
    const later = await db.tasks.where('recurrenceId').equals(t.recurrenceId).toArray()
    await db.tasks.bulkDelete(later.filter((x) => !x.done && (x.recurrenceDate ?? x.date) >= origin).map((x) => x.id))
  })
}

export type TaskPatch = Partial<Pick<Task, 'title' | 'date' | 'time' | 'durationMins' | 'category' | 'goalId' | 'goalItemId'>>

/** عدّل مهمة. للمتكررة: «المرة دي بس» أو «كل المرات» (من اليوم ده ورايح) */
export async function updateTask(t: DayTask, patch: TaskPatch, scope: 'one' | 'all' = 'one') {
  if (!t.recurrenceId || scope === 'one') {
    // لو الهدف اتغيّر، الجزء القديم مبقاش تبعه
    await materialize(t, { ...patch, dismissedCarry: false })
    return
  }
  await changeRecurrenceFrom(t.recurrenceId, t.recurrenceDate ?? t.date, {
    title: patch.title ?? t.title,
    durationMins: patch.durationMins ?? t.durationMins,
    category: patch.category ?? t.category,
    time: patch.time,
    goalId: patch.goalId,
  })
}

export type RecurrencePatch = Partial<Pick<Recurrence, 'title' | 'durationMins' | 'category' | 'time' | 'goalId' | 'rule' | 'days' | 'weekday'>>

/** عدّل حاجة ثابتة من يوم معيّن ورايح (اللي فات بيفضل زي ما هو) */
export async function changeRecurrenceFrom(recId: string, origin: string, patch: RecurrencePatch) {
  await db.transaction('rw', db.tasks, db.recurrences, async () => {
    const r = await db.recurrences.get(recId)
    if (!r) return
    let id = r.id
    if (origin <= r.startDate) {
      await db.recurrences.update(r.id, patch)
    } else {
      // القاعدة القديمة بتخلص امبارح، وقاعدة جديدة بالتعديل من اليوم ده
      await db.recurrences.update(r.id, { endDate: toDateStr(addDays(fromDateStr(origin), -1)) })
      const newRec: Recurrence = { ...r, ...patch, id: newId(), startDate: origin, skipDates: r.skipDates.filter((d) => d >= origin) }
      await db.recurrences.add(newRec)
      // النسخ المتسجلة من اليوم ده ورايح تتنقل للقاعدة الجديدة
      const later = (await db.tasks.where('recurrenceId').equals(r.id).toArray()).filter(
        (x) => (x.recurrenceDate ?? x.date) >= origin,
      )
      for (const x of later) await db.tasks.update(x.id, { recurrenceId: newRec.id })
      id = newRec.id
    }
    const updated = (await db.recurrences.get(id))!
    const mats = (await db.tasks.where('recurrenceId').equals(id).toArray()).filter(
      (x) => !x.done && (x.recurrenceDate ?? x.date) >= origin,
    )
    for (const x of mats) {
      // لو الأيام اتغيّرت واليوم ده مبقاش منها، شيل النسخة
      if (!occursOn({ ...updated, skipDates: [] }, x.recurrenceDate ?? x.date)) await db.tasks.delete(x.id)
      else
        await db.tasks.update(x.id, {
          title: updated.title,
          durationMins: updated.durationMins,
          category: updated.category,
          time: updated.time,
          goalId: updated.goalId,
        })
    }
  })
}

/** ضيف حاجة ثابتة بتتكرر في أيام معيّنة */
export async function addRecurrence(input: {
  title: string
  durationMins: number
  category: Category
  time?: string
  days: number[]
  startDate: string
}) {
  const days = [...new Set(input.days)].sort((a, b) => a - b)
  await db.recurrences.add({
    id: newId(),
    title: input.title,
    durationMins: input.durationMins,
    category: input.category,
    time: input.time,
    rule: days.length === 7 ? 'daily' : 'days',
    days,
    startDate: input.startDate,
    skipDates: [],
  })
}

/** وقّف حاجة ثابتة من يوم معيّن (اللي فات بيفضل في السجل) */
export async function stopRecurrenceFrom(recId: string, origin: string) {
  await db.transaction('rw', db.tasks, db.recurrences, async () => {
    const r = await db.recurrences.get(recId)
    if (!r) return
    if (origin <= r.startDate) await db.recurrences.delete(r.id)
    else await db.recurrences.update(r.id, { endDate: toDateStr(addDays(fromDateStr(origin), -1)) })
    const later = await db.tasks.where('recurrenceId').equals(recId).toArray()
    await db.tasks.bulkDelete(later.filter((x) => !x.done && (x.recurrenceDate ?? x.date) >= origin).map((x) => x.id))
  })
}

/** الحاجات الثابتة اللي لسه شغالة (أو هتبدأ) */
export function useActiveRecurrences(today: string) {
  return useLiveQuery(
    async () =>
      (await db.recurrences.toArray())
        .filter((r) => !r.endDate || r.endDate >= today)
        .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99') || a.title.localeCompare(b.title)),
    [today],
  )
}

/** انقل مهمة ليوم تاني */
export async function moveTask(t: DayTask, date: string) {
  await materialize(t, { date, dismissedCarry: false })
}

/** المهام اللي متخلصتش من أيام فاتت (§5.7) */
export function useCarryOver(today: string) {
  return useLiveQuery(
    async () =>
      (await db.tasks.where('date').below(today).toArray()).filter(
        (t) => !t.done && !t.recurrenceId && !t.dismissedCarry,
      ),
    [today],
  )
}

export async function carryToToday(ids: string[], today: string) {
  await db.tasks.where('id').anyOf(ids).modify({ date: today })
}

export async function dismissCarry(ids: string[]) {
  await db.tasks.where('id').anyOf(ids).modify({ dismissedCarry: true })
}
