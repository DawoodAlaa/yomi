import { useEffect, useState } from 'react'

/** الوقت دلوقتي، وبيتحدث كل كام ثانية (وكمان أول ما ترجع للتطبيق) */
export function useNow(everyMs = 30000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const tick = () => setNow(new Date())
    const id = setInterval(tick, everyMs)
    const onVis = () => document.visibilityState === 'visible' && tick()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [everyMs])
  return now
}

/** قيمة محفوظة في localStorage (للحاجات الصغيرة زي «قفلت الكارت ده النهارده») */
export function useLocalFlag(key: string) {
  const [v, setV] = useState(() => localStorage.getItem(key) === '1')
  useEffect(() => setV(localStorage.getItem(key) === '1'), [key])
  const set = () => {
    localStorage.setItem(key, '1')
    setV(true)
  }
  return [v, set] as const
}
