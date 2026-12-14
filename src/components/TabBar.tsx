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
      <div className="mx-auto flex h-[68px] max-w-[560px] items-stretch">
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
            <Icon size={22} strokeWidth={2} aria-hidden />
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
