// «تراجع» بعد المسح: بناخد نسخة من الجداول قبل المسح، ولو دوست تراجع بنرجّعها
import { db } from './db'
import { toast } from '../lib/toast'
import { haptic } from '../lib/haptics'

type TableName = 'tasks' | 'recurrences' | 'goals' | 'goalItems' | 'deadlines' | 'habits' | 'periodGoals'

export async function withUndo(tables: TableName[], text: string, action: () => Promise<unknown>) {
  const snap: Record<string, unknown[]> = {}
  for (const t of tables) snap[t] = await db.table(t).toArray()
  await action()
  haptic()
  toast(text, {
    undo: async () => {
      await db.transaction('rw', tables.map((t) => db.table(t)), async () => {
        for (const t of tables) {
          await db.table(t).clear()
          await db.table(t).bulkPut(snap[t])
        }
      })
    },
  })
}
