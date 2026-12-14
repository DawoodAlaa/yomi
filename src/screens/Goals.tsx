import { useState } from 'react'
import { toast } from '../lib/toast'
import { withUndo } from '../db/undo'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Bell, ChevronDown, Clock3, Pencil, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { Sheet } from '../components/Sheet'
import { Confetti } from '../components/Confetti'
import { SortableList } from '../components/SortableList'
import { haptic } from '../lib/haptics'
import { PageTitle, TabScreen } from '../components/Layout'
import { Bar, ChoiceChip, Ring, inputCls, primaryBtn, ghostBtn } from '../components/ui'
import { db, newId } from '../db/db'
import { useSettings } from '../db/settings'
import {
  KINDS,
  addGoal,
  addGoalItem,
  avgPct,
  deleteGoal,
  deleteGoalItem,
  kindOf,
  renameGoalItem,
  reorderGoalItems,
  toggleGoalItem,
  updateGoal,
  useGoals,
  type GoalView,
} from '../db/goals'
import type { GoalKind } from '../db/types'
import { LOCALE, fmtMins, toDateStr } from '../lib/dates'
import { dayUnit, logicalDay, studyPlan } from '../lib/calc'
import { useIsDark } from '../lib/theme'

export default function Goals() {
  const settings = useSettings()
  const goals = useGoals()
  const [openId, setOpenId] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState('')
  const [newKind, setNewKind] = useState<GoalKind>('subject')
  const [fire, setFire] = useState(0)
  const dark = useIsDark()
  const avg = avgPct(goals ?? [])

  const add = async () => {
    const t = newTitle.trim()
    if (!t) return
    const id = await addGoal(t, newKind)
    setNewTitle('')
    setOpenId(id)
  }

  return (
    <TabScreen>
      <PageTitle title="أهدافي وتقدّمي" sub="قسّم أي مادة أو كورس لمهام، والنسبة بتتحسب لوحدها" />

      <section className="flex items-center gap-4 rounded-[22px] bg-hero p-4 text-white">
        <Ring size={84} stroke={10} frac={avg / 100} color="#6B8DFF" track="rgba(255,255,255,0.14)">
          <span className="text-lg font-bold">{avg}%</span>
        </Ring>
        <div className="flex flex-1 flex-col gap-1">
          <span className="text-xs text-[#C7D0E4]">ليه بعمل كل ده؟</span>
          <p className="m-0 text-[15px] leading-relaxed font-semibold">{settings.why}</p>
        </div>
      </section>

      {goals?.length === 0 && (
        <p className="m-0 rounded-2xl bg-card p-4 text-sm leading-relaxed text-muted">
          لسه مفيش أهداف. ضيف مادة أو كورس أو مشروع تحت، وقسّمه لأجزاء صغيرة — والنسبة هتتحسب لوحدها كل ما تخلّص جزء.
        </p>
      )}

      {goals?.map((g) => (
        <GoalCard
          key={g.id}
          g={g}
          open={openId === g.id}
          dark={dark}
          onToggle={() => setOpenId(openId === g.id ? null : g.id)}
          onCelebrate={() => setFire((f) => f + 1)}
        />
      ))}

      <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
        <h2 className="m-0 text-base font-bold">هدف أو مادة جديدة</h2>
        <label htmlFor="goal-title" className="text-[13px] font-semibold text-muted">
          الاسم
        </label>
        <input
          id="goal-title"
          className={inputCls}
          value={newTitle}
          placeholder="مثلاً: كورس Python"
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <div className="grid grid-cols-4 gap-1.5">
          {KINDS.map((k) => (
            <ChoiceChip
              key={k.id}
              on={newKind === k.id}
              onClick={() => setNewKind(k.id)}
              color={{ bg: dark ? k.darkSoft : k.soft, fg: dark ? k.darkText : k.text }}
            >
              {k.label}
            </ChoiceChip>
          ))}
        </div>
        <button type="button" className={primaryBtn} onClick={add} disabled={!newTitle.trim()}>
          ضيف وابدأ قسّمه لمهام
        </button>
      </section>
      <Confetti fire={fire} />
    </TabScreen>
  )
}

