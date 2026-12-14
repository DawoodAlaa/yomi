import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from './db'
import type { Goal, GoalItem, GoalKind } from './types'
import { daysLeft, goalPct } from '../lib/calc'

export const KINDS: { id: GoalKind; label: string; color: string; soft: string; text: string; darkSoft: string; darkText: string }[] = [
  { id: 'subject', label: 'مادة', color: '#2F5BEA', soft: '#E4E9F7', text: '#2348C9', darkSoft: '#22305A', darkText: '#B9C8FF' },
  { id: 'course', label: 'كورس', color: '#8B5CF6', soft: '#F1ECFB', text: '#6B3FC4', darkSoft: '#2E2446', darkText: '#CDB8FF' },
  { id: 'project', label: 'مشروع', color: '#10A37F', soft: '#DDF4EC', text: '#0B7A55', darkSoft: '#143328', darkText: '#7EE0B8' },
  { id: 'goal', label: 'هدف', color: '#F59E3B', soft: '#FFF1E0', text: '#9A5B00', darkSoft: '#3A2A14', darkText: '#FFC37A' },
]
export const kindOf = (k: GoalKind) => KINDS.find((x) => x.id === k) ?? KINDS[0]

export interface GoalView extends Goal {
  items: GoalItem[]
  done: number
  total: number
  pct: number
  deadline?: { id: string; title: string; date: string; days: number }
  focusMins: number
}

/** كل الأهداف النشطة ومعاها التقدم والمعاد ووقت التركيز */
export function useGoals() {
  return useLiveQuery(async (): Promise<GoalView[]> => {
    const [goals, items, deadlines, sessions] = await Promise.all([
      db.goals.orderBy('createdAt').toArray(),
      db.goalItems.orderBy('order').toArray(),
      db.deadlines.toArray(),
      db.focusSessions.toArray(),
    ])
    return goals
      .filter((g) => !g.archived)
      .map((g) => {
        const its = items.filter((i) => i.goalId === g.id)
        const done = its.filter((i) => i.done).length
        const dl =
          deadlines.find((d) => d.id === g.deadlineId) ??
          deadlines.filter((d) => d.goalId === g.id).sort((a, b) => a.date.localeCompare(b.date))[0]
        return {
          ...g,
          items: its,
          done,
          total: its.length,
          pct: goalPct(done, its.length),
          deadline: dl ? { id: dl.id, title: dl.title, date: dl.date, days: daysLeft(dl.date) } : undefined,
          focusMins: sessions.filter((s) => s.goalId === g.id).reduce((a, s) => a + s.mins, 0),
        }
      })
  }, [])
}

/** خريطة سريعة: id الهدف → اسمه */
export function useGoalNames() {
  return useLiveQuery(async () => new Map((await db.goals.toArray()).map((g) => [g.id, g.title])), [])
}

export async function addGoal(title: string, kind: GoalKind) {
  const id = newId()
  await db.goals.add({ id, title, kind, createdAt: Date.now() })
  return id
}

export async function deleteGoal(id: string) {
  await db.transaction('rw', [db.goals, db.goalItems, db.tasks, db.deadlines, db.recurrences], async () => {
    await db.goals.delete(id)
    await db.goalItems.where('goalId').equals(id).delete()
    // المهام والمواعيد بتفضل، بس من غير ربط
    await db.tasks.where('goalId').equals(id).modify({ goalId: undefined, goalItemId: undefined })
    await db.deadlines.where('goalId').equals(id).modify({ goalId: undefined })
    const recs = (await db.recurrences.toArray()).filter((r) => r.goalId === id)
    for (const r of recs) await db.recurrences.update(r.id, { goalId: undefined })
  })
}

export async function addGoalItem(goalId: string, title: string) {
  const last = await db.goalItems.where('goalId').equals(goalId).sortBy('order')
  await db.goalItems.add({ id: newId(), goalId, title, done: false, order: (last.at(-1)?.order ?? 0) + 1 })
}

export async function toggleGoalItem(item: GoalItem) {
  const done = !item.done
  await db.goalItems.update(item.id, { done, doneAt: done ? Date.now() : undefined })
}

export async function deleteGoalItem(id: string) {
  await db.transaction('rw', db.goalItems, db.tasks, async () => {
    await db.goalItems.delete(id)
    await db.tasks.where('goalItemId').equals(id).modify({ goalItemId: undefined })
  })
}

export const avgPct = (goals: GoalView[]) =>
  goals.length ? Math.round(goals.reduce((a, g) => a + g.pct, 0) / goals.length) : 0

export const goalDaysLeft = daysLeft

/** رتّب أجزاء الهدف بالترتيب الجديد */
export async function reorderGoalItems(ids: string[]) {
  await db.transaction('rw', db.goalItems, async () => {
    for (let i = 0; i < ids.length; i++) await db.goalItems.update(ids[i], { order: i + 1 })
  })
}

export async function updateGoal(id: string, patch: Partial<Pick<Goal, 'title' | 'kind'>>) {
  await db.goals.update(id, patch)
}

export async function renameGoalItem(id: string, title: string) {
  await db.transaction('rw', db.goalItems, db.tasks, async () => {
    const item = await db.goalItems.get(id)
    await db.goalItems.update(id, { title })
    // المهام المربوطة اللي لسه متعملتش واسمها زي الجزء، تاخد الاسم الجديد
    if (item) await db.tasks.where('goalItemId').equals(id).modify((t) => {
      if (!t.done && t.title === item.title) t.title = title
    })
  })
}
