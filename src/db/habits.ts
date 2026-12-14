import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from './db'
import type { Habit, HabitLog } from './types'

export function useHabits() {
  return useLiveQuery(async () => {
    const [habits, logs] = await Promise.all([db.habits.orderBy('order').toArray(), db.habitLogs.toArray()])
    return { habits: habits.filter((h) => !h.archived), logs }
  }, [])
}

/** مجموعة الأيام اللي العادة اتعملت فيها */
export const doneDates = (logs: HabitLog[], habitId: string) =>
  new Set(logs.filter((l) => l.habitId === habitId && l.done).map((l) => l.date))

export async function toggleHabit(habitId: string, date: string, done: boolean) {
  await db.habitLogs.put({ habitId, date, done })
}

export async function addHabit(name: string) {
  const all = await db.habits.orderBy('order').toArray()
  await db.habits.add({ id: newId(), name, order: (all.at(-1)?.order ?? 0) + 1 })
}

export async function archiveHabit(h: Habit) {
  await db.habits.update(h.id, { archived: true })
}

export async function reorderHabits(ids: string[]) {
  await db.transaction('rw', db.habits, async () => {
    for (let i = 0; i < ids.length; i++) await db.habits.update(ids[i], { order: i + 1 })
  })
}

export async function renameHabit(id: string, name: string) {
  await db.habits.update(id, { name })
}