function GoalCard({
  g,
  open,
  dark,
  onToggle,
  onCelebrate,
}: {
  g: GoalView
  open: boolean
  dark: boolean
  onToggle: () => void
  onCelebrate: () => void
}) {
  const k = kindOf(g.kind)
  const soft = dark ? k.darkSoft : k.soft
  const text = dark ? k.darkText : k.text
  const [draft, setDraft] = useState('')
  const [planOpen, setPlanOpen] = useState(false)
  const [editing, setEditing] = useState(false)

  const addItem = async () => {
    const t = draft.trim()
    if (!t) return
    await addGoalItem(g.id, t)
    setDraft('')
  }

  const countLabel = g.total
    ? g.pct === 100
      ? 'خلصتها كلها — عاش!'
      : `${g.done} من ${g.total} خلصوا`
    : 'لسه مفيش مهام — قسّمه'

  const dl = g.deadline
  const remaining = g.items.filter((i) => !i.done)
  const canPlan = !!dl && dl.days > 3 && remaining.length > 0

  return (
    <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5">
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex items-center gap-3 text-start">
        <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
          <span className="rounded-full px-2 py-px text-xs font-semibold" style={{ background: soft, color: text }}>
            {k.label}
          </span>
          <span className="text-base font-bold">{g.title}</span>
        </div>
        <span className="text-2xl font-bold" style={{ color: text }}>
          {g.pct}%
        </span>
        <ChevronDown size={20} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      <Bar pct={g.pct} color={k.color} height={8} />
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
        <span>{countLabel}</span>
        {dl && (
          <Link
            to="/dates"
            className={`flex items-center gap-1 font-semibold ${dl.days >= 0 && dl.days <= 7 ? 'text-warn-fg' : ''}`}
          >
            <Bell size={13} aria-hidden />
            {dl.days < 0 ? `${dl.title} عدّى` : `فاضل ${dl.days} ${dayUnit(dl.days)} على ${dl.title}`}
          </Link>
        )}
      </div>
      <span className="flex items-center gap-1 text-xs text-muted">
        <Clock3 size={12} aria-hidden />
        {g.focusMins ? `وقت تركيز عليه: ${fmtMins(g.focusMins)}` : 'لسه مفيش وقت تركيز — ابدأ من «النهارده»'}
      </span>

      {open && (
        <div className="anim-drop flex flex-col gap-1 border-t border-line pt-2">
          <SortableList
            items={g.items}
            onReorder={reorderGoalItems}
            render={(it, handle) => (
              <div className="flex items-center gap-0.5">
                {handle}
                <button
                  type="button"
                  aria-pressed={it.done}
                  onClick={() => {
                    if (!it.done) {
                      haptic()
                      if (g.done + 1 === g.total) {
                        onCelebrate()
                        toast(`خلصت «${g.title}» كلها — عاش!`, { tone: 'success' })
                      }
                    }
                    toggleGoalItem(it)
                  }}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-start"
                >
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2"
                    style={{ borderColor: it.done ? k.color : 'var(--ring-off)', background: it.done ? k.color : 'transparent' }}
                  >
                    {it.done && (
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" aria-hidden>
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    )}
                  </span>
                  <span className={`text-sm ${it.done ? 'text-done-ink line-through' : ''}`}>{it.title}</span>
                </button>
                <button
                  type="button"
                  aria-label={`امسح: ${it.title}`}
                  onClick={() => withUndo(['goalItems', 'tasks'], `اتمسح «${it.title}»`, () => deleteGoalItem(it.id))}
                  className="flex h-11 w-11 shrink-0 items-center justify-center text-muted"
                >
                  <X size={16} aria-hidden />
                </button>
              </div>
            )}
          />
          <div className="flex gap-2 pt-1">
            <label htmlFor={`item-${g.id}`} className="sr-only">
              مهمة جديدة
            </label>
            <input
              id={`item-${g.id}`}
              className={inputCls}
              value={draft}
              placeholder="ضيف وحدة أو مهمة…"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addItem()}
            />
            <button
              type="button"
              onClick={addItem}
              className="min-h-12 shrink-0 rounded-xl px-4 text-sm font-bold"
              style={{ background: soft, color: text }}
            >
              ضيف
            </button>
          </div>

          {canPlan && (
            <>
              <button
                type="button"
                aria-expanded={planOpen}
                onClick={() => setPlanOpen(!planOpen)}
                className="mt-1.5 flex min-h-11 items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed text-sm font-bold"
                style={{ borderColor: k.color, color: text }}
              >
                <Sparkles size={16} aria-hidden />
                {planOpen ? 'اخفي خطة المذاكرة' : `اعمل خطة لحد ${dl.title}`}
              </button>
              {planOpen && <StudyPlan g={g} soft={soft} text={text} />}
            </>
          )}

          <div className="mt-2 flex justify-end">
            <button type="button" onClick={() => setEditing(true)} className="flex min-h-11 items-center gap-1 px-2 text-[13px] font-semibold text-muted">
              <Pencil size={14} aria-hidden />
              تعديل الهدف
            </button>
          </div>
          {editing && <GoalSheet g={g} onClose={() => setEditing(false)} />}
        </div>
      )}
    </section>
  )
}

