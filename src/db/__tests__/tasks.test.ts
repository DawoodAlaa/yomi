// اختبارات المهام المتكررة والتعديل والربط بالأهداف (على قاعدة بيانات وهمية)
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db'
import { addTask, deleteTask, loadTasksInRange, moveTask, toggleTask, updateTask } from '../tasks'
import { addGoal, addGoalItem } from '../goals'

const titles = async (s: string, e = s) => (await loadTasksInRange(s, e)).map((t) => `${t.date} ${t.title}${t.done ? ' ✓' : ''}`)

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('المهام المتكررة', () => {
  beforeEach(async () => {
    // الاتنين 14 ديسمبر، كل يوم ماعدا الجمعة
    await addTask({ title: 'شيفت', date: '2026-12-14', durationMins: 180, category: 'work', repeat: 'exceptFriday' })
  })

  it('بتظهر كل يوم ماعدا الجمعة، ومن يوم البداية', async () => {
    expect(await titles('2026-12-13', '2026-12-19')).toEqual([
      '2026-12-14 شيفت',
      '2026-12-15 شيفت',
      '2026-12-16 شيفت',
      '2026-12-17 شيفت',
      '2026-12-19 شيفت',
    ])
  })

  it('التعليم بيسجّل النسخة دي بس', async () => {
    const [t] = await loadTasksInRange('2026-12-15', '2026-12-15')
    await toggleTask(t)
    expect(await titles('2026-12-15', '2026-12-16')).toEqual(['2026-12-15 شيفت ✓', '2026-12-16 شيفت'])
    expect(await db.tasks.count()).toBe(1)
  })

  it('«المرة دي بس» في المسح', async () => {
    const [t] = await loadTasksInRange('2026-12-15', '2026-12-15')
    await deleteTask(t, 'one')
    expect(await titles('2026-12-14', '2026-12-16')).toEqual(['2026-12-14 شيفت', '2026-12-16 شيفت'])
  })

  it('«كل المرات» في المسح بتوقف من اليوم ده ورايح', async () => {
    const [t] = await loadTasksInRange('2026-12-16', '2026-12-16')
    await deleteTask(t, 'all')
    expect(await titles('2026-12-14', '2026-12-19')).toEqual(['2026-12-14 شيفت', '2026-12-15 شيفت'])
  })

  it('تعديل «المرة دي بس»', async () => {
    const [t] = await loadTasksInRange('2026-12-15', '2026-12-15')
    await updateTask(t, { title: 'شيفت بدري', durationMins: 120 }, 'one')
    const list = await loadTasksInRange('2026-12-14', '2026-12-16')
    expect(list.map((x) => `${x.title} ${x.durationMins}`)).toEqual(['شيفت 180', 'شيفت بدري 120', 'شيفت 180'])
  })

  it('تعديل «كل المرات» من نص الأسبوع', async () => {
    const [done] = await loadTasksInRange('2026-12-14', '2026-12-14')
    await toggleTask(done)
    const [t] = await loadTasksInRange('2026-12-16', '2026-12-16')
    await updateTask(t, { title: 'شيفت جديد', durationMins: 240 }, 'all')
    const list = await loadTasksInRange('2026-12-14', '2026-12-17')
    expect(list.map((x) => `${x.date} ${x.title} ${x.durationMins}${x.done ? ' ✓' : ''}`)).toEqual([
      '2026-12-14 شيفت 180 ✓',
      '2026-12-15 شيفت 180',
      '2026-12-16 شيفت جديد 240',
      '2026-12-17 شيفت جديد 240',
    ])
  })

  it('نقل نسخة ليوم تاني ميكرّرهاش', async () => {
    const [t] = await loadTasksInRange('2026-12-15', '2026-12-15')
    await moveTask(t, '2026-12-18')
    expect(await titles('2026-12-15', '2026-12-18')).toEqual(['2026-12-16 شيفت', '2026-12-17 شيفت', '2026-12-18 شيفت'])
  })
})

describe('الربط بالأهداف', () => {
  it('تعليم المهمة بيعلّم الجزء، وشيل العلامة بيشيله', async () => {
    const g = await addGoal('مادة البرمجة', 'subject')
    for (const n of ['1', '2', '3', '4']) await addGoalItem(g, n)
    const items = await db.goalItems.where('goalId').equals(g).sortBy('order')
    await db.goalItems.update(items[0].id, { done: true })
    await addTask({ title: 'TMA', date: '2026-12-14', durationMins: 90, category: 'study', goalId: g, goalItemId: items[3].id, repeat: 'once' })
    const [t] = await loadTasksInRange('2026-12-14', '2026-12-14')
    expect(await toggleTask(t)).toBe('مادة البرمجة: 25% ← 50% — كمّل كده!')
    expect((await db.goalItems.get(items[3].id))?.done).toBe(true)
    const [t2] = await loadTasksInRange('2026-12-14', '2026-12-14')
    await toggleTask(t2)
    expect((await db.goalItems.get(items[3].id))?.done).toBe(false)
  })
})
