import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from './db'
import type { Deadline } from './types'
import { daysLeft } from '../lib/calc'

export interface DeadlineView extends Deadline {
  days: number
}

/** كل المواعيد مترتبة بالتاريخ، ومعاها عدد الأيام الفاضلة */
export function useDeadlines(today = new Date()) {
  const key = today.toDateString()
  return useLiveQuery(async () => {
    const all = await db.deadlines.orderBy('date').toArray()
    return all.map((d) => ({ ...d, days: daysLeft(d.date, today) }))
  }, [key])
}

/** أقرب معاد لسه مجاش */
export const nearestUpcoming = (list: DeadlineView[] | undefined) => list?.find((d) => d.days >= 0)

export async function addDeadline(d: Omit<Deadline, 'id'>) {
  const id = newId()
  await db.transaction('rw', db.deadlines, db.goals, async () => {
    await db.deadlines.add({ ...d, id })
    if (d.goalId) await db.goals.update(d.goalId, { deadlineId: id })
  })
}

export async function deleteDeadline(id: string) {
  await db.transaction('rw', db.deadlines, db.goals, async () => {
    await db.deadlines.delete(id)
    await db.goals.where('deadlineId').equals(id).modify({ deadlineId: undefined })
  })
}

/** «بعد 5 أيام» / «بكرة» / «النهارده» */
export const afterDays = (n: number) =>
  n === 0 ? 'النهارده' : n === 1 ? 'بكرة' : `بعد ${n} ${n >= 3 && n <= 10 ? 'أيام' : 'يوم'}`

export async function updateDeadline(id: string, patch: Partial<Omit<Deadline, 'id'>>) {
  await db.transaction('rw', db.deadlines, db.goals, async () => {
    const old = await db.deadlines.get(id)
    await db.deadlines.update(id, patch)
    if (old && 'goalId' in patch && old.goalId !== patch.goalId) {
      if (old.goalId) await db.goals.where('deadlineId').equals(id).modify({ deadlineId: undefined })
      if (patch.goalId) await db.goals.update(patch.goalId, { deadlineId: id })
    }
  })
}
