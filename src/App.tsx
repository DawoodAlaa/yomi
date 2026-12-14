import { useEffect } from 'react'
import { HashRouter, Route, Routes } from 'react-router-dom'
import { useApplyTheme } from './lib/theme'
import { useFocusEngine } from './lib/focus'
import { autoSnapshotIfDue } from './db/backup'
import { afterDays, useDeadlines } from './db/deadlines'
import { useSettings, useStoredSettings } from './db/settings'
import Onboarding from './screens/Onboarding'
import { Toaster } from './components/Toaster'
import { reminderActive } from './lib/calc'
import { showNotification } from './lib/notify'
import { toDateStr } from './lib/dates'
import Today from './screens/Today'
import Plan from './screens/Plan'
import Dates from './screens/Dates'
import Goals from './screens/Goals'
import Sleep from './screens/Sleep'
import Focus from './screens/Focus'
import Review from './screens/Review'
import Settings from './screens/Settings'
import Fixed from './screens/Fixed'

/** حاجات بتشتغل في الخلفية طول ما التطبيق مفتوح */
function Background() {
  useApplyTheme()
  useFocusEngine()
  const settings = useSettings()
  const deadlines = useDeadlines()

  // نسخة احتياطية تلقائية مرة في اليوم
  useEffect(() => {
    autoSnapshotIfDue()
  }, [settings.backup.auto])

  // إشعار بالتذكيرات الشغالة — مرة واحدة في اليوم لكل معاد
  useEffect(() => {
    if (!settings.notifications.deadlines || !deadlines) return
    const today = toDateStr(new Date())
    for (const d of deadlines) {
      if (!reminderActive(d.days, d.remindDaysBefore)) continue
      const key = `yomi.reminded.${d.id}.${today}`
      if (localStorage.getItem(key)) continue
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        localStorage.setItem(key, '1')
        showNotification(`يومي · ${d.title}`, `${d.title} ${afterDays(d.days)} — قرّب!`)
      }
    }
  }, [deadlines, settings.notifications.deadlines])

  return null
}

// HashRouter عشان GitHub Pages يفتح أي صفحة من غير مشاكل
export default function App() {
  const stored = useStoredSettings()
  if (stored === undefined) return null // لسه بيتحمّل
  if (stored.onboarded === false)
    return (
      <HashRouter>
        <Background />
        <Onboarding />
      </HashRouter>
    )
  return (
    <HashRouter>
      <Background />
      <Toaster />
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/plan" element={<Plan />} />
        <Route path="/dates" element={<Dates />} />
        <Route path="/goals" element={<Goals />} />
        <Route path="/sleep" element={<Sleep />} />
        <Route path="/focus" element={<Focus />} />
        <Route path="/review" element={<Review />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/fixed" element={<Fixed />} />
        <Route path="*" element={<Today />} />
      </Routes>
    </HashRouter>
  )
}
