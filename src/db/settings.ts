import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { Settings } from './types'

export const DEFAULT_SETTINGS: Settings = {
  id: 'main',
  onboarded: false,
  theme: 'auto',
  why: 'عشان أبني حاجتي بنفسي، وأوصل لاستقلالي المادي، وأعمل الماستر في أوروبا.',
  weeklyStudyTargetMins: 600,
  focus: { focusMins: 25, shortMins: 5, longMins: 15 },
  defaultPlanView: 'day',
  notifications: {
    morning: { on: true, time: '09:15' },
    night: { on: true, time: '23:30' },
    deadlines: true,
    focusEnd: true,
  },
  backup: { auto: false },
  sleep: {
    mode: 'same',
    same: { wake: '09:00', sleep: '00:30' },
    days: Array.from({ length: 7 }, () => ({ wake: '09:00', sleep: '00:30' })),
    split: { on: false, from: '15:00', to: '16:30' },
  },
}

// لو الإعدادات مش موجودة (أول فتحة) بنحط القيم الافتراضية
export async function ensureSettings() {
  const s = await db.settings.get('main')
  if (!s) {
    await db.settings.put(DEFAULT_SETTINGS)
  } else if (s.onboarded === undefined) {
    // نسخة قديمة: لو فيه بيانات خلاص مش محتاج شاشات البداية
    const has = (await db.tasks.count()) + (await db.goals.count()) + (await db.recurrences.count()) > 0
    await db.settings.update('main', { onboarded: has })
  }
}

/** الإعدادات زي ما هي في الجهاز (undefined لحد ما تتحمّل) */
export function useStoredSettings() {
  return useLiveQuery(() => db.settings.get('main'), [])
}

// بيرجع الإعدادات وبيتحدث لوحده لما تتغير من أي شاشة
export function useSettings(): Settings {
  return useLiveQuery(() => db.settings.get('main'), []) ?? DEFAULT_SETTINGS
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>) {
  const cur = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  await db.settings.put({ ...cur, ...patch, id: 'main' })
}
