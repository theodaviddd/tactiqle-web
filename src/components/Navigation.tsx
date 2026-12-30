import { NavLink, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Settings } from 'lucide-react'
import { api } from '@/api'
import { locale, t } from '@/i18n'
import { AnalysisStatus } from '@/components/AnalysisStatus'
import { Ring } from '@/components/pencil'
import { useSlider } from '@/components/ui/kit'
import { cn } from '@/lib/utils'

const items = [
  { to: '/', label: t.nav.today },
  { to: '/play', label: t.nav.play },
  { to: '/puzzles', label: t.nav.puzzles },
  { to: '/games', label: t.nav.games },
  { to: '/insights', label: t.nav.insights },
]
const current = (pathname: string) => items.slice(1).find((i) => pathname.startsWith(i.to))?.to ?? (pathname === '/' ? '/' : '')

/** Le sommaire du livre. Le coach entoure la page ouverte. */
function Links({ bottom = false }: { bottom?: boolean }) {
  const active = current(useLocation().pathname)
  const { box, at } = useSlider(active)
  return (
    <nav aria-label={t.nav.label}>
      <div ref={box} className={cn('relative', bottom ? 'flex' : 'flex flex-col items-start gap-1')}>
        {at && <Ring className="transition-all duration-300 ease-smooth" width={bottom ? 2.6 : 3}
          style={bottom ? { left: at.left - 1, top: at.top + 9, width: at.width + 2, height: at.height - 18 } : { left: at.left, top: at.top + 3, width: at.width, height: at.height - 6 }} />}
        {items.map(({ to, label }) => (
          <NavLink key={to} to={to} data-active={to === active} aria-current={to === active ? 'page' : undefined}
            className={cn('relative flex items-center transition-colors duration-200 hover:text-foreground', to === active ? 'font-bold text-foreground' : 'text-[color:var(--field-muted)]',
              bottom ? 'min-h-[3.5rem] flex-auto justify-center whitespace-nowrap px-1.5 text-[1.0625rem]' : 'h-12 px-4 text-xl')}>
            {label}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

export function Navigation() {
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const day = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long' })
  const settings = (
    <NavLink to="/settings" aria-label={t.nav.settings} title={t.nav.settings}
      className={({ isActive }) => cn('-mr-3 flex h-11 w-11 items-center justify-center transition-colors duration-200 hover:text-foreground', isActive ? 'text-foreground' : 'text-[color:var(--field-muted)]')}>
      <Settings className="h-5 w-5" strokeWidth={1.6} aria-hidden />
    </NavLink>
  )
  const brand = <NavLink to="/" className="display flex min-h-[2.75rem] items-center text-[1.4rem] font-bold">Tactiqle</NavLink>
  return (
    <>
      <aside className="field fold fixed inset-y-0 left-0 z-10 hidden w-64 flex-col gap-7 py-9 pl-9 pr-6 lg:flex">
        <div>
          <div className="flex items-center justify-between [&>a:first-child]:text-3xl">{brand}{settings}</div>
          <p className="italic text-[color:var(--field-muted)]">{day}</p>
        </div>
        <div className="-ml-4"><Links /></div>
        {status && <div className="mt-auto"><AnalysisStatus status={status} /></div>}
      </aside>
      <header className="py-2 pl-[1.9rem] pr-4 sm:px-10 lg:hidden">
        <div className="flex items-center justify-between">{brand}
          <span className="flex items-center gap-1"><span className="text-[color:var(--field-muted)]">{day}</span>{settings}</span>
        </div>
        {status && <div className="empty:hidden [&>*]:mt-2"><AnalysisStatus status={status} /></div>}
      </header>
      <div className="field fixed inset-x-0 bottom-0 z-30 border-t px-2 lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}><Links bottom /></div>
    </>
  )
}
