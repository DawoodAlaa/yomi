import { useState } from 'react'
import { toast } from '../lib/toast'
import { withUndo } from '../db/undo'
import { addDays } from 'date-fns'
import { Bell, Plus, X } from 'lucide-react'
import { PageTitle, TabScreen } from '../components/Layout'
import { ChoiceChip, SectionHead, inputCls, primaryBtn } from '../components/ui'
import { addDeadline, deleteDeadline, updateDeadline, useDeadlines, type DeadlineView } from '../db/deadlines'
import { Sheet } from '../components/Sheet'
import { ghostBtn } from '../components/ui'
import { useGoals } from '../db/goals'
import type { Deadline } from '../db/types'
import { fmtDayLong, fromDateStr, toDateStr } from '../lib/dates'
import { deadlineBadge, deadlineTone, reminderActive } from '../lib/calc'
import { useNow } from '../lib/hooks'

const TONE_CLS = {
  warn: 'bg-warn-bg text-warn-fg',
  soon: 'bg-soon-bg text-soon-fg',
  blue: 'bg-[var(--cat-study-bg)] text-accent-text',
  past: 'bg-chip text-muted',
}

const REMINDS: [Deadline['remindDaysBefore'], string][] = [
  [1, 'بيوم'],
  [3, 'بـ 3 أيام'],
  [7, 'بأسبوع'],
]

