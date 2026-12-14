import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Moon } from 'lucide-react'
import { PageTitle, SubScreen } from '../components/Layout'
import { Segmented, Switch, inputCls, primaryBtn } from '../components/ui'
import { updateSettings, useSettings } from '../db/settings'
import type { Settings, SleepTimes } from '../db/types'
import { WEEKDAY_NAMES, fmtMins, fmtTime, weekdayIndex } from '../lib/dates'
import { sleepLength, spanMins } from '../lib/calc'

type Sleep = Settings['sleep']

export default function SleepScreen() {
  const settings = useSettings()
  const [draft, setDraft] = useState<Sleep>(settings.sleep)
  const [saved, setSaved] = useState(false)
  const [touched, setTouched] = useState(false)

  // أول ما الإعدادات تتحمّل من الجهاز، حطها في الفورم
  useEffect(() => {
    if (!touched) setDraft(settings.sleep)
  }, [settings.sleep, touched])

  const edit = (next: Sleep) => {
    setDraft(next)
    setTouched(true)
    setSaved(false)
  }
  const todayIdx = weekdayIndex(new Date())

  let sleep: number
  let sumTitle: string
  let rangeTitle: string
  let range: SleepTimes
  if (draft.mode === 'same') {
    sleep = sleepLength(draft.same)
    sumTitle = 'هتنام كل يوم'
    rangeTitle = 'يومك'
    range = draft.same
  } else {
    sleep = Math.round(draft.days.reduce((a, d) => a + sleepLength(d), 0) / 7)
    sumTitle = 'متوسط نومك في الأسبوع'
    rangeTitle = 'النهارده'
    range = draft.days[todayIdx]
  }
  const napMins = draft.split.on ? spanMins(draft.split.from, draft.split.to) : 0
  sleep += napMins

  let tip = 'نوم كويس — كده هتذاكر وتشتغل بتركيز.'
  let tipCls = 'bg-[rgba(60,203,154,0.16)] text-[#9FF0D0]'
  if (sleep < 420) {
    tip = 'أقل من 7 ساعات — حاول تنام بدري شوية.'
    tipCls = 'bg-[rgba(247,162,59,0.16)] text-[#FFD29A]'
  }
  if (sleep > 600) {
    tip = 'أكتر من 10 ساعات — ممكن تكسب وقت لو صحيت بدري.'
    tipCls = 'bg-[rgba(107,141,255,0.18)] text-[#C9D6FF]'
  }

  const setDay = (i: number, key: keyof SleepTimes, v: string) =>
    edit({ ...draft, days: draft.days.map((d, j) => (j === i ? { ...d, [key]: v } : d)) })

  const save = async () => {
    await updateSettings({ sleep: draft })
    setTouched(false)
    setSaved(true)
  }

  return (
    <SubScreen back="/settings">
      <PageTitle title="مواعيد النوم" sub="التطبيق بيشيل وقت النوم ده من يومك، وبيحسب الوقت الحر من اللي فاضل" />

      <section aria-label="ملخص النوم" className="flex flex-col gap-3 rounded-[22px] bg-hero p-4 text-white">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-white/10" aria-hidden>
            <Moon size={24} color="#B9C8FF" />
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-[#C7D0E4]">{sumTitle}</span>
            <span className="text-[22px] font-bold">{fmtMins(sleep)}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col rounded-xl bg-white/[0.08] p-2.5">
            <span className="text-xs text-[#C7D0E4]">صاحي</span>
            <span className="text-base font-semibold">{fmtMins(Math.max(0, 1440 - sleep))}</span>
          </div>
          <div className="flex flex-col rounded-xl bg-white/[0.08] p-2.5">
            <span className="text-xs text-[#C7D0E4]">{rangeTitle}</span>
            <span className="text-base font-semibold">
              {fmtTime(range.wake)} ← {fmtTime(range.sleep)}
            </span>
          </div>
        </div>
        <p className={`m-0 rounded-xl px-3 py-2.5 text-[13px] font-medium ${tipCls}`}>{tip}</p>
      </section>

      <Segmented
        label="طريقة المواعيد"
        value={draft.mode}
        options={[
          ['same', 'نفس المعاد كل يوم'],
          ['perDay', 'معاد لكل يوم'],
        ]}
        onChange={(mode) => edit({ ...draft, mode })}
      />

      {draft.mode === 'same' ? (
        <section className="grid grid-cols-2 gap-3 rounded-[18px] bg-card p-3.5 [&>div]:min-w-0">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="wake-same" className="text-[13px] font-semibold">
              بصحى الساعة
            </label>
            <input
              id="wake-same"
              type="time"
              className={inputCls}
              value={draft.same.wake}
              onChange={(e) => e.target.value && edit({ ...draft, same: { ...draft.same, wake: e.target.value } })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sleep-same" className="text-[13px] font-semibold">
              بنام الساعة
            </label>
            <input
              id="sleep-same"
              type="time"
              className={inputCls}
              value={draft.same.sleep}
              onChange={(e) => e.target.value && edit({ ...draft, same: { ...draft.same, sleep: e.target.value } })}
            />
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-1 rounded-[18px] bg-card p-3">
          <div className="grid grid-cols-[62px_minmax(0,1fr)_minmax(0,1fr)] gap-2 px-1 text-xs font-semibold text-muted">
            <span>اليوم</span>
            <span>صحيان</span>
            <span>نوم</span>
          </div>
          {draft.days.map((d, i) => {
            const sm = sleepLength(d)
            return (
              <div key={i} className="grid grid-cols-[62px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-2 px-1">
                <span className="flex flex-col leading-tight">
                  <span className={`text-sm ${i === todayIdx ? 'font-bold text-accent-text' : 'font-medium'}`}>
                    {WEEKDAY_NAMES[i]}
                  </span>
                  <span className={`text-xs font-semibold ${sm < 420 ? 'text-warn-fg' : 'text-muted'}`}>
                    نوم {Math.round((sm / 60) * 10) / 10}س
                  </span>
                </span>
                <input
                  type="time"
                  aria-label={`صحيان يوم ${WEEKDAY_NAMES[i]}`}
                  className={`${inputCls} min-h-11 px-1 text-[13px]`}
                  value={d.wake}
                  onChange={(e) => e.target.value && setDay(i, 'wake', e.target.value)}
                />
                <input
                  type="time"
                  aria-label={`نوم يوم ${WEEKDAY_NAMES[i]}`}
                  className={`${inputCls} min-h-11 px-1 text-[13px]`}
                  value={d.sleep}
                  onChange={(e) => e.target.value && setDay(i, 'sleep', e.target.value)}
                />
              </div>
            )
          })}
        </section>
      )}

      <section className="flex flex-col gap-3 rounded-[18px] bg-card p-3.5">
        <div className="flex items-center gap-3">
          <div className="flex flex-1 flex-col gap-0.5">
            <span className="text-[15px] font-bold">نومي متقسم على فترتين</span>
            <span className="text-xs leading-relaxed text-muted">
              لو بتشتغل بالليل أو بتنام قيلولة — الفترة التانية هتتشال من يومك برضه
            </span>
          </div>
          <Switch
            label="نومي متقسم على فترتين"
            on={draft.split.on}
            onChange={(on) => edit({ ...draft, split: { ...draft.split, on } })}
          />
        </div>
        {draft.split.on && (
          <>
            <div className="grid grid-cols-2 gap-3 [&>div]:min-w-0">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="nap-from" className="text-[13px] font-semibold">
                  الفترة التانية من
                </label>
                <input
                  id="nap-from"
                  type="time"
                  className={inputCls}
                  value={draft.split.from}
                  onChange={(e) => e.target.value && edit({ ...draft, split: { ...draft.split, from: e.target.value } })}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="nap-to" className="text-[13px] font-semibold">
                  لحد
                </label>
                <input
                  id="nap-to"
                  type="time"
                  className={inputCls}
                  value={draft.split.to}
                  onChange={(e) => e.target.value && edit({ ...draft, split: { ...draft.split, to: e.target.value } })}
                />
              </div>
            </div>
            <span className="text-[13px] text-muted">
              الفترة التانية: <b className="text-ink">{fmtMins(napMins)}</b>
            </span>
          </>
        )}
      </section>

      <button type="button" className={primaryBtn} onClick={save}>
        احفظ المواعيد
      </button>
      {saved && (
        <p role="status" className="anim-drop m-0 rounded-xl bg-success-bg px-3 py-2.5 text-[13px] font-semibold text-success-fg">
          اتحفظت — «النهارده» و«الخطة» هيحسبوا بيها.{' '}
          <Link to="/" className="underline">
            شوف يومك
          </Link>
        </p>
      )}
    </SubScreen>
  )
}
