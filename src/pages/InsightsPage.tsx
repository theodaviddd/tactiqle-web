import { useEffect, useState } from 'react'
import { Link, NavLink, useParams, useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { api, type Cadence, type Period, type Report, type Topic } from '@/api'
import { Columns, Duel, ErrorBoard, Legend, LineChart, OutcomeBar, Rows, WeekGrid, type LinePoint } from '@/components/charts'
import { ErrorNote } from '@/components/Feedback'
import { FocusCard } from '@/components/FocusCard'
import { InsightCard } from '@/components/InsightCard'
import { OpeningExplorer } from '@/components/OpeningExplorer'
import { Collapse, PageSkeleton, Panel, Segmented, Stat, useSlider } from '@/components/ui/kit'
import { cadenceNames, decimal, monthName, outcomeText, phaseNames, plural, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const topics: { key: Topic; path: string; name: string }[] = [
  { key: 'overview', path: '', name: 'Bilan' },
  { key: 'errors', path: 'erreurs', name: 'Erreurs' },
  { key: 'time', path: 'temps', name: 'Temps' },
  { key: 'openings', path: 'ouvertures', name: 'Ouvertures' },
  { key: 'results', path: 'resultats', name: 'Résultats' },
]
const periods = [['recent', '200 dernières'], ['year', '12 mois'], ['all', 'Tout']] as const

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T) => allowed.find((a) => a === value) ?? fallback

export function InsightsPage() {
  const path = useParams().topic ?? ''
  const topic = topics.find((t) => t.path === path) ?? topics[0]
  const [params, setParams] = useSearchParams()
  const period = pick<Period>(params.get('periode'), ['recent', 'year', 'all'], 'recent')
  const cadence = pick<Cadence>(params.get('cadence'), ['all', 'rapid', 'blitz', 'bullet', 'daily'], 'all')
  const { data, error, isPlaceholderData } = useQuery({
    queryKey: ['insights', period, cadence], queryFn: () => api.insights(period, cadence), placeholderData: keepPreviousData,
  })
  const set = (key: string, value: string, usual: string) => setParams((p) => {
    if (value === usual) p.delete(key)
    else p.set(key, value)
    return p
  }, { replace: true })

  if (error && !data) return <ErrorNote error={error} />
  if (!data) return <PageSkeleton />
  const cadences = (['all', ...data.cadences] as Cadence[]).map((c) => [c, cadenceNames[c]] as const)
  const { games, analyzed } = data.overview
  return (
    <div>
      <header className="page">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h1>Analyses</h1>
          <div className="flex flex-wrap gap-3">
            <Segmented label="Période" value={period} options={periods} onChange={(v) => set('periode', v, 'recent')} />
            {data.cadences.length > 1 && <Segmented label="Cadence" value={cadence} options={cadences} onChange={(v) => set('cadence', v, 'all')} />}
          </div>
        </div>
        <TopicTabs active={topic.path} search={params.toString()} notes={data.insights} />
      </header>
      <div className={cn('transition-opacity duration-200', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
        {games === 0 ? <Nothing filtered={period !== 'recent' || cadence !== 'all'} /> : (
          <div key={topic.key} className="page mt-7 space-y-5 sm:space-y-6">
            {analyzed < games && (topic.key === 'errors' || topic.key === 'time' || topic.key === 'overview') && (
              <p className="text-muted-foreground">Les erreurs et la précision portent sur les {analyzed} parties déjà analysées, sur {games}.</p>
            )}
            <Notes data={data} topic={topic.key} />
            {topic.key === 'overview' && <Overview data={data} />}
            {topic.key === 'errors' && <Errors data={data} />}
            {topic.key === 'time' && <Time data={data} />}
            {topic.key === 'openings' && <Openings data={data} period={period} cadence={cadence} />}
            {topic.key === 'results' && <Results data={data} />}
          </div>
        )}
      </div>
    </div>
  )
}

function TopicTabs({ active, search, notes }: { active: string; search: string; notes: Report['insights'] }) {
  const { box, at } = useSlider(active + notes.length)
  useEffect(() => { box.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }) }, [active, box])
  return (
    <nav aria-label="Sujets d'analyse" className="no-scrollbar -mx-4 mt-6 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <div ref={box} className="relative flex w-max gap-1">
        {topics.map((t) => {
          const count = t.key === 'overview' ? notes.length : notes.filter((n) => n.topic === t.key).length
          return (
            <NavLink key={t.key} to={{ pathname: `/insights/${t.path}`, search }} data-active={t.path === active} aria-current={t.path === active ? 'page' : undefined}
              className={cn('flex h-12 items-center gap-2 px-3.5 font-semibold transition-colors duration-200', t.path === active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {t.name}{count > 0 && <span className="rounded-full bg-secondary px-2 text-sm tabular-nums" aria-label={plural(count, 'constat')}>{count}</span>}
            </NavLink>
          )
        })}
        {at && <span aria-hidden className="absolute bottom-0 h-[3px] rounded-full bg-primary transition-all duration-300 ease-smooth" style={{ left: at.left + 14, width: at.width - 28 }} />}
      </div>
    </nav>
  )
}

function Nothing({ filtered }: { filtered: boolean }) {
  return (
    <Panel className="mt-7" title={filtered ? 'Aucune partie avec ces filtres' : "Rien à montrer pour l'instant"}
      note={filtered ? 'Élargis la période ou change de cadence.' : undefined}>
      {!filtered && <p><Link className="link" to="/games">Importe des parties</Link> ou <Link className="link" to="/play">joue contre moi</Link>, et je te dirai où tu en es.</p>}
    </Panel>
  )
}

const SHOWN = 4

function Notes({ data, topic }: { data: Report; topic: Topic }) {
  const [all, setAll] = useState(false)
  // Le bilan reprend les constats les plus importants de tous les sujets.
  const mine = topic === 'overview' ? data.insights : data.insights.filter((i) => i.topic === topic)
  if (!mine.length) return null
  const shown = all ? mine : mine.slice(0, SHOWN)
  return (
    <section aria-label="Constats">
      <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
        {shown.map((i, n) => <InsightCard key={i.title} insight={i} className={cn(n >= SHOWN && 'rise', n === shown.length - 1 && n % 2 === 0 && 'md:col-span-2')} />)}
      </div>
      {mine.length > SHOWN && (
        <button onClick={() => setAll(!all)} className="link mt-4 font-semibold" aria-expanded={all}>{all ? 'Réduire' : `Voir ${plural(mine.length - SHOWN, 'autre constat', 'autres constats')}`}</button>
      )}
    </section>
  )
}

const pair = 'grid gap-5 sm:gap-6 lg:grid-cols-2'

// --- Bilan ---------------------------------------------------------------------

function Overview({ data }: { data: Report }) {
  const o = data.overview
  return (
    <>
      <Panel>
        <div className="grid grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4">
          <Stat label="Parties" value={o.games} note={o.since ? `depuis le ${shortDate(o.since)}` : undefined} />
          <Stat label="Points marqués" value={o.score === null ? '–' : `${o.score} %`} note={`${o.wins} V, ${o.draws} N, ${o.losses} D`} />
          <Stat label="Précision" value={o.accuracy === null ? '–' : `${decimal(o.accuracy)} %`} note={o.their_accuracy !== null && `adversaires : ${decimal(o.their_accuracy)} %`} />
          <Stat label="Gaffes par partie" value={o.blunders === null ? '–' : decimal(o.blunders)} note={o.their_blunders !== null && `adversaires : ${decimal(o.their_blunders)}`} />
        </div>
        <OutcomeBar wins={o.wins} draws={o.draws} losses={o.losses} className="mt-6" />
      </Panel>
      {data.profile.length > 0 && (
        <Panel title="Toi face à tes adversaires" note="Mêmes parties, mêmes mesures. Ce sont des joueurs de ton niveau : c'est la meilleure référence.">
          <div className="mb-5"><Legend items={[{ name: 'Toi', color: 'var(--series)' }, { name: 'Tes adversaires', color: 'var(--other)' }]} /></div>
          <Duel rows={data.profile} />
        </Panel>
      )}
      <div className={pair}>
        <Rating data={data} />
        <Accuracy data={data} />
      </div>
      <div className={pair}>
        {data.focus && <FocusCard focus={data.focus} />}
        <Panel title="Ton entraînement">
          <Rows max={Math.max(1, data.puzzles.total)} rows={[
            { key: 'm', name: 'Puzzles maîtrisés', value: data.puzzles.mastered, text: String(data.puzzles.mastered) },
            { key: 'e', name: 'En apprentissage', value: data.puzzles.total - data.puzzles.fresh - data.puzzles.mastered, text: String(data.puzzles.total - data.puzzles.fresh - data.puzzles.mastered) },
            { key: 'f', name: 'Jamais essayés', value: data.puzzles.fresh, text: String(data.puzzles.fresh), tone: 'var(--other)' },
          ]} />
          {data.past_focuses.length > 0 && (
            <ul className="mt-6 space-y-2 border-t pt-4">
              {data.past_focuses.map((f) => (
                <li key={f.ended_at + f.theme} className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted-foreground">{f.mastered ? 'Maîtrisé' : 'À reprendre'}, de {decimal(f.baseline)} à {decimal(f.final)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}

function Rating({ data }: { data: Report }) {
  const [chosen, setChosen] = useState<Cadence | null>(null)
  if (!data.ratings.length) return null
  const r = data.ratings.find((x) => x.cadence === chosen) ?? data.ratings[0]
  const gained = r.current - r.start
  return (
    <Panel title="Ton classement Chess.com" note={`${r.current} aujourd'hui, ${gained >= 0 ? '+' : '−'}${Math.abs(gained)} sur la période. Record : ${r.peak} (${shortDate(r.peak_at)})`}>
      {data.ratings.length > 1 && <Segmented label="Classement" className="mb-4 w-fit" value={r.cadence} options={data.ratings.map((x) => [x.cadence, cadenceNames[x.cadence]] as const)} onChange={setChosen} />}
      <LineChart key={r.cadence} label={`Classement ${cadenceNames[r.cadence]}, de ${r.start} à ${r.current}`}
        ends={[shortDate(r.points[0].at), shortDate(r.points[r.points.length - 1].at)]}
        points={r.points.map((p, i) => ({ key: p.at + i, y: p.elo, caption: <><strong>{p.elo}</strong> le {shortDate(p.at)}</> }))} />
    </Panel>
  )
}

function Accuracy({ data }: { data: Report }) {
  const [view, setView] = useState<'games' | 'months'>('games')
  const { history } = data
  const monthly = data.monthly.filter((m) => m.accuracy !== null)
  if (history.length < 2) return <Panel title="Ta précision" note="La courbe apparaît dès la deuxième partie analysée." />
  const byMonth = view === 'months' && monthly.length > 1
  const points: LinePoint[] = byMonth
    ? monthly.map((m) => ({ key: m.month, y: m.accuracy!, caption: <><strong>{decimal(m.accuracy!)} %</strong> en {monthName(m.month)}, {plural(m.games, 'partie')}</> }))
    : history.map((h, i) => {
      const last = history.slice(Math.max(0, i - 4), i + 1)
      const mean = last.reduce((sum, g) => sum + g.accuracy, 0) / last.length
      return {
        key: String(h.game_id), y: mean, dot: h.accuracy,
        caption: <><strong>{decimal(h.accuracy)} %</strong> contre {h.opponent}, {shortDate(h.played_at)}.{h.outcome && ` ${outcomeText[h.outcome]}`}, {plural(h.blunders, 'gaffe')}. Moyenne : {decimal(mean)} %.</>,
      }
    })
  return (
    <Panel title="Ta précision" note={byMonth ? 'Moyenne de chaque mois.' : 'Moyenne glissante sur 5 parties. Un point gris, une partie.'}>
      {monthly.length > 1 && <Segmented label="Vue" className="mb-4 w-fit" value={view} options={[['games', 'Dernières parties'], ['months', 'Par mois']]} onChange={setView} />}
      <LineChart key={view} max={100} points={points} label={`Précision, dernière moyenne ${decimal(points[points.length - 1].y)} %`}
        ends={byMonth ? [monthName(monthly[0].month), monthName(monthly[monthly.length - 1].month)] : [shortDate(history[0].played_at), shortDate(history[history.length - 1].played_at)]} />
    </Panel>
  )
}

// --- Erreurs -------------------------------------------------------------------

function Errors({ data }: { data: Report }) {
  const e = data.errors
  if (!e.total) return <Panel title="Aucune erreur sérieuse pour l'instant" note="Je les classe ici dès que tes parties sont analysées." />
  const motifs = e.motifs.filter((m) => m.missed + m.suffered > 0)
  return (
    <>
      <Weaknesses data={data} />
      <div className={pair}>
        <div className="space-y-5 sm:space-y-6">
        <Panel title="Où tombent tes erreurs" note="Case d'arrivée de tes coups ratés, vue de ton camp.">
          <div className="mx-auto max-w-sm"><ErrorBoard squares={e.squares} /></div>
        </Panel>
          {motifs.length > 0 && (
            <Panel title="Motifs tactiques">
              <table className="w-full text-left">
                <thead className="text-sm text-muted-foreground"><tr><th className="pb-2 font-medium">Motif</th><th className="pb-2 text-right font-medium">Subis</th><th className="pb-2 text-right font-medium">Manqués</th></tr></thead>
                <tbody>{motifs.map((m) => (
                  <tr key={m.key} className="border-t"><td className="py-2.5 font-medium">{m.name}</td><td className="text-right tabular-nums">{m.suffered}</td><td className="text-right tabular-nums">{m.missed}</td></tr>
                ))}</tbody>
              </table>
            </Panel>
          )}
        </div>
        <div className="space-y-5 sm:space-y-6">
          <Panel title="Quelle pièce te trahit" note="Part des coups de chaque pièce qui sont des erreurs sérieuses.">
            <Rows rows={[...e.pieces].sort((a, b) => b.rate - a.rate).map((p) => ({ key: p.key, name: p.name, note: plural(p.moves, 'coup'), value: p.rate, text: `${decimal(p.rate)} %` }))} />
          </Panel>
          <Panel title="Précision par phase">
            <Rows max={100} rows={e.phases.filter((p) => p.accuracy !== null).map((p) => ({
              key: p.phase, name: phaseNames[p.phase], value: p.accuracy, mark: p.their_accuracy, text: `${decimal(p.accuracy!)} %`, note: p.their_accuracy === null ? undefined : `eux ${decimal(p.their_accuracy)} %`,
            }))} />
          </Panel>
        </div>
      </div>
      {e.by_move.length > 1 && (
        <Panel title="À quel moment tu te trompes" note="Erreurs sérieuses pour 100 coups, selon le numéro du coup.">
          <div className="mb-4"><Legend items={[{ name: 'Toi', color: 'var(--series)' }, { name: 'Tes adversaires', color: 'hsl(var(--foreground))', line: true }]} /></div>
          <Columns items={e.by_move.map((m) => ({ name: m.name, value: m.rate, mark: m.their_rate, detail: `${plural(m.moves, 'coup joué', 'coups joués')}. Adversaires : ${decimal(m.their_rate)} %.` }))} />
        </Panel>
      )}
    </>
  )
}

function Weaknesses({ data }: { data: Report }) {
  if (!data.weaknesses.length) return null
  const max = Math.max(...data.weaknesses.map((w) => w.share), 1)
  return (
    <Panel title="Ce qui te coûte des points" note="Part de chaque type d'erreur dans tes chances de gain perdues. Les parties récentes comptent davantage. Ouvre une ligne pour voir des exemples.">
      <ul className="space-y-1">
        {data.weaknesses.map((w) => (
          <li key={w.theme}>
            <Collapse summary={
              <span className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[13rem_1fr_3rem]">
                <span className="font-medium">{w.name}</span>
                <span className="order-last col-span-2 h-2 rounded-full bg-secondary sm:order-none sm:col-span-1">
                  <span className="grow-x block h-full rounded-full transition-[width] duration-500 ease-smooth" style={{ width: `${Math.max(1, (w.share / max) * 100)}%`, background: 'var(--series)' }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{w.share} %</span>
              </span>
            }>
              <div className="space-y-2 pb-4 pt-1">
                <p>{w.advice}</p>
                <p className="text-muted-foreground">
                  {plural(w.count, 'erreur')} dans {plural(w.games, 'partie')}.
                  {w.previous_rate !== null && ` Pour 100 coups : ${decimal(w.previous_rate)} avant, ${decimal(w.recent_rate)} sur tes 10 dernières parties.`}
                </p>
                <p className="flex flex-wrap gap-2 pt-1">
                  {w.examples.map((e) => (
                    <Link key={`${e.game_id}-${e.ply}`} to={`/games/${e.game_id}?ply=${e.ply}`}
                      className="rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold transition duration-200 hover:bg-primary hover:text-primary-foreground">{e.san} au lieu de {e.best_san}</Link>
                  ))}
                </p>
              </div>
            </Collapse>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

// --- Temps ---------------------------------------------------------------------

function Time({ data }: { data: Report }) {
  const t = data.timing
  const session = t.session.filter((s) => s.games > 0)
  return (
    <>
      <div className={pair}>
        {t.by_spent.length > 1 && (
          <Panel title="Temps passé sur un coup" note="Erreurs sérieuses pour 100 coups, hors ouverture et manque de temps. On réfléchit plus dans les positions difficiles : un taux élevé à droite est normal.">
            <Columns items={t.by_spent.map((b) => ({ name: b.name, value: b.rate, detail: plural(b.moves, 'coup joué', 'coups joués') }))} />
          </Panel>
        )}
        {t.by_clock.length > 1 && (
          <Panel title="Temps restant à la pendule" note="Erreurs sérieuses pour 100 coups, selon ce qu'il te reste.">
            <Columns items={t.by_clock.map((b) => ({ name: b.name, value: b.rate, detail: plural(b.moves, 'coup joué', 'coups joués') }))} />
          </Panel>
        )}
      </div>
      <div className={pair}>
        {t.pace.length > 0 && (
          <Panel title="Ton rythme" note="Secondes par coup, parties de 3 minutes et plus. Le repère noir : tes adversaires.">
            <Rows max={Math.max(...t.pace.flatMap((p) => [p.mine, p.theirs])) * 1.1}
              rows={t.pace.map((p) => ({ key: p.phase, name: phaseNames[p.phase], value: p.mine, mark: p.theirs, text: `${decimal(p.mine)} s`, note: `eux ${decimal(p.theirs)} s` }))} />
          </Panel>
        )}
        {t.left_when_losing !== null && (
          <Panel title="Quand tu perds, il te reste" note={`Pendule restante, valeur médiane sur ${t.left_moves} défaites par mat ou abandon.`}>
            <p className="display text-6xl font-semibold tabular-nums">{t.left_when_losing} %</p>
          </Panel>
        )}
      </div>
      <div className={pair}>
        <Panel title="Tes meilleurs moments" note="Points marqués, en %. Bleu : plus de 50. Orange : moins. Un point : moins de 5 parties.">
          <WeekGrid slots={t.slots} />
        </Panel>
        <Panel title="Au fil d'une session" note="Points marqués selon le rang de la partie, jouée moins de 45 minutes après la précédente.">
          <Rows max={100} middle={50} rows={session.map((s) => ({ key: s.key, name: s.name, value: s.score, note: plural(s.games, 'partie') }))} />
          <div className="mt-6 border-t pt-5">
            <Rows max={100} middle={50} rows={t.after.map((s) => ({ key: s.key, name: s.name, value: s.score, note: plural(s.games, 'partie') }))} />
          </div>
        </Panel>
      </div>
    </>
  )
}

// --- Ouvertures ----------------------------------------------------------------

function Openings({ data, period, cadence }: { data: Report; period: Period; cadence: Cadence }) {
  const [color, setColor] = useState<'white' | 'black'>('white')
  const mine = data.openings.filter((o) => o.color === color)
  return (
    <>
      <OpeningExplorer color={color} setColor={setColor} period={period} cadence={cadence} />
      {mine.length > 0 && (
        <Panel title={`Tes ouvertures avec les ${color === 'white' ? 'blancs' : 'noirs'}`} note="« Au 10e coup » : tes chances de gain moyennes en sortie d'ouverture.">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-sm text-muted-foreground"><tr>
                <th className="pb-2 font-medium">Ouverture</th><th className="pb-2 pl-4 text-right font-medium">Parties</th><th className="pb-2 pl-4 text-right font-medium">Points</th>
                <th className="hidden pb-2 pl-4 text-right font-medium sm:table-cell">Précision</th><th className="hidden pb-2 pl-4 text-right font-medium sm:table-cell">Au 10e coup</th>
              </tr></thead>
              <tbody>{mine.map((o) => (
                <tr key={o.name} className="border-t tabular-nums">
                  <td className="py-3 font-medium">{o.name}</td>
                  <td className="pl-4 text-right">{o.games}</td>
                  <td className="pl-4 text-right font-semibold">{o.score === null ? '–' : `${o.score} %`}</td>
                  <td className="hidden pl-4 text-right sm:table-cell">{o.accuracy === null ? '–' : `${decimal(o.accuracy)} %`}</td>
                  <td className="hidden pl-4 text-right sm:table-cell">{o.win_after_opening === null ? '–' : `${o.win_after_opening} %`}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      )}
      <div className={pair}>
        <Panel title="Ton roque" note="Points marqués selon le moment où tu roques, parties de 15 coups et plus.">
          <Rows max={100} middle={50} rows={data.habits.castling.map((c) => ({ key: c.key, name: c.name, value: c.score, note: plural(c.games, 'partie') }))} />
        </Panel>
        <Panel title="Ta dame" note="Points marqués selon qu'elle sort tôt ou non.">
          <Rows max={100} middle={50} rows={data.habits.queen.map((c) => ({ key: c.key, name: c.name, value: c.score, note: plural(c.games, 'partie') }))} />
        </Panel>
      </div>
    </>
  )
}

// --- Résultats -----------------------------------------------------------------

const endings: Record<string, string> = {
  mate: 'Échec et mat', resign: 'Abandon', time: 'Au temps', abandon: 'Partie quittée', stalemate: 'Pat',
  repetition: 'Répétition', material: 'Matériel insuffisant', agreement: 'Accord', other: 'Autre',
}

function Results({ data }: { data: Report }) {
  const r = data.results
  const list = (o: 'win' | 'loss' | 'draw') => {
    const total = Object.values(r.endings[o]).reduce((a, b) => a + b, 0)
    return Object.entries(r.endings[o]).sort((a, b) => b[1] - a[1]).map(([key, n]) => ({
      key, name: endings[key], value: (100 * n) / total, text: `${Math.round((100 * n) / total)} %`, note: String(n), tone: o === 'loss' ? 'var(--critical)' : o === 'draw' ? 'var(--other)' : undefined,
    }))
  }
  const score = (rows: Report['results']['colors']) => rows.filter((x) => x.games > 0).map((x) => ({ key: x.key, name: x.name, value: x.score, note: plural(x.games, 'partie') }))
  return (
    <>
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <Panel title="Comment tu gagnes"><Rows max={100} rows={list('win')} /></Panel>
        <Panel title="Comment tu perds"><Rows max={100} rows={list('loss')} /></Panel>
        <Panel title="Tes nulles"><Rows max={100} rows={list('draw')} /></Panel>
      </div>
      <div className={pair}>
        <Panel title="Selon l'adversaire" note="Points marqués. Le repère noir : ce que prévoit l'écart de classement.">
          <Rows max={100} rows={r.gaps.filter((g) => g.games > 0).map((g) => ({ key: g.key, name: g.name, value: g.score, mark: g.expected, note: plural(g.games, 'partie') }))} />
        </Panel>
        <Panel title="Selon la longueur" note="Points marqués selon le nombre de coups. Le trait : 50 %.">
          <Rows max={100} middle={50} rows={score(r.lengths)} />
        </Panel>
        <Panel title="Selon la couleur"><Rows max={100} middle={50} rows={score(r.colors)} /></Panel>
        {r.cadences.length > 1 && <Panel title="Selon la cadence"><Rows max={100} middle={50} rows={score(r.cadences)} /></Panel>}
      </div>
      {r.records.length > 0 && (
        <Panel title="Tes records">
          <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {r.records.map((x) => (
              <li key={x.name} className="min-w-0">
                <p className="text-[0.9375rem] text-muted-foreground">{x.name}</p>
                <p className="display mt-0.5 truncate text-3xl font-semibold">{x.value}</p>
                <p className="mt-0.5 break-words text-sm text-muted-foreground">
                  {x.detail}{x.at && `, ${shortDate(x.at)}`}{x.game_id && <> · <Link className="link" to={`/games/${x.game_id}`}>Revoir</Link></>}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
