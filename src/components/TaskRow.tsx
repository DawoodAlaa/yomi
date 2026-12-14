import type { ReactNode } from 'react'
import type { DayTask } from '../db/tasks'
import { RULE_LABELS } from '../db/tasks'
import { fmtMins, fmtTime } from '../lib/dates'
import { CategoryChip, GoalChip, RepeatLabel, RoundCheck } from './ui'

/** صف مهمة: علامة + اسم + الوقت والمدة + النوع + الهدف + التكرار، ومعاه زرار في الآخر */
export function TaskRow({
  task,
  goalName,
  onToggle,
  trailing,
  showTime = true,
  onOpen,
}: {
  task: DayTask
  goalName?: string
  onToggle: () => void
  trailing?: ReactNode
  showTime?: boolean
  onOpen?: () => void // الضغط على المهمة بيفتح التعديل
}) {
  const meta = showTime && task.time ? `${fmtTime(task.time)} · ${fmtMins(task.durationMins)}` : fmtMins(task.durationMins)
  return (
    <div className={`anim-item flex items-center gap-1 rounded-2xl bg-card py-1.5 ps-1 pe-2 transition-opacity duration-300 ${task.done ? 'opacity-75' : ''}`}>
      <RoundCheck done={task.done} onClick={onToggle} label={(task.done ? 'إلغاء إنهاء: ' : 'خلصت: ') + task.title} />
      <button
        type="button"
        onClick={onOpen}
        disabled={!onOpen}
        className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-start gap-1 text-start disabled:cursor-default"
      >
        <span className={`text-[15px] font-semibold break-words transition-colors duration-300 ${task.done ? 'text-done-ink line-through' : ''}`}>
          {task.title}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span>{meta}</span>
          <CategoryChip category={task.category} />
          {goalName && <GoalChip name={goalName} />}
          {task.rule && <RepeatLabel text={task.ruleText ?? RULE_LABELS[task.rule]} />}
        </span>
      </button>
      {trailing}
    </div>
  )
}
