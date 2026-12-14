// شاشات البداية: 3 خطوات صغيرة (مواعيد النوم ← أول هدف ← أول مهمة)
import { useState } from 'react'
import { Moon, Target, ListChecks } from 'lucide-react'
import { ChoiceChip, inputCls, primaryBtn } from '../components/ui'
import { DEFAULT_SETTINGS, updateSettings, useSettings } from '../db/settings'
import { addGoal, addGoalItem, KINDS } from '../db/goals'
import { CATEGORIES, addTask } from '../db/tasks'
import type { Category, GoalKind } from '../db/types'
import { fmtMins } from '../lib/dates'
import { awakeMins, logicalTodayStr, sleepLength } from '../lib/calc'
import { useIsDark } from '../lib/theme'

const DURS: [number, string][] = [
  [30, '30د'],
  [60, '1س'],
  [90, '1.5س'],
  [120, '2س'],
]

export default function Onboarding() {
  const settings = useSettings()
  const dark = useIsDark()
  const [step, setStep] = useState(0)
  // الخطوة 1
  const [wake, setWake] = useState(settings.sleep.same.wake)
  const [sleep, setSleep] = useState(settings.sleep.same.sleep)
  // الخطوة 2
  const [goalTitle, setGoalTitle] = useState('')
  const [kind, setKind] = useState<GoalKind>('subject')
  const [parts, setParts] = useState('')
  // الخطوة 3
  const [task, setTask] = useState('')
  const [dur, setDur] = useState(60)
  const [cat, setCat] = useState<Category>('study')

  const finish = () => updateSettings({ onboarded: true })

  const saveSleep = async () => {
    await updateSettings({ sleep: { ...settings.sleep, mode: 'same', same: { wake, sleep } } })
    setStep(1)
  }
  const saveGoal = async () => {
    const t = goalTitle.trim()
    if (t) {
      const id = await addGoal(t, kind)
      const list = parts
        .split(/\n|،|,/)
        .map((x) => x.trim())
        .filter(Boolean)
      for (const p of list) await addGoalItem(id, p)
    }
    setStep(2)
  }
  const saveTask = async () => {
    const t = task.trim()
    if (t) await addTask({ title: t, date: logicalTodayStr(), durationMins: dur, category: cat, repeat: 'once' })
    await finish()
  }

  const previewSleep = { ...DEFAULT_SETTINGS.sleep, same: { wake, sleep } }
  const icons = [Moon, Target, ListChecks]
  const Icon = icons[step]

  return (
    <div className="flex min-h-full flex-col bg-bg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div
        className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-4 p-5"
        style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
      >
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5" aria-label={`الخطوة ${step + 1} من 3`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={`h-2 rounded-full transition-all ${i === step ? 'w-6 bg-primary' : 'w-2 bg-ring-off'}`} />
            ))}
          </div>
          <button type="button" onClick={finish} className="min-h-11 px-2 text-sm font-semibold text-muted">
            تخطّي كله
          </button>
        </div>

        <div className="flex flex-col gap-3 pt-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-hero" aria-hidden>
            <Icon size={28} color="#B9C8FF" />
          </span>
          {step === 0 && (
            <>
              <h1 className="m-0 text-2xl font-bold">أهلاً يا داوود</h1>
              <p className="m-0 text-[15px] leading-relaxed text-muted">
                «يومي» بيحسبلك دايماً فاضلك قد إيه وقت حر النهارده بعد النوم والمهام. أول حاجة: بتصحى وبتنام إمتى؟
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <h1 className="m-0 text-2xl font-bold">حاجة عايز توصلها</h1>
              <p className="m-0 text-[15px] leading-relaxed text-muted">
                مادة، كورس، مشروع، أو هدف. قسّمه لأجزاء صغيرة، والنسبة هتتحسب لوحدها كل ما تخلّص جزء.
              </p>
            </>
          )}
          {step === 2 && (
            <>
              <h1 className="m-0 text-2xl font-bold">أول مهمة النهارده</h1>
              <p className="m-0 text-[15px] leading-relaxed text-muted">حاجة واحدة بس تبدأ بيها يومك.</p>
            </>
          )}
        </div>

        <section className="flex flex-col gap-3 rounded-[18px] bg-card p-4">
          {step === 0 && (
            <>
              <div className="grid grid-cols-2 gap-3 [&>div]:min-w-0">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ob-wake" className="text-[13px] font-semibold">
                    بصحى الساعة
                  </label>
                  <input id="ob-wake" type="time" className={inputCls} value={wake} onChange={(e) => e.target.value && setWake(e.target.value)} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ob-sleep" className="text-[13px] font-semibold">
                    بنام الساعة
                  </label>
                  <input id="ob-sleep" type="time" className={inputCls} value={sleep} onChange={(e) => e.target.value && setSleep(e.target.value)} />
                </div>
              </div>
              <p className="m-0 text-[13px] text-muted">
                كده هتنام {fmtMins(sleepLength({ wake, sleep }))}، وصاحي {fmtMins(awakeMins(previewSleep, new Date()))} في اليوم. تقدر
                تغيّرها بعدين، وتحط معاد مختلف لكل يوم أو قيلولة.
              </p>
            </>
          )}
          {step === 1 && (
            <>
              <label htmlFor="ob-goal" className="text-[13px] font-semibold">
                الاسم
              </label>
              <input id="ob-goal" className={inputCls} value={goalTitle} placeholder="مثلاً: مادة البرمجة" onChange={(e) => setGoalTitle(e.target.value)} />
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
              <label htmlFor="ob-parts" className="text-[13px] font-semibold">
                الأجزاء (كل جزء في سطر)
              </label>
              <textarea
                id="ob-parts"
                rows={4}
                className={`${inputCls} py-2.5 leading-relaxed`}
                value={parts}
                placeholder={'الوحدة 1\nالوحدة 2\nحل الـ TMA'}
                onChange={(e) => setParts(e.target.value)}
              />
            </>
          )}
          {step === 2 && (
            <>
              <label htmlFor="ob-task" className="text-[13px] font-semibold">
                عايز تعمل إيه؟
              </label>
              <input id="ob-task" className={inputCls} value={task} placeholder="مثلاً: مذاكرة الوحدة 1" onChange={(e) => setTask(e.target.value)} />
              <div className="grid grid-cols-4 gap-1.5">
                {DURS.map(([m, l]) => (
                  <ChoiceChip key={m} on={dur === m} onClick={() => setDur(m)}>
                    {l}
                  </ChoiceChip>
                ))}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CATEGORIES.map((c) => (
                  <ChoiceChip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)} color={{ bg: `var(--cat-${c.id}-bg)`, fg: `var(--cat-${c.id}-fg)` }}>
                    {c.label}
                  </ChoiceChip>
                ))}
              </div>
            </>
          )}
        </section>

        <div className="mt-auto flex flex-col gap-2 pt-2">
          {step === 0 && (
            <button type="button" className={primaryBtn} onClick={saveSleep}>
              التالي
            </button>
          )}
          {step === 1 && (
            <>
              <button type="button" className={primaryBtn} onClick={saveGoal} disabled={!goalTitle.trim()}>
                التالي
              </button>
              <button type="button" className="min-h-11 text-sm font-semibold text-muted" onClick={() => setStep(2)}>
                مش دلوقتي
              </button>
            </>
          )}
          {step === 2 && (
            <>
              <button type="button" className={primaryBtn} onClick={saveTask} disabled={!task.trim()}>
                يلا نبدأ
              </button>
              <button type="button" className="min-h-11 text-sm font-semibold text-muted" onClick={finish}>
                مش دلوقتي
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
