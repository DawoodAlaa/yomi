import { useState } from 'react'
import { toast } from '../lib/toast'
import { withUndo } from '../db/undo'
import { Trash2, X } from 'lucide-react'
import { Sheet } from './Sheet'
import { ChoiceChip, Label, ghostBtn, inputCls, primaryBtn } from './ui'
import { CATEGORIES, RULE_LABELS, deleteTask, updateTask, type DayTask } from '../db/tasks'
import { useGoals } from '../db/goals'
import type { Category } from '../db/types'

const DURS: [number, string][] = [
  [15, '15د'],
  [30, '30د'],
  [60, '1س'],
  [90, '1.5س'],
  [120, '2س'],
  [180, '3س'],
]

/** تعديل مهمة: الاسم، اليوم، الساعة، المدة، النوع، والربط بهدف */
export function TaskSheet({ task, onClose }: { task: DayTask; onClose: () => void }) {
  const goals = useGoals() ?? []
  const [title, setTitle] = useState(task.title)
  const [date, setDate] = useState(task.date)
  const [time, setTime] = useState(task.time ?? '')
  const [dur, setDur] = useState(task.durationMins)
  const [cat, setCat] = useState<Category>(task.category)
  const [goalId, setGoalId] = useState(task.goalId ?? '')
  const [itemId, setItemId] = useState(task.goalItemId ?? '')
  const [askDelete, setAskDelete] = useState(false)
  const goal = goals.find((g) => g.id === goalId)
  const recurring = !!task.recurrenceId

  const patch = () => ({
    title: title.trim() || task.title,
    date,
    time: time || undefined,
    durationMins: Math.max(5, Math.round(dur)),
    category: cat,
    goalId: goalId || undefined,
    goalItemId: goalId && itemId ? itemId : undefined,
  })

  const save = async (scope: 'one' | 'all') => {
    await updateTask(task, patch(), scope)
    toast('اتحفظت', { tone: 'success' })
    onClose()
  }
  const remove = async (scope: 'one' | 'all') => {
    await withUndo(['tasks', 'recurrences'], `اتمسحت «${task.title}»`, () => deleteTask(task, scope))
    onClose()
  }

  return (
    <Sheet title="تعديل المهمة" onClose={onClose}>
      {recurring && task.rule && (
        <p className="m-0 rounded-xl bg-[var(--cat-study-bg)] px-3 py-2 text-[13px] font-semibold text-accent-text">
          دي مهمة بتتكرر ({RULE_LABELS[task.rule]}).
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="edit-title">الاسم</Label>
        <input id="edit-title" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3 [&>div]:min-w-0">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-date">اليوم{recurring ? ' (للمرة دي بس)' : ''}</Label>
          <input id="edit-date" type="date" className={inputCls} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="edit-time">الساعة (اختياري)</Label>
          <div className="flex items-center gap-1">
            <input id="edit-time" type="time" className={inputCls} value={time} onChange={(e) => setTime(e.target.value)} />
            {time && (
              <button type="button" aria-label="شيل الساعة" onClick={() => setTime('')} className="flex h-11 w-9 shrink-0 items-center justify-center text-muted">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>المدة</Label>
        <div className="grid grid-cols-6 gap-1.5">
          {DURS.map(([m, l]) => (
            <ChoiceChip key={m} on={dur === m} onClick={() => setDur(m)} className="px-0">
              {l}
            </ChoiceChip>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-muted">
          أو بالدقيقة:
          <input
            type="number"
            inputMode="numeric"
            min={5}
            max={720}
            className={`${inputCls} min-h-11 w-24 text-center`}
            value={dur}
            onChange={(e) => setDur(Number(e.target.value) || 0)}
          />
        </label>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label>النوع</Label>
        <div className="grid grid-cols-4 gap-1.5">
          {CATEGORIES.map((c) => (
            <ChoiceChip
              key={c.id}
              on={cat === c.id}
              onClick={() => setCat(c.id)}
              color={{ bg: `var(--cat-${c.id}-bg)`, fg: `var(--cat-${c.id}-fg)` }}
            >
              {c.label}
            </ChoiceChip>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="edit-goal">مرتبطة بهدف؟</Label>
        <select
          id="edit-goal"
          className={inputCls}
          value={goalId}
          onChange={(e) => {
            setGoalId(e.target.value)
            setItemId('')
          }}
        >
          <option value="">من غير هدف</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
        {goal && goal.items.length > 0 && (
          <select aria-label="الجزء" className={inputCls} value={itemId} onChange={(e) => setItemId(e.target.value)}>
            <option value="">من غير جزء معيّن</option>
            {goal.items
              .filter((i) => !i.done || i.id === itemId)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.title}
                </option>
              ))}
          </select>
        )}
      </div>

      {recurring ? (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={`${primaryBtn} text-sm`} onClick={() => save('one')}>
            احفظ للمرة دي بس
          </button>
          <button type="button" className={`${ghostBtn} min-h-12`} onClick={() => save('all')}>
            احفظ لكل المرات
          </button>
        </div>
      ) : (
        <button type="button" className={primaryBtn} onClick={() => save('one')}>
          احفظ
        </button>
      )}

      {!askDelete ? (
        <button type="button" onClick={() => setAskDelete(true)} className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-warn-fg">
          <Trash2 size={16} aria-hidden />
          امسح المهمة
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-3 text-[13px] font-semibold text-warn-fg">
          {recurring ? 'تمسح إيه؟' : 'متأكد إنك عايز تمسحها؟'}
          <div className="grid grid-cols-2 gap-2">
            {recurring ? (
              <>
                <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={() => remove('one')}>
                  المرة دي بس
                </button>
                <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={() => remove('all')}>
                  كل المرات
                </button>
              </>
            ) : (
              <>
                <button type="button" className={`${ghostBtn} border-warn-fg text-warn-fg`} onClick={() => remove('one')}>
                  أيوه، امسحها
                </button>
                <button type="button" className={ghostBtn} onClick={() => setAskDelete(false)}>
                  لأ
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </Sheet>
  )
}
