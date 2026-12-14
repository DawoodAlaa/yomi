// رسايل صغيرة بتظهر تحت لثواني (ومعاها «تراجع» لو مسحت حاجة)
import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  text: string
  undo?: () => Promise<void> | void
  tone?: 'default' | 'success'
}

let toasts: Toast[] = []
let nextId = 1
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function toast(text: string, opts: { undo?: Toast['undo']; tone?: Toast['tone'] } = {}) {
  const t: Toast = { id: nextId++, text, ...opts }
  toasts = [...toasts.slice(-2), t] // آخر 3 بس
  emit()
  setTimeout(() => dismiss(t.id), opts.undo ? 6000 : 3200)
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => toasts,
  )
}
