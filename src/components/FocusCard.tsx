import type { Focus } from '@/api'
import { t } from '@/i18n'
import { decimal } from '@/lib/format'

/** L'axe de travail en cours : où tu en étais, où tu en es, où tu vas. */
export function FocusCard({ focus }: { focus: Focus }) {
  const top = Math.max(focus.baseline, focus.current ?? 0, 0.1) * 1.1
  const at = (v: number) => `${Math.min(100, (100 * v) / top)}%`
  const now = focus.current ?? focus.baseline
  return (
    <section className="panel flex flex-col p-5 sm:p-6">
      <p className="font-semibold text-warning">{t.focus.title}</p>
      <h2 className="mt-1 text-2xl">{focus.name}</h2>
      <p className="mt-2 max-w-prose">{focus.advice}</p>
      <div className="mt-auto pt-7">
        <div className="relative h-3 rounded-full bg-secondary" role="img"
          aria-label={t.focus.chart(decimal(now), decimal(focus.target), decimal(focus.baseline))}>
          <span className="grow-x absolute inset-y-0 left-0 rounded-full bg-mandarin transition-[width] duration-700 ease-smooth" style={{ width: at(now) }} />
          <span className="absolute -inset-y-1.5 w-[3px] -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card" style={{ left: at(focus.target) }} />
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          {([[t.focus.start, focus.baseline], [t.focus.since, focus.current], [t.focus.target, focus.target]] as const).map(([name, value]) => (
            <div key={name}><dt className="text-sm text-muted-foreground">{name}</dt><dd className="display text-xl font-semibold tabular-nums">{value === null ? '–' : decimal(value)}</dd></div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          {t.focus.unit} {focus.games_done === 0 ? t.focus.reviewIn(focus.games_needed) : t.focus.reviewAfter(focus.games_needed, focus.games_done)}
        </p>
      </div>
    </section>
  )
}
