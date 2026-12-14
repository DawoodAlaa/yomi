import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, ChevronLeft, CloudUpload, Moon, Share, SquarePlus } from 'lucide-react'
import { SubScreen } from '../components/Layout'
import { ChoiceChip, Switch, ghostBtn, inputCls, primaryBtn } from '../components/ui'
import { updateSettings, useSettings } from '../db/settings'
import type { Settings } from '../db/types'
import { exportFile, parseBackup, readSnapshot, restoreBackup, saveSnapshot, type BackupFile } from '../db/backup'
import { LOCALE, fmtTime, toDateStr } from '../lib/dates'
import { NIGHT_TEXT, useMorningText } from '../lib/summary'
import { askNotifyPermission, isIOS, isStandalone, notifyPermission } from '../lib/notify'

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="m-0 px-1 text-[13px] font-bold text-muted">{title}</h2>
      {children}
    </div>
  )
}

function Row({ title, sub, children, first }: { title: string; sub?: string; children?: ReactNode; first?: boolean }) {
  return (
    <div className={`flex min-h-14 items-center gap-2 py-1.5 ${first ? '' : 'border-t border-line'}`}>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[15px] font-bold">{title}</span>
        {sub && <span className="text-xs leading-relaxed text-muted">{sub}</span>}
      </span>
      {children}
    </div>
  )
}

