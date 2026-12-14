import { useEffect, useState } from 'react'
import { useSettings } from '../db/settings'

const media = () => window.matchMedia('(prefers-color-scheme: dark)')

/** هل الوضع الغامق شغال دلوقتي؟ (حسب الإعدادات أو الموبايل) */
export function useIsDark() {
  const { theme } = useSettings()
  const [systemDark, setSystemDark] = useState(() => media().matches)
  useEffect(() => {
    const mq = media()
    const onChange = () => setSystemDark(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return theme === 'dark' || (theme === 'auto' && systemDark)
}

/** بيحط data-theme على <html> — بيتشغل مرة واحدة في App */
export function useApplyTheme() {
  const dark = useIsDark()
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0E131D' : '#172033')
  }, [dark])
  return dark
}
