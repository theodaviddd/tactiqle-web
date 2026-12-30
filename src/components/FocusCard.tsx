import type { Focus } from '@/api'
import { Coach, Tally, Underline } from '@/components/pencil'
import { t } from '@/i18n'
import { decimal } from '@/lib/format'

/** Le taux est donné pour 100 coups, avec une décimale. Sur 1000 coups, il se compte en bâtons entiers. Trop haut, on revient à 100. */
const scale = (baseline: number) => (baseline <= 3 ? 1000 : 100)

/** L'axe de travail en cours : où tu en étais, où tu en es, où tu vas. */
export function FocusCard({ focus, big = false }: { focus: Focus; big?: boolean }) {
  const now = focus.current ?? focus.baseline
  const over = scale(Math.max(focus.baseline, now))
  const sticks = (v: number) => Math.min(40, Math.round((v * over) / 100))
  const Name = big ? 'h1' : 'h2'
  return (
    <section className="panel flex flex-col">
      <p className="italic text-muted-foreground">{t.focus.title}</p>
      <Name className="mt-1 !text-[2rem] !leading-[1.12] sm:!text-[2.4rem]"><Underline twice>{focus.name}</Underline></Name>
      <p className="sr-only">{t.focus.chart(decimal(now), decimal(focus.target), decimal(focus.baseline))}</p>
      <dl className="mt-9 space-y-6">
        {([[t.focus.start, focus.baseline], [t.focus.since, focus.current]] as const).map(([name, value]) => (
          <div key={name}>
            <dt className="flex items-baseline justify-between gap-4 text-muted-foreground">{name}{value !== null && <span className="coach !text-[2.4rem] !leading-[0.8]" aria-hidden>{decimal(value)}</span>}</dt>
            <dd className="mt-3">{value === null ? <span className="text-xl">–</span> : <><span className="sr-only">{decimal(value)}</span><Tally count={sticks(value)} size={sticks(value) > 20 ? 40 : 48} /></>}</dd>
          </div>
        ))}
        <div className="flex items-baseline gap-3 border-t pt-4"><dt className="text-muted-foreground">{t.focus.target}</dt><dd className="text-xl font-bold tabular-nums">{decimal(focus.target)}</dd></div>
      </dl>
      <Coach className="mt-6">{focus.advice}</Coach>
      <p className="mt-auto pt-6 text-base text-muted-foreground">
        {t.focus.unit} {t.focus.tally(over)} {focus.games_done === 0 ? t.focus.reviewIn(focus.games_needed) : t.focus.reviewAfter(focus.games_needed, focus.games_done)}
      </p>
    </section>
  )
}
