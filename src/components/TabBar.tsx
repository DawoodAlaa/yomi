import { NavLink } from 'react-router-dom'
import { Bell, CalendarDays, Clock3, Target, type LucideIcon } from 'lucide-react'

// الترتيب من اليمين: النهارده · الخطة · مواعيد · أهدافي
const TABS: { to: string; label: string; Icon: LucideIcon }[] = [
  { to: '/', label: 'النهارده', Icon: Clock3 },
  { to: '/plan', label: 'الخطة', Icon: CalendarDays },
  { to: '/dates', label: 'مواعيد', Icon: Bell },
  { to: '/goals', label: 'أهدافي', Icon: Target },
]

export function TabBar() {
  return (
    <nav
      aria-label="التنقل"
      className="shrink-0 border-t border-line bg-nav"
      style={{ paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex h-[70px] max-w-[560px] items-stretch">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center justify-center gap-1 text-xs ${
                isActive ? 'font-bold text-nav-active' : 'font-medium text-muted'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-all duration-300 ${
                    isActive ? 'scale-100 bg-[var(--cat-study-bg)]' : 'scale-90 bg-transparent'
                  }`}
                >
                  <Icon size={22} strokeWidth={isActive ? 2.3 : 2} aria-hidden />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
