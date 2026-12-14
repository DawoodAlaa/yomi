// الإشعارات على الجهاز (من غير سيرفر — بتشتغل والتطبيق مفتوح أو لسه شغال في الخلفية)

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window

export const notifyPermission = (): NotificationPermission | 'unsupported' =>
  notifySupported() ? Notification.permission : 'unsupported'

export async function askNotifyPermission() {
  if (!notifySupported()) return 'unsupported' as const
  return Notification.requestPermission()
}

export async function showNotification(title: string, body: string) {
  if (!notifySupported() || Notification.permission !== 'granted') return
  const opts: NotificationOptions = { body, icon: `${import.meta.env.BASE_URL}pwa-192.png`, lang: 'ar', dir: 'rtl' }
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) return await reg.showNotification(title, opts)
  } catch {
    /* هنجرب الطريقة التانية */
  }
  try {
    new Notification(title, opts)
  } catch {
    /* مش مدعوم */
  }
}

/** صوت خفيف لما الجلسة تخلص */
export function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const play = (freq: number, start: number) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      o.frequency.value = freq
      g.gain.setValueAtTime(0.0001, ctx.currentTime + start)
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + start + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + 0.4)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + start)
      o.stop(ctx.currentTime + start + 0.45)
    }
    play(880, 0)
    play(1175, 0.25)
    setTimeout(() => ctx.close(), 1200)
  } catch {
    /* مفيش صوت — مش مشكلة */
  }
}

/** هل التطبيق متضاف للشاشة الرئيسية؟ */
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true

export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
