// عدّاد التركيز. بيعتمد على وقت البداية/النهاية المتسجل، مش على العدّ بالثواني،
// عشان يفضل مظبوط لو قفلت الشاشة أو خرجت من التطبيق.
import { useEffect, useSyncExternalStore } from 'react'
import { db, newId } from '../db/db'
import { useSettings } from '../db/settings'
import { beep, showNotification } from './notify'

export type FocusMode = 'focus' | 'short' | 'long'

export interface FocusState {
  mode: FocusMode
  running: boolean
  endsAt?: number // لما العداد شغال
  left: number // بالثواني (لما يكون واقف)
  blockStart?: number // أول مرة بدأت فيها جلسة التركيز دي
  done: number // عدد جلسات التركيز اللي خلصت في الدورة
  taskId?: string
  taskTitle?: string
  goalId?: string
  msg?: string
}

export interface Lengths {
  focus: number
  short: number
  long: number
}

const KEY = 'yomi.focus'
const listeners = new Set<() => void>()
let state: FocusState = load()

function load(): FocusState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch {
    /* ignore */
  }
  return { mode: 'focus', running: false, left: 25 * 60, done: 0 }
}

function set(patch: Partial<FocusState>) {
  state = { ...state, ...patch }
  localStorage.setItem(KEY, JSON.stringify(state))
  listeners.forEach((l) => l())
}

export function useFocusState() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export const secsLeft = (s: FocusState, now = Date.now()) =>
  s.running && s.endsAt ? Math.max(0, Math.ceil((s.endsAt - now) / 1000)) : s.left

export const lengthOf = (mode: FocusMode, L: Lengths) => L[mode] * 60

export const focus = {
  start() {
    set({ running: true, endsAt: Date.now() + state.left * 1000, blockStart: state.blockStart ?? Date.now(), msg: '' })
  },
  pause() {
    set({ running: false, left: secsLeft(state), endsAt: undefined })
  },
  reset(L: Lengths) {
    set({ running: false, endsAt: undefined, left: lengthOf(state.mode, L), blockStart: undefined, msg: '' })
  },
  setMode(mode: FocusMode, L: Lengths) {
    set({ mode, running: false, endsAt: undefined, left: lengthOf(mode, L), blockStart: undefined, msg: '' })
  },
  /** اختار المهمة اللي هتركز عليها */
  setTask(t: { id: string; title: string; goalId?: string } | null, L: Lengths) {
    if (t && t.id === state.taskId) return
    const patch: Partial<FocusState> = { taskId: t?.id, taskTitle: t?.title, goalId: t?.goalId }
    // لو العداد مش شغال، ابدأ جلسة تركيز جديدة
    if (!state.running) Object.assign(patch, { mode: 'focus', left: L.focus * 60, blockStart: undefined, msg: '' })
    set(patch)
  },
  /** لما الوقت يخلص أو تدوس «تخطّي» */
  async finish(L: Lengths, opts: { notify: boolean; skipped?: boolean }) {
    const s = state
    const end = s.running && s.endsAt && !opts.skipped ? s.endsAt : Date.now()
    if (s.mode === 'focus') {
      const elapsed = opts.skipped
        ? Math.round((lengthOf('focus', L) - secsLeft(s)) / 60)
        : L.focus
      const done = s.done + 1
      const next: FocusMode = done % 4 === 0 ? 'long' : 'short'
      set({
        mode: next,
        running: false,
        endsAt: undefined,
        left: lengthOf(next, L),
        blockStart: undefined,
        done,
        msg: next === 'long' ? 'خلصت 4 جلسات — خد 15 دقيقة راحة، تستاهل.' : 'عاش! خد 5 دقايق راحة.',
      })
      if (elapsed >= 1) {
        await db.focusSessions.add({
          id: newId(),
          start: s.blockStart ?? end - elapsed * 60000,
          end,
          mins: elapsed,
          taskId: s.taskId,
          taskTitle: s.taskTitle,
          goalId: s.goalId,
        })
      }
      if (opts.notify && !opts.skipped) {
        beep()
        showNotification('يومي · خلصت جلسة تركيز', next === 'long' ? 'خلصت 4 جلسات — خد 15 دقيقة راحة.' : 'عاش! خد 5 دقايق راحة.')
      }
    } else {
      set({
        mode: 'focus',
        running: false,
        endsAt: undefined,
        left: lengthOf('focus', L),
        blockStart: undefined,
        msg: 'الراحة خلصت — يلا جلسة كمان.',
      })
      if (opts.notify && !opts.skipped) {
        beep()
        showNotification('يومي · الراحة خلصت', 'يلا جلسة كمان.')
      }
    }
  },
}

/** بيتشغل مرة واحدة في التطبيق كله: بيشوف لو الوقت خلص حتى لو إنت في شاشة تانية */
export function useFocusEngine() {
  const settings = useSettings()
  const L: Lengths = { focus: settings.focus.focusMins, short: settings.focus.shortMins, long: settings.focus.longMins }
  const notify = settings.notifications.focusEnd
  useEffect(() => {
    const check = () => {
      if (state.running && state.endsAt && Date.now() >= state.endsAt) focus.finish(L, { notify })
    }
    check()
    const id = setInterval(check, 1000)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', check)
    }
  }, [L.focus, L.short, L.long, notify]) // eslint-disable-line react-hooks/exhaustive-deps

  // لو غيّرت مدة التركيز من الإعدادات والعداد واقف في أوله، حدّث الوقت
  useEffect(() => {
    if (!state.running && state.blockStart === undefined && state.left !== lengthOf(state.mode, L)) {
      set({ left: lengthOf(state.mode, L) })
    }
  }, [L.focus]) // eslint-disable-line react-hooks/exhaustive-deps
  return L
}

export function useLengths(): Lengths {
  const s = useSettings()
  return { focus: s.focus.focusMins, short: s.focus.shortMins, long: s.focus.longMins }
}