/** §5.6 — خطة المذاكرة لحد المعاد */
function StudyPlan({ g, soft, text }: { g: GoalView; soft: string; text: string }) {
  const dl = g.deadline!
  const today = logicalDay(new Date())
  const remaining = g.items.filter((i) => !i.done)
  const plan = studyPlan(remaining, dl.days, today)
  const lab = (d: Date) => d.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' })
  const ids = remaining.map((i) => i.id)
  const linked = useLiveQuery(
    async () => new Set((await db.tasks.where('goalItemId').anyOf(ids).toArray()).filter((t) => !t.done).map((t) => t.goalItemId)),
    [ids.join(',')],
  )
  const added = !!linked && remaining.every((i) => linked.has(i.id))

  const addAll = async () => {
    await db.tasks.bulkAdd(
      plan.rows.map((r) => ({
        id: newId(),
        title: r.item.title,
        date: toDateStr(r.date),
        durationMins: 90,
        category: 'study' as const,
        done: false,
        goalId: g.id,
        goalItemId: r.item.id,
      })),
    )
    toast(`اتضافت ${plan.rows.length} مهام مذاكرة للخطة`, { tone: 'success' })
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-xl p-3" style={{ background: soft }}>
      <span className="text-[13px] leading-relaxed font-bold" style={{ color: text }}>
        {plan.N} حاجات في {plan.A} يوم ← {plan.every}، ويومين مراجعة قبل {dl.title}
      </span>
      {plan.rows.map((r) => (
        <div key={r.item.id} className="flex justify-between gap-2 text-[13px]">
          <span className="font-semibold">{r.item.title}</span>
          <span className="text-muted">{lab(r.date)}</span>
        </div>
      ))}
      <div className="flex justify-between gap-2 text-[13px]">
        <span className="font-semibold">مراجعة عامة</span>
        <span className="text-muted">
          {lab(plan.review[0])} و {lab(plan.review[1])}
        </span>
      </div>
      {added ? (
        <Link to="/plan?view=week" className="mt-1 flex min-h-11 items-center justify-center rounded-xl bg-card text-sm font-bold" style={{ color: text }}>
          اتضافوا للخطة — افتح «الخطة»
        </Link>
      ) : (
        <button type="button" onClick={addAll} className={`${primaryBtn} mt-1 min-h-11 text-sm`}>
          <Plus size={16} aria-hidden />
          ضيفهم لـ «الخطة»
        </button>
      )}
    </div>
  )
}

/** تعديل هدف: الاسم، النوع، أسماء الأجزاء، أو مسحه */
function GoalSheet({ g, onClose }: { g: GoalView; onClose: () => void }) {
  const dark = useIsDark()
  const [title, setTitle] = useState(g.title)
  const [kind, setKind] = useState<GoalKind>(g.kind)
  const [names, setNames] = useState<Record<string, string>>(() => Object.fromEntries(g.items.map((i) => [i.id, i.title])))
  const [askDelete, setAskDelete] = useState(false)

  const save = async () => {
    await updateGoal(g.id, { title: title.trim() || g.title, kind })
    for (const it of g.items) {
      const n = (names[it.id] ?? '').trim()
      if (n && n !== it.title) await renameGoalItem(it.id, n)
    }
    toast('اتحفظ', { tone: 'success' })
    onClose()
  }

  return (
    <Sheet title="تعديل الهدف" onClose={onClose}>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="goal-edit-title" className="text-[13px] font-semibold text-muted">
          الاسم
        </label>
        <input id="goal-edit-title" className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {KINDS.map((k) => (
          <ChoiceChip
            key={k.id}
            on={kind === k.id}
            onClick={() => setKind(k.id)}
            color={{ bg: dark ? k.darkSoft : k.soft, fg: dark ? k.darkText : k.text }}
          >
            {k.label}
          </ChoiceChip>
        ))}
      </div>
      {g.items.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-muted">أسماء الأجزاء</span>
          {g.items.map((it, i) => (
            <input
              key={it.id}
              aria-label={`اسم الجزء ${i + 1}`}
              className={inputCls}
              value={names[it.id] ?? ''}
              onChange={(e) => setNames({ ...names, [it.id]: e.target.value })}
            />
          ))}
        </div>
      )}
      <button type="button" className={primaryBtn} onClick={save}>
        احفظ
      </button>
      {!askDelete ? (
        <button type="button" onClick={() => setAskDelete(true)} className="flex min-h-11 items-center justify-center gap-1.5 text-sm font-semibold text-warn-fg">
          <Trash2 size={16} aria-hidden />
          امسح الهدف
        </button>
      ) : (
        <div className="flex flex-col gap-2 rounded-xl bg-warn-bg p-3 text-[13px] font-semibold text-warn-fg">
          متأكد؟ الهدف وأجزاؤه هيتمسحوا (المهام اللي في «الخطة» هتفضل).
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`${ghostBtn} border-warn-fg text-warn-fg`}
              onClick={async () => {
                await withUndo(['goals', 'goalItems', 'tasks', 'deadlines', 'recurrences'], `اتمسح «${g.title}»`, () => deleteGoal(g.id))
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
