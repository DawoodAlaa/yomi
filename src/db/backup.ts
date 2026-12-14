// النسخة الاحتياطية: تصدير واسترجاع كل البيانات كملف JSON
import { ALL_TABLES, db } from './db'
import { updateSettings } from './settings'
import { toDateStr } from '../lib/dates'

const SNAPSHOT_KEY = 'yomi.snapshot'

export interface BackupFile {
  app: 'yomi'
  version: 1
  exportedAt: number
  data: Record<string, unknown[]>
}

export async function collectAll(): Promise<BackupFile> {
  const data: Record<string, unknown[]> = {}
  for (const name of ALL_TABLES) data[name] = await db.table(name).toArray()
  return { app: 'yomi', version: 1, exportedAt: Date.now(), data }
}

/** نزّل ملف yomi-backup-YYYY-MM-DD.json */
export async function exportFile() {
  const backup = await collectAll()
  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `yomi-backup-${toDateStr(new Date())}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  await updateSettings({ backup: { ...(await currentBackup()), lastAt: Date.now() } })
}

async function currentBackup() {
  return (await db.settings.get('main'))?.backup ?? { auto: false }
}

export function parseBackup(text: string): BackupFile {
  const obj = JSON.parse(text)
  if (!obj || obj.app !== 'yomi' || typeof obj.data !== 'object') throw new Error('bad file')
  return obj as BackupFile
}

/** بيمسح البيانات الحالية ويحط اللي في النسخة مكانها */
export async function restoreBackup(b: BackupFile) {
  await db.transaction('rw', ALL_TABLES.map((n) => db.table(n)), async () => {
    for (const name of ALL_TABLES) {
      const t = db.table(name)
      await t.clear()
      const rows = b.data[name]
      if (Array.isArray(rows) && rows.length) await t.bulkPut(rows)
    }
  })
}

/** نسخة جوه الجهاز (بتتعمل بزرار «اعمل نسخة دلوقتي» أو تلقائي كل يوم) */
export async function saveSnapshot() {
  const backup = await collectAll()
  localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(backup))
  await updateSettings({ backup: { ...(await currentBackup()), lastAt: backup.exportedAt } })
}

export function readSnapshot(): BackupFile | null {
  try {
    const raw = localStorage.getItem(SNAPSHOT_KEY)
    return raw ? parseBackup(raw) : null
  } catch {
    return null
  }
}

/** لو النسخة التلقائية شغالة ومتعملتش النهارده، اعملها */
export async function autoSnapshotIfDue() {
  const s = await db.settings.get('main')
  if (!s?.backup.auto) return
  const last = s.backup.lastAt
  if (last && toDateStr(new Date(last)) === toDateStr(new Date())) return
  await saveSnapshot()
}