function whenLabel(ts?: number) {
  if (!ts) return 'لسه معملتش نسخة'
  const d = new Date(ts)
  const t = d.toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' })
  return (toDateStr(d) === toDateStr(new Date()) ? 'النهارده ' : d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' }) + ' ') + t
}

export default function SettingsScreen() {
  const s = useSettings()
  const morningText = useMorningText()
  const [msg, setMsg] = useState('')
  const [pending, setPending] = useState<BackupFile | null>(null)
  const [perm, setPerm] = useState(notifyPermission())
  const fileRef = useRef<HTMLInputElement>(null)
  const n = s.notifications
  const setN = (patch: Partial<Settings['notifications']>) => updateSettings({ notifications: { ...n, ...patch } })

  let sleepSummary =
    s.sleep.mode === 'perDay' ? 'معاد مختلف لكل يوم' : `صحيان ${fmtTime(s.sleep.same.wake)} · نوم ${fmtTime(s.sleep.same.sleep)}`
  if (s.sleep.split.on) sleepSummary += ' · + فترة تانية'

  const snapshot = readSnapshot()

  const onFile = async (file?: File) => {
    if (!file) return
    try {
      setPending(parseBackup(await file.text()))
      setMsg('')
    } catch {
      setMsg('الملف ده مش نسخة من «يومي» — جرّب ملف تاني.')
    }
    if (fileRef.current) fileRef.current.value = ''
  }

  const confirmRestore = async () => {
    if (!pending) return
    await restoreBackup(pending)
    setPending(null)
    setMsg('رجّعنا كل بياناتك من النسخة.')
  }

  const enableNotifications = async () => {
    const r = await askNotifyPermission()
    setPerm(r)
  }

  return (
    <SubScreen back="/">
      <h1 className="m-0 text-[22px] font-bold">الإعدادات</h1>

      <Group title="النوم">
        <Link to="/sleep" className="flex min-h-16 items-center gap-3 rounded-[18px] bg-card p-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cat-study-bg)]" aria-hidden>
            <Moon size={22} className="text-accent-text" />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-[15px] font-bold">مواعيد النوم</span>
            <span className="text-xs text-muted">{sleepSummary}</span>
          </span>
          <ChevronLeft size={18} className="text-muted" aria-hidden />
        </Link>
      </Group>

      <Group title="حاجاتي الثابتة">
        <Link to="/fixed" className="flex min-h-16 items-center gap-3 rounded-[18px] bg-card p-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--cat-work-bg)]" aria-hidden>
            <Briefcase size={22} className="text-[var(--cat-work-fg)]" />
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-[15px] font-bold">الشغل والحاجات اللي بتتكرر</span>
            <span className="text-xs text-muted">حدد ساعاتها وأيامها، وبتتشال من وقتك الحر لوحدها</span>
          </span>
          <ChevronLeft size={18} className="text-muted" aria-hidden />
        </Link>
      </Group>

      <Group title="الإشعارات">
        <section className="rounded-[18px] bg-card px-3.5 py-1.5">
          <Row title="ملخص الصبح" sub="مهامك والوقت الحر وأقرب معاد" first>
            {n.morning.on && (
              <input
                type="time"
                aria-label="ميعاد ملخص الصبح"
                className={`${inputCls.replace('w-full ', '')} min-h-11 w-[104px] shrink-0 px-1.5 text-sm`}
                value={n.morning.time}
                onChange={(e) => e.target.value && setN({ morning: { ...n.morning, time: e.target.value } })}
              />
            )}
            <Switch label="ملخص الصبح" on={n.morning.on} onChange={(on) => setN({ morning: { ...n.morning, on } })} />
          </Row>
          <Row title="سؤال آخر اليوم" sub="خلصت إيه النهارده؟">
            {n.night.on && (
              <input
                type="time"
                aria-label="ميعاد سؤال آخر اليوم"
                className={`${inputCls.replace('w-full ', '')} min-h-11 w-[104px] shrink-0 px-1.5 text-sm`}
                value={n.night.time}
                onChange={(e) => e.target.value && setN({ night: { ...n.night, time: e.target.value } })}
              />
            )}
            <Switch label="سؤال آخر اليوم" on={n.night.on} onChange={(on) => setN({ night: { ...n.night, on } })} />
          </Row>
          <Row title="تذكيرات المواعيد" sub="على حسب اللي حطيته لكل معاد">
            <Switch label="تذكيرات المواعيد" on={n.deadlines} onChange={(deadlines) => setN({ deadlines })} />
          </Row>
          <Row title="نهاية جلسة التركيز" sub="صوت خفيف لما الوقت يخلص">
            <Switch label="نهاية جلسة التركيز" on={n.focusEnd} onChange={(focusEnd) => setN({ focusEnd })} />
          </Row>
        </section>

        <div className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5 text-[13px] leading-relaxed">
          {perm === 'granted' ? (
            <span className="font-semibold text-success-fg">الإشعارات شغالة على الجهاز ده.</span>
          ) : perm === 'denied' ? (
            <span className="text-muted">الإشعارات مقفولة للتطبيق ده — افتحها من إعدادات الموبايل.</span>
          ) : perm === 'unsupported' ? (
            <span className="text-muted">
              {isIOS() && !isStandalone()
                ? 'على الآيفون الإشعارات بتشتغل بس بعد ما تضيف «يومي» للشاشة الرئيسية (شوف الطريقة تحت).'
                : 'الجهاز ده مبيدعمش الإشعارات.'}
            </span>
          ) : (
            <button type="button" className={ghostBtn} onClick={enableNotifications}>
              فعّل الإشعارات على الجهاز ده
            </button>
          )}
          <span className="text-muted">
            دلوقتي: نهاية جلسة التركيز بتوصلك إشعار والتطبيق مفتوح، وملخص الصبح والتذكيرات بيظهروا أول ما تفتح «النهارده».
          </span>
        </div>

        <span className="px-1 text-[13px] font-bold text-muted">معاينة</span>
        <div className="flex flex-col gap-2">
          {[
            { title: 'يومي · صباح الخير', time: n.morning.time, text: morningText },
            { title: 'يومي · آخر اليوم', time: n.night.time, text: NIGHT_TEXT },
          ].map((p) => (
            <div key={p.title} className="flex gap-2.5 rounded-2xl bg-track p-3">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-hero text-sm font-bold text-white"
              >
                ي
              </span>
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="flex justify-between gap-2 text-[13px]">
                  <b>{p.title}</b>
                  <span className="text-muted">{fmtTime(p.time)}</span>
                </span>
                <span className="text-[13px] leading-relaxed">{p.text}</span>
              </span>
            </div>
          ))}
        </div>
      </Group>

      <Group title="المظهر">
        <section className="grid grid-cols-3 gap-2 rounded-[18px] bg-card p-3.5">
          {(
            [
              ['auto', 'تلقائي', 'linear-gradient(90deg, #0E131D 50%, #F4F6FA 50%)'],
              ['light', 'فاتح', '#F4F6FA'],
              ['dark', 'غامق', '#0E131D'],
            ] as const
          ).map(([id, label, swatch]) => (
            <button
              key={id}
              type="button"
              aria-pressed={s.theme === id}
              onClick={() => updateSettings({ theme: id })}
              className={`flex flex-col items-center gap-2 rounded-2xl border-2 p-2.5 text-sm font-bold ${
                s.theme === id ? 'border-primary' : 'border-line'
              }`}
            >
              <span aria-hidden className="h-8 w-full rounded-lg border border-line" style={{ background: swatch }} />
              {label}
            </button>
          ))}
        </section>
      </Group>

      <Group title="ليه بعمل كل ده؟">
        <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5">
          <label htmlFor="why" className="text-xs text-muted">
            بيظهر فوق في «أهدافي»
          </label>
          <textarea
            id="why"
            rows={3}
            className={`${inputCls} py-2.5 leading-relaxed`}
            defaultValue={s.why}
            key={s.why}
            onBlur={(e) => e.target.value.trim() && updateSettings({ why: e.target.value.trim() })}
          />
        </section>
      </Group>

      <Group title="المذاكرة والتركيز">
        <section className="flex flex-col gap-3 rounded-[18px] bg-card p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="target" className="text-[15px] font-bold">
              هدف المذاكرة في الأسبوع
            </label>
            <span className="flex items-center gap-1.5 text-sm text-muted">
              <input
                id="target"
                type="number"
                inputMode="numeric"
                min={1}
                max={80}
                className={`${inputCls} min-h-11 w-20 text-center`}
                value={Math.round(s.weeklyStudyTargetMins / 60)}
                onChange={(e) => {
                  const h = Number(e.target.value)
                  if (h > 0 && h <= 80) updateSettings({ weeklyStudyTargetMins: h * 60 })
                }}
              />
              ساعة
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[15px] font-bold">مدة جلسة التركيز</span>
            <div className="grid grid-cols-3 gap-2">
              {([25, 45, 50] as const).map((m) => (
                <ChoiceChip
                  key={m}
                  on={s.focus.focusMins === m}
                  onClick={() => updateSettings({ focus: { ...s.focus, focusMins: m } })}
                >
                  {m} دقيقة
                </ChoiceChip>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-[15px] font-bold">«الخطة» تفتح على</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['day', 'يوم'],
                  ['week', 'أسبوع'],
                  ['month', 'شهر'],
                ] as const
              ).map(([id, label]) => (
                <ChoiceChip key={id} on={s.defaultPlanView === id} onClick={() => updateSettings({ defaultPlanView: id })}>
                  {label}
                </ChoiceChip>
              ))}
            </div>
          </div>
        </section>
      </Group>

      <Group title="النسخة الاحتياطية">
        <section className="flex flex-col gap-2.5 rounded-[18px] bg-card p-3.5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-success-bg" aria-hidden>
              <CloudUpload size={22} className="text-success-fg" />
            </span>
            <span className="flex flex-1 flex-col">
              <span className="text-[15px] font-bold">آخر نسخة</span>
              <span className="text-xs text-muted">{whenLabel(s.backup.lastAt)}</span>
            </span>
            <Switch
              label="نسخة تلقائية كل يوم"
              on={s.backup.auto}
              onChange={(auto) => updateSettings({ backup: { ...s.backup, auto } })}
            />
          </div>
          <span className="text-xs text-muted">
            {s.backup.auto
              ? 'نسخة تلقائية على الجهاز كل يوم أول ما تفتح التطبيق'
              : 'النسخة التلقائية مقفولة — اعمل نسخة بإيدك'}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`${primaryBtn} min-h-11 text-sm`}
              onClick={async () => {
                await saveSnapshot()
                setMsg('اتعملت نسخة دلوقتي على الجهاز. عشان تبقى في أمان أكتر، صدّر ملف واحفظه في iCloud أو Drive.')
              }}
            >
              اعمل نسخة دلوقتي
            </button>
            <button
              type="button"
              className={ghostBtn}
              onClick={async () => {
                await exportFile()
                setMsg('اتعمل ملف النسخة — احفظه في أي مكان (Files أو iCloud أو Drive).')
              }}
            >
              صدّر ملف
            </button>
          </div>
          <button type="button" className={ghostBtn} onClick={() => fileRef.current?.click()}>
            استرجع من نسخة قديمة
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          {snapshot && !pending && (
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-accent-text underline"
              onClick={() => setPending(snapshot)}
            >
              أو رجّع آخر نسخة على الجهاز ({whenLabel(snapshot.exportedAt)})
            </button>
          )}
          {pending && (
            <div role="alertdialog" className="flex flex-col gap-2 rounded-xl bg-warn-bg p-3 text-[13px] text-warn-fg">
              <b>متأكد؟ النسخة دي ({whenLabel(pending.exportedAt)}) هتمسح كل بياناتك الحالية وتحط مكانها.</b>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className={`${primaryBtn} min-h-11 bg-warn-fg text-sm`} onClick={confirmRestore}>
                  أيوه، رجّعها
                </button>
                <button type="button" className={ghostBtn} onClick={() => setPending(null)}>
                  لأ، خلاص
                </button>
              </div>
            </div>
          )}
          {msg && (
            <p role="status" className="anim-drop m-0 rounded-xl bg-success-bg px-3 py-2.5 text-[13px] font-semibold text-success-fg">
              {msg}
            </p>
          )}
        </section>
      </Group>

      <Group title="ضيف «يومي» للشاشة الرئيسية">
        <section className="flex flex-col gap-2 rounded-[18px] bg-card p-3.5 text-[13px] leading-relaxed">
          {isStandalone() ? (
            <span className="font-semibold text-success-fg">«يومي» متضاف للشاشة الرئيسية — تمام كده.</span>
          ) : (
            <ol className="m-0 flex list-decimal flex-col gap-1.5 ps-5">
              <li>
                افتح الرابط في <b>Safari</b> على الآيفون.
              </li>
              <li className="items-center">
                دوس على زرار المشاركة <Share size={14} className="inline align-[-2px]" aria-label="مشاركة" /> تحت.
              </li>
              <li>
                اختار <b>Add to Home Screen</b> <SquarePlus size={14} className="inline align-[-2px]" aria-hidden /> (إضافة
                إلى الشاشة الرئيسية).
              </li>
              <li>
                دوس <b>Add</b> — وهتلاقي «يومي» جنب باقي التطبيقات، وبيشتغل من غير نت.
              </li>
            </ol>
          )}
        </section>
      </Group>
    </SubScreen>
  )
}
