import type { Focus } from '@/api'
import { decimal } from '@/lib/format'

/** L'axe de travail en cours : où tu en étais, où tu en es, où tu vas. */
export function FocusCard({ focus }: { focus: Focus }) {
  const top = Math.max(focus.baseline, focus.current ?? 0, 0.1) * 1.1
  const at = (v: number) => `${Math.min(100, (100 * v) / top)}%`
  const now = focus.current ?? focus.baseline
  return (
    <section className="panel flex flex-col p-5 sm:p-6">
      <p className="font-semibold text-warning">Ton axe de travail</p>
      <h2 className="mt-1 text-2xl">{focus.name}</h2>
      <p className="mt-2 max-w-prose">{focus.advice}</p>
      <div className="mt-auto pt-7">
        <div className="relative h-3 rounded-full bg-secondary" role="img"
          aria-label={`${decimal(now)} erreurs pour 100 coups, objectif ${decimal(focus.target)}, départ ${decimal(focus.baseline)}`}>
          <span className="grow-x absolute inset-y-0 left-0 rounded-full bg-mandarin transition-[width] duration-700 ease-smooth" style={{ width: at(now) }} />
          <span className="absolute -inset-y-1.5 w-[3px] -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card" style={{ left: at(focus.target) }} />
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2">
          {([['Au départ', focus.baseline], ['Depuis', focus.current], ['Objectif', focus.target]] as const).map(([name, value]) => (
            <div key={name}><dt className="text-sm text-muted-foreground">{name}</dt><dd className="display text-xl font-semibold tabular-nums">{value === null ? '–' : decimal(value)}</dd></div>
          ))}
        </dl>
        <p className="mt-3 text-sm text-muted-foreground">
          Erreurs de ce type pour 100 coups. {focus.games_done === 0 ? `Bilan dans ${focus.games_needed} parties.` : `Bilan après ${focus.games_needed} parties, ${focus.games_done} ${focus.games_done > 1 ? 'jouées' : 'jouée'}.`}
        </p>
      </div>
    </section>
  )
}
