/** Petites briques communes à tous les écrans. */
import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Ring } from '@/components/pencil'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Position du bouton actif, pour y faire glisser un repère. */
export function useSlider(active: string) {
  const box = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const measure = () => {
      const el = box.current?.querySelector<HTMLElement>('[data-active="true"]')
      setAt(el ? { left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight } : null)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box.current!)
    // Les mots changent de largeur quand la police arrive.
    for (const el of box.current!.querySelectorAll('[data-active]')) observer.observe(el)
    return () => observer.disconnect()
  }, [active])
  return { box, at }
}

export function Segmented<T extends string>({ label, value, options, onChange, className }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; className?: string
}) {
  const { box, at } = useSlider(value + options.length)
  return (
    <div ref={box} role="group" aria-label={label} className={cn('relative -ml-3 flex flex-wrap gap-x-1 gap-y-1', className)}>
      {at && <Ring className="transition-all duration-300 ease-smooth" style={{ left: at.left + 2, top: at.top + 4, width: at.width - 4, height: at.height - 8 }} />}
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} data-active={v === value} onClick={() => onChange(v)}
          className={cn('relative min-h-[2.75rem] whitespace-nowrap px-4 text-[1.0625rem] transition-colors duration-200',
            v === value ? 'font-bold text-foreground' : 'text-muted-foreground hover:text-foreground')}>{text}</button>
      ))}
    </div>
  )
}

export function Panel({ title, note, action, children, className }: {
  title?: string; note?: React.ReactNode; action?: React.ReactNode; children?: React.ReactNode; className?: string
}) {
  return (
    <section className={cn('panel min-w-0', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {note && <p className="mt-1 max-w-prose text-base text-muted-foreground">{note}</p>}
      {children && <div className={title || note ? 'mt-5' : undefined}>{children}</div>}
    </section>
  )
}

/** Contenu qui se déplie en douceur. */
export function Collapse({ summary, children, open: initial = false }: { summary: React.ReactNode; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(initial)
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="group flex w-full items-center gap-3 text-left">
        <span className="min-w-0 flex-1">{summary}</span>
        <ChevronDown aria-hidden className={cn('h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-smooth group-hover:text-foreground', open && 'rotate-180')} />
      </button>
      <div className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-smooth', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')}>
        <div className={cn('min-h-0 overflow-hidden', !open && 'invisible')}>{children}</div>
      </div>
    </div>
  )
}

export function Stat({ label, value, note, tone }: { label: string; value: React.ReactNode; note?: React.ReactNode; tone?: 'good' | 'bad' }) {
  return (
    <div className="min-w-0">
      <p className="text-base text-muted-foreground">{label}</p>
      <p className="display mt-0.5 text-4xl font-bold tabular-nums">{value}</p>
      {note && <p className={cn('mt-0.5 text-sm', tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-destructive' : 'text-muted-foreground')}>{note}</p>}
    </div>
  )
}

/** Forme de la page à venir, pour ne jamais montrer d'écran vide. */
export function PageSkeleton({ board = false }: { board?: boolean }) {
  return (
    <div role="status" aria-label={t.loading} className="appear space-y-6" style={{ animationDelay: '120ms' }}>
      <div className="skeleton h-10 w-64" />
      {board ? (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,36rem)_1fr]"><div className="skeleton aspect-square" /><div className="skeleton h-64" /></div>
      ) : (
        <><div className="skeleton h-56" /><div className="grid gap-6 md:grid-cols-2"><div className="skeleton h-48" /><div className="skeleton h-48" /></div></>
      )}
    </div>
  )
}
