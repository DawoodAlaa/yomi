import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { TabBar } from './TabBar'

/** شاشة رئيسية فيها شريط التنقل تحت */
export function TabScreen({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <main className="min-h-0 flex-1 overflow-y-auto" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="anim-page mx-auto flex max-w-[560px] flex-col gap-3.5 p-5 pb-8">{children}</div>
      </main>
      <TabBar />
    </div>
  )
}

/** شاشة فرعية فيها لينك «رجوع» فوق ومن غير شريط التنقل */
export function SubScreen({
  back,
  backLabel = 'رجوع',
  dark = false,
  children,
}: {
  back: string
  backLabel?: string
  dark?: boolean
  children: ReactNode
}) {
  return (
    <div className={`flex h-full flex-col ${dark ? 'bg-[#0E131D] text-[#EEF1F6]' : ''}`}>
      <main className="min-h-0 flex-1 overflow-y-auto" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div
          className="anim-page mx-auto flex max-w-[560px] flex-col gap-3.5 p-5"
          style={{ paddingBottom: 'max(20px, env(safe-area-inset-bottom))' }}
        >
          <Link
            to={back}
            className={`-ms-1 flex min-h-11 w-fit items-center gap-1 text-sm font-semibold ${
              dark ? 'text-[#AFC2FF]' : 'text-accent-text'
            }`}
          >
            <ChevronRight size={18} aria-hidden />
            {backLabel}
          </Link>
          {children}
        </div>
      </main>
    </div>
  )
}

/** عنوان الصفحة + سطر صغير تحته */
export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="flex flex-col gap-0.5">
      <h1 className="m-0 text-[22px] leading-snug font-bold">{title}</h1>
      {sub && <p className="m-0 text-[13px] text-muted">{sub}</p>}
    </header>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-[18px] bg-card p-3.5 ${className}`}>{children}</section>
}
