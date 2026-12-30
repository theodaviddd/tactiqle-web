import { NavLink, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BarChart3, CalendarCheck, Library, Puzzle, Settings, Swords } from 'lucide-react'
import { api } from '@/api'
import { t } from '@/i18n'
import { AnalysisStatus } from '@/components/AnalysisStatus'
import { useSlider } from '@/components/ui/kit'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: t.nav.today, icon: CalendarCheck },
  { to: '/play', label: t.nav.play, icon: Swords },
  { to: '/puzzles', label: t.nav.puzzles, icon: Puzzle },
  { to: '/games', label: t.nav.games, icon: Library },
  { to: '/insights', label: t.nav.insights, icon: BarChart3 },
]
const current = (pathname: string) => items.slice(1).find((i) => pathname.startsWith(i.to))?.to ?? (pathname === '/' ? '/' : '')

function Links({ bottom = false }: { bottom?: boolean }) {
  const active = current(useLocation().pathname)
  const { box, at } = useSlider(active)
  return (
    <nav aria-label={t.nav.label}>
      <div ref={box} className={cn('relative', bottom ? 'flex' : 'space-y-1')}>
        {at && <span aria-hidden className="absolute rounded transition-all duration-300 ease-smooth" style={{ ...at, background: bottom ? 'transparent' : 'var(--field-soft)' }} />}
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} data-active={to === active} aria-current={to === active ? 'page' : undefined}
            style={{ color: to === active ? 'var(--field-ink)' : 'var(--field-muted)' }}
            className={cn('relative flex rounded-xl font-semibold transition-colors duration-200 hover:!text-foreground',
              bottom ? 'min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 text-xs' : 'h-11 items-center gap-3 px-3.5')}>
            <Icon className="h-5 w-5" aria-hidden />{label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function Navigation() {
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const brand = (
    <div className="flex items-center justify-between">
      <NavLink to="/" className="flex items-center gap-2.5">
        <img src={`${import.meta.env.BASE_URL}chess-knight.svg`} alt="" className="h-8 w-8 rounded-lg" />
        <span className="display text-xl font-semibold">Tactiqle</span>
      </NavLink>
      <NavLink to="/settings" aria-label={t.nav.settings} title={t.nav.settings}
        className={({ isActive }) => cn('-my-1.5 -mr-2 flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-200 hover:text-foreground', isActive ? 'text-foreground' : 'text-[color:var(--field-muted)]')}>
        <Settings className="h-5 w-5" aria-hidden />
      </NavLink>
    </div>
  )
  return (
    <>
      <aside className="field fixed border-r inset-y-0 left-0 z-30 hidden w-60 flex-col gap-8 p-4 lg:flex">
        <div className="px-2 pt-3">{brand}</div>
        <Links />
        {status && <div className="mt-auto"><AnalysisStatus status={status} /></div>}
      </aside>
      <header className="field px-4 py-3 lg:hidden">
        {brand}
        {status && <div className="empty:hidden [&>*]:mt-3"><AnalysisStatus status={status} /></div>}
      </header>
      <div className="field fixed border-t inset-x-0 bottom-0 z-30 px-2 pt-1.5 lg:hidden" style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}><Links bottom /></div>
    </>
  )
}