export default function Dates() {
  const now = useNow(60000)
  const list = useDeadlines(now)
  const goals = useGoals() ?? []
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => toDateStr(addDays(new Date(), 7)))
  const [remind, setRemind] = useState<Deadline['remindDaysBefore']>(1)
  const [goalId, setGoalId] = useState('')
  const [editing, setEditing] = useState<DeadlineView | null>(null)

  const upcoming = (list ?? []).filter((d) => d.days >= 0)
  const past = (list ?? []).filter((d) => d.days < 0).reverse()
  const next = upcoming[0]

  const add = async () => {
    const t = title.trim()
    if (!t || !date) return
    await addDeadline({ title: t, date, remindDaysBefore: remind, goalId: goalId || undefined })
    toast(`اتضاف «${t}»`, { tone: 'success' })
    setTitle('')
    setGoalId('')
  }

  return (
    <TabScreen>
      <PageTitle title="مواعيدي المهمة" sub="امتحانات، تسليمات، وأي حاجة ليها ميعاد" />

      {next && (
        <section aria-label="أقرب معاد" className="flex items-center gap-4 rounded-[22px] bg-hero p-4 text-white">
          <div className="flex h-[76px] w-[76px] shrink-0 flex-col items-center justify-center rounded-[18px] bg-[#FFE7DC] text-[#B4410E]">
            <span className={`${next.days > 1 ? 'text-[38px]' : 'text-lg'} leading-none font-bold`}>
              {next.days > 1 ? next.days : deadlineBadge(next.days).big}
            </span>
            {next.days > 1 && (
              <span className="mt-1 text-[11px] font-semibold">{next.days <= 10 ? 'أيام فاضلة' : 'يوم فاضل'}</span>
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-xs text-[#C7D0E4]">أقرب معاد</span>
            <span className="text-lg font-bold">{next.title}</span>
            <span className="text-[13px] text-[#C7D0E4]">{fmtDayLong(fromDateStr(next.date))}</span>
          </div>
        </section>
      )}

      <SectionHead title="الجاي" meta={upcoming.length === 1 ? 'معاد واحد جاي' : upcoming.length === 2 ? 'معادين جايين' : `${upcoming.length} مواعيد جاية`} />
      {list && upcoming.length === 0 && (
        <p className="m-0 rounded-2xl bg-card p-4 text-sm text-muted">مفيش مواعيد جاية — ضيف امتحان أو تسليم تحت.</p>
      )}
      {[...upcoming, ...past].map((e) => {
        const b = deadlineBadge(e.days)
        const firing = reminderActive(e.days, e.remindDaysBefore)
        const remindDate = addDays(fromDateStr(e.date), -e.remindDaysBefore)
        const goal = e.goalId ? goals.find((g) => g.id === e.goalId) : undefined
        return (
          <div key={e.id} className="flex items-center gap-3 rounded-[18px] bg-card py-3 ps-3 pe-1.5">
            <div
              aria-hidden
              className={`flex h-[52px] w-[52px] shrink-0 flex-col items-center justify-center rounded-[14px] ${TONE_CLS[deadlineTone(e.days)]}`}
            >
              <span className={`${b.big.length > 3 ? 'text-[13px]' : 'text-[22px]'} leading-tight font-bold`}>{b.big}</span>
              {b.unit && <span className="text-[11px] font-semibold">{b.unit}</span>}
            </div>
            <button
              type="button"
              onClick={() => setEditing(e)}
              className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-start"
            >
              <span className={`text-[15px] font-semibold ${e.days < 0 ? 'text-done-ink' : ''}`}>{e.title}</span>
              <span className="text-xs text-muted">{fmtDayLong(fromDateStr(e.date))}</span>
              {goal && <span className="text-xs font-semibold text-accent-text">مرتبط بـ {goal.title}</span>}
              <span className={`flex items-center gap-1 text-xs ${firing ? 'font-semibold text-warn-fg' : 'text-muted'}`}>
                <Bell size={12} fill={firing ? '#F7A23B' : 'none'} aria-hidden />
                {e.days < 0 ? 'المعاد عدّى' : firing ? 'التذكير شغال — قرّب!' : `هفكّرك ${fmtDayLong(remindDate)}`}
              </span>
            </button>
            <button
              type="button"
              aria-label={`امسح: ${e.title}`}
              onClick={() => withUndo(['deadlines', 'goals'], `اتمسح «${e.title}»`, () => deleteDeadline(e.id))}
              className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
        )
      })}

      <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
        <h2 className="m-0 text-base font-bold">ضيف معاد جديد</h2>
        <label htmlFor="ev-title" className="text-[13px] font-semibold text-muted">
          المعاد إيه؟
        </label>
        <input
          id="ev-title"
          className={inputCls}
          value={title}
          placeholder="مثلاً: امتحان الميدترم"
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <label htmlFor="ev-date" className="text-[13px] font-semibold text-muted">
          إمتى؟
        </label>
        <input id="ev-date" type="date" className={inputCls} value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="text-[13px] font-semibold text-muted">فكّرني قبلها بـ</span>
        <div className="grid grid-cols-3 gap-2">
          {REMINDS.map(([v, l]) => (
            <ChoiceChip key={v} on={remind === v} onClick={() => setRemind(v)}>
              {l}
            </ChoiceChip>
          ))}
        </div>
        {goals.length > 0 && (
          <>
            <label htmlFor="ev-goal" className="text-[13px] font-semibold text-muted">
              مرتبط بهدف؟ (اختياري)
            </label>
            <select id="ev-goal" className={inputCls} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
              <option value="">لأ</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </>
        )}
        <button type="button" className={primaryBtn} onClick={add} disabled={!title.trim() || !date}>
          <Plus size={18} aria-hidden />
          ضيف المعاد
        </button>
        <p className="m-0 text-xs leading-relaxed text-muted">
          التذكير هيظهر في شاشة «النهارده»، وكمان هيوصلك إشعار لو فعّلت الإشعارات من الإعدادات.
        </p>
      </section>
      {editing && <DeadlineSheet d={editing} onClose={() => setEditing(null)} />}
    </TabScreen>
  )
}

/** تعديل معاد */
function DeadlineSheet({ d, onClose }: { d: DeadlineView; onClose: () => void }) {
  const goals = useGoals() ?? []
  const [title, setTitle] = useState(d.title)
  const [date, setDate] = useState(d.date)
  const [remind, setRemind] = useState<Deadline['remindDaysBefore']>(d.remindDaysBefore)
  const [goalId, setGoalId] = useState(d.goalId ?? '')
  const [askDelete, setAskDelete] = useState(false)
  const save = async () => {
    await updateDeadline(d.id, { title: title.trim() || d.title, date, remindDaysBefore: remind, goalId: goalId || undefined })
    toast('اتحفظ', { tone: 'success' })
    onClose()
  }
  return (
    <Sheet title="تعديل المعاد" onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="dl-title" className="text-[13px] font-semibold text-muted">
          المعاد إيه؟
        </label>
        <input id="dl-title" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="dl-date" className="text-[13px] font-semibold text-muted">
          إمتى؟
        </label>
        <input id="dl-date" type="date" className={inputCls} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
      </div>
      <span className="text-[13px] font-semibold text-muted">فكّرني قبلها بـ</span>
      <div className="grid grid-cols-3 gap-2">
        {REMINDS.map(([v, l]) => (
          <ChoiceChip key={v} on={remind === v} onClick={() => setRemind(v)}>
            {l}
          </ChoiceChip>
        ))}
      </div>
      {goals.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="dl-goal" className="text-[13px] font-semibold text-muted">
            مرتبط بهدف؟
          </label>
          <select id="dl-goal" className={inputCls} value={goalId} onChange={(e) => setGoalId(e.target.value)}>
            <option value="">لأ</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </div>
      )}
      <button type="button" className={primaryBtn} onClick={save}>
        احفظ
      </button>
      {!askDelete ? (
        <button type="button" onClick={() => setAskDelete(true)} className="min-h-11 text-sm font-semibold text-warn-fg">
          امسح المعاد
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-3 text-[13px] font-semibold text-warn-fg">
          متأكد إنك عايز تمسح المعاد ده؟
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`${ghostBtn} border-warn-fg text-warn-fg`}
              onClick={async () => {
                await withUndo(['deadlines', 'goals'], `اتمسح «${d.title}»`, () => deleteDeadline(d.id))
                onClose()
              }}
            >
              أيوه، امسحه
            </button>
            <button type="button" className={ghostBtn} onClick={() => setAskDelete(false)}>
              لأ
            </button>
          </div>
        </div>
      )}
    </Sheet>
  )
}
