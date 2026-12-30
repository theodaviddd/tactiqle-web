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
import { t } from '@/i18n'
import { decimal, monthName, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const topics: { key: Topic; path: string }[] = [
  { key: 'overview', path: '' },
  { key: 'errors', path: 'erreurs' },
  { key: 'time', path: 'temps' },
  { key: 'openings', path: 'ouvertures' },
  { key: 'results', path: 'resultats' },
]
const periods = [['recent', t.insights.recent], ['year', t.insights.year], ['all', t.insights.all]] as const

const pick = <T extends string>(value: string | null, allowed: readonly T[], fallback: T) => allowed.find((a) => a === value) ?? fallback

export function InsightsPage() {
  const path = useParams().topic ?? ''
  const topic = topics.find((x) => x.path === path) ?? topics[0]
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
  const cadences = (['all', ...data.cadences] as Cadence[]).map((c) => [c, t.cadences[c]] as const)
  const { games, analyzed } = data.overview
  return (
    <div>
      <header className="page">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h1>{t.insights.title}</h1>
          <div className="flex flex-wrap gap-3">
            <Segmented label={t.insights.period} value={period} options={periods} onChange={(v) => set('periode', v, 'recent')} />
            {data.cadences.length > 1 && <Segmented label={t.insights.cadence} value={cadence} options={cadences} onChange={(v) => set('cadence', v, 'all')} />}
          </div>
        </div>
        <TopicTabs active={topic.path} search={params.toString()} notes={data.insights} />
      </header>
      <div className={cn('transition-opacity duration-200', isPlaceholderData && 'opacity-50')} aria-busy={isPlaceholderData}>
        {games === 0 ? <Nothing filtered={period !== 'recent' || cadence !== 'all'} /> : (
          <div key={topic.key} className="page mt-7 space-y-5 sm:space-y-6">
            {analyzed < games && (topic.key === 'errors' || topic.key === 'time' || topic.key === 'overview') && (
              <p className="text-muted-foreground">{t.insights.partial(analyzed, games)}</p>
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
    <nav aria-label={t.insights.topicsLabel} className="no-scrollbar -mx-4 mt-6 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <div ref={box} className="relative flex w-max gap-1">
        {topics.map(({ key, path }) => {
          const count = key === 'overview' ? notes.length : notes.filter((n) => n.topic === key).length
          return (
            <NavLink key={key} to={{ pathname: `/insights/${path}`, search }} data-active={path === active} aria-current={path === active ? 'page' : undefined}
              className={cn('flex h-12 items-center gap-2 px-3.5 font-semibold transition-colors duration-200', path === active ? 'text-foreground' : 'text-muted-foreground hover:text-foreground')}>
              {t.insights.topics[key]}{count > 0 && <span className="rounded-full bg-secondary px-2 text-sm tabular-nums" aria-label={t.insights.count(count)}>{count}</span>}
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
    <Panel className="mt-7" title={filtered ? t.insights.noMatch : t.insights.nothing}
      note={filtered ? t.insights.widen : undefined}>
      {!filtered && <p><Link className="link" to="/games">{t.insights.import}</Link> {t.or} <Link className="link" to="/play">{t.insights.playMe}</Link>{t.insights.nothingEnd}</p>}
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
    <section aria-label={t.insights.notes}>
      <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
        {shown.map((i, n) => <InsightCard key={i.title} insight={i} className={cn(n >= SHOWN && 'rise', n === shown.length - 1 && n % 2 === 0 && 'md:col-span-2')} />)}
      </div>
      {mine.length > SHOWN && (
        <button onClick={() => setAll(!all)} className="link mt-4 font-semibold" aria-expanded={all}>{all ? t.insights.less : t.insights.more(mine.length - SHOWN)}</button>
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
          <Stat label={t.insights.games} value={o.games} note={o.since ? t.insights.since(shortDate(o.since)) : undefined} />
          <Stat label={t.insights.score} value={o.score === null ? '–' : t.percent(o.score)} note={t.insights.record(o.wins, o.draws, o.losses)} />
          <Stat label={t.insights.accuracy} value={o.accuracy === null ? '–' : t.percent(decimal(o.accuracy))} note={o.their_accuracy !== null && t.insights.opponents(t.percent(decimal(o.their_accuracy)))} />
          <Stat label={t.insights.blundersPerGame} value={o.blunders === null ? '–' : decimal(o.blunders)} note={o.their_blunders !== null && t.insights.opponents(decimal(o.their_blunders))} />
        </div>
        <OutcomeBar wins={o.wins} draws={o.draws} losses={o.losses} className="mt-6" />
      </Panel>
      {data.profile.length > 0 && (
        <Panel title={t.insights.versus} note={t.insights.versusNote}>
          <div className="mb-5"><Legend items={[{ name: t.you, color: 'var(--series)' }, { name: t.insights.yourOpponents, color: 'var(--other)' }]} /></div>
          <Duel rows={data.profile} />
        </Panel>
      )}
      <div className={pair}>
        <Rating data={data} />
        <Accuracy data={data} />
      </div>
      <div className={pair}>
        {data.focus && <FocusCard focus={data.focus} />}
        <Panel title={t.insights.training}>
          <Rows max={Math.max(1, data.puzzles.total)} rows={[
            { key: 'm', name: t.insights.mastered, value: data.puzzles.mastered, text: String(data.puzzles.mastered) },
            { key: 'e', name: t.insights.learning, value: data.puzzles.total - data.puzzles.fresh - data.puzzles.mastered, text: String(data.puzzles.total - data.puzzles.fresh - data.puzzles.mastered) },
            { key: 'f', name: t.insights.untried, value: data.puzzles.fresh, text: String(data.puzzles.fresh), tone: 'var(--other)' },
          ]} />
          {data.past_focuses.length > 0 && (
            <ul className="mt-6 space-y-2 border-t pt-4">
              {data.past_focuses.map((f) => (
                <li key={f.ended_at + f.theme} className="flex flex-wrap justify-between gap-x-3">
                  <span className="font-medium">{f.name}</span>
                  <span className="text-muted-foreground">{(f.mastered ? t.insights.focusMastered : t.insights.focusAgain)(decimal(f.baseline), decimal(f.final))}</span>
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
    <Panel title={t.insights.rating} note={t.insights.ratingNote(r.current, `${gained >= 0 ? '+' : '−'}${Math.abs(gained)}`, r.peak, shortDate(r.peak_at))}>
      {data.ratings.length > 1 && <Segmented label={t.insights.ratingLabel} className="mb-4 w-fit" value={r.cadence} options={data.ratings.map((x) => [x.cadence, t.cadences[x.cadence]] as const)} onChange={setChosen} />}
      <LineChart key={r.cadence} label={t.insights.ratingChart(t.cadences[r.cadence], r.start, r.current)}
        ends={[shortDate(r.points[0].at), shortDate(r.points[r.points.length - 1].at)]}
        points={r.points.map((p, i) => ({ key: p.at + i, y: p.elo, caption: <><strong>{p.elo}</strong> {t.on(shortDate(p.at))}</> }))} />
    </Panel>
  )
}

function Accuracy({ data }: { data: Report }) {
  const [view, setView] = useState<'games' | 'months'>('games')
  const { history } = data
  const monthly = data.monthly.filter((m) => m.accuracy !== null)
  if (history.length < 2) return <Panel title={t.insights.yourAccuracy} note={t.insights.accuracyLater} />
  const byMonth = view === 'months' && monthly.length > 1
  const points: LinePoint[] = byMonth
    ? monthly.map((m) => ({ key: m.month, y: m.accuracy!, caption: <><strong>{t.percent(decimal(m.accuracy!))}</strong> {t.insights.inMonth(monthName(m.month))}, {t.games(m.games)}</> }))
    : history.map((h, i) => {
      const last = history.slice(Math.max(0, i - 4), i + 1)
      const mean = last.reduce((sum, g) => sum + g.accuracy, 0) / last.length
      return {
        key: String(h.game_id), y: mean, dot: h.accuracy,
        caption: <><strong>{t.percent(decimal(h.accuracy))}</strong> {t.against(h.opponent)}, {shortDate(h.played_at)}.{h.outcome && ` ${t.outcomes[h.outcome]}`}, {t.blunders(h.blunders)}. {t.insights.average(t.percent(decimal(mean)))}</>,
      }
    })
  return (
    <Panel title={t.insights.yourAccuracy} note={byMonth ? t.insights.monthly : t.insights.rolling}>
      {monthly.length > 1 && <Segmented label={t.insights.view} className="mb-4 w-fit" value={view} options={[['games', t.insights.lastGames], ['months', t.insights.byMonth]]} onChange={setView} />}
      <LineChart key={view} max={100} points={points} label={t.insights.accuracyChart(t.percent(decimal(points[points.length - 1].y)))}
        ends={byMonth ? [monthName(monthly[0].month), monthName(monthly[monthly.length - 1].month)] : [shortDate(history[0].played_at), shortDate(history[history.length - 1].played_at)]} />
    </Panel>
  )
}

// --- Erreurs -------------------------------------------------------------------

function Errors({ data }: { data: Report }) {
  const e = data.errors
  if (!e.total) return <Panel title={t.insights.noError} note={t.insights.noErrorNote} />
  const motifs = e.motifs.filter((m) => m.missed + m.suffered > 0)
  return (
    <>
      <Weaknesses data={data} />
      <div className={pair}>
        <div className="space-y-5 sm:space-y-6">
        <Panel title={t.insights.where} note={t.insights.whereNote}>
          <div className="mx-auto max-w-sm"><ErrorBoard squares={e.squares} /></div>
        </Panel>
          {motifs.length > 0 && (
            <Panel title={t.insights.motifs}>
              <table className="w-full text-left">
                <thead className="text-sm text-muted-foreground"><tr><th className="pb-2 font-medium">{t.insights.motif}</th><th className="pb-2 text-right font-medium">{t.insights.suffered}</th><th className="pb-2 text-right font-medium">{t.insights.missed}</th></tr></thead>
                <tbody>{motifs.map((m) => (
                  <tr key={m.key} className="border-t"><td className="py-2.5 font-medium">{m.name}</td><td className="text-right tabular-nums">{m.suffered}</td><td className="text-right tabular-nums">{m.missed}</td></tr>
                ))}</tbody>
              </table>
            </Panel>
          )}
        </div>
        <div className="space-y-5 sm:space-y-6">
          <Panel title={t.insights.pieces} note={t.insights.piecesNote}>
            <Rows rows={[...e.pieces].sort((a, b) => b.rate - a.rate).map((p) => ({ key: p.key, name: p.name, note: t.insights.pieceMoves(p.moves), value: p.rate, text: t.percent(decimal(p.rate)) }))} />
          </Panel>
          <Panel title={t.insights.byPhase}>
            <Rows max={100} rows={e.phases.filter((p) => p.accuracy !== null).map((p) => ({
              key: p.phase, name: t.phases[p.phase], value: p.accuracy, mark: p.their_accuracy, text: t.percent(decimal(p.accuracy!)), note: p.their_accuracy === null ? undefined : t.them(t.percent(decimal(p.their_accuracy))),
            }))} />
          </Panel>
        </div>
      </div>
      {e.by_move.length > 1 && (
        <Panel title={t.insights.when} note={t.insights.whenNote}>
          <div className="mb-4"><Legend items={[{ name: t.you, color: 'var(--series)' }, { name: t.insights.yourOpponents, color: 'hsl(var(--foreground))', line: true }]} /></div>
          <Columns items={e.by_move.map((m) => ({ name: m.name, value: m.rate, mark: m.their_rate, detail: `${t.movesPlayed(m.moves)}. ${t.insights.opponentsRate(t.percent(decimal(m.their_rate)))}` }))} />
        </Panel>
      )}
    </>
  )
}

function Weaknesses({ data }: { data: Report }) {
  if (!data.weaknesses.length) return null
  const max = Math.max(...data.weaknesses.map((w) => w.share), 1)
  return (
    <Panel title={t.insights.costs} note={t.insights.costsNote}>
      <ul className="space-y-1">
        {data.weaknesses.map((w) => (
          <li key={w.theme}>
            <Collapse summary={
              <span className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 py-2 sm:grid-cols-[13rem_1fr_3rem]">
                <span className="font-medium">{w.name}</span>
                <span className="order-last col-span-2 h-2 rounded-full bg-secondary sm:order-none sm:col-span-1">
                  <span className="grow-x block h-full rounded-full transition-[width] duration-500 ease-smooth" style={{ width: `${Math.max(1, (w.share / max) * 100)}%`, background: 'var(--series)' }} />
                </span>
                <span className="text-right font-semibold tabular-nums">{t.percent(w.share)}</span>
              </span>
            }>
              <div className="space-y-2 pb-4 pt-1">
                <p>{w.advice}</p>
                <p className="text-muted-foreground">
                  {t.insights.errorsIn(w.count, w.games)}
                  {w.previous_rate !== null && ` ${t.insights.trend(decimal(w.previous_rate), decimal(w.recent_rate))}`}
                </p>
                <p className="flex flex-wrap gap-2 pt-1">
                  {w.examples.map((e) => (
                    <Link key={`${e.game_id}-${e.ply}`} to={`/games/${e.game_id}?ply=${e.ply}`}
                      className="rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold transition duration-200 hover:bg-primary hover:text-primary-foreground">{t.insights.insteadOf(e.san, e.best_san)}</Link>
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
  const { timing } = data
  const session = timing.session.filter((s) => s.games > 0)
  return (
    <>
      <div className={pair}>
        {timing.by_spent.length > 1 && (
          <Panel title={t.insights.spent} note={t.insights.spentNote}>
            <Columns items={timing.by_spent.map((b) => ({ name: b.name, value: b.rate, detail: t.movesPlayed(b.moves) }))} />
          </Panel>
        )}
        {timing.by_clock.length > 1 && (
          <Panel title={t.insights.clock} note={t.insights.clockNote}>
            <Columns items={timing.by_clock.map((b) => ({ name: b.name, value: b.rate, detail: t.movesPlayed(b.moves) }))} />
          </Panel>
        )}
      </div>
      <div className={pair}>
        {timing.pace.length > 0 && (
          <Panel title={t.insights.pace} note={t.insights.paceNote}>
            <Rows max={Math.max(...timing.pace.flatMap((p) => [p.mine, p.theirs])) * 1.1}
              rows={timing.pace.map((p) => ({ key: p.phase, name: t.phases[p.phase], value: p.mine, mark: p.theirs, text: `${decimal(p.mine)} s`, note: t.them(`${decimal(p.theirs)} s`) }))} />
          </Panel>
        )}
        {timing.left_when_losing !== null && (
          <Panel title={t.insights.left} note={t.insights.leftNote(timing.left_moves)}>
            <p className="display text-6xl font-semibold tabular-nums">{t.percent(timing.left_when_losing)}</p>
          </Panel>
        )}
      </div>
      <div className={pair}>
        <Panel title={t.insights.slots} note={t.insights.slotsNote}>
          <WeekGrid slots={timing.slots} />
        </Panel>
        <Panel title={t.insights.session} note={t.insights.sessionNote}>
          <Rows max={100} middle={50} rows={session.map((s) => ({ key: s.key, name: s.name, value: s.score, note: t.games(s.games) }))} />
          <div className="mt-6 border-t pt-5">
            <Rows max={100} middle={50} rows={timing.after.map((s) => ({ key: s.key, name: s.name, value: s.score, note: t.games(s.games) }))} />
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
        <Panel title={color === 'white' ? t.insights.whiteOpenings : t.insights.blackOpenings} note={t.insights.openingsNote}>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="text-sm text-muted-foreground"><tr>
                <th className="pb-2 font-medium">{t.insights.opening}</th><th className="pb-2 pl-4 text-right font-medium">{t.insights.games}</th><th className="pb-2 pl-4 text-right font-medium">{t.insights.points}</th>
                <th className="hidden pb-2 pl-4 text-right font-medium sm:table-cell">{t.insights.accuracy}</th><th className="hidden pb-2 pl-4 text-right font-medium sm:table-cell">{t.insights.atMoveTen}</th>
              </tr></thead>
              <tbody>{mine.map((o) => (
                <tr key={o.name} className="border-t tabular-nums">
                  <td className="py-3 font-medium">{o.name}</td>
                  <td className="pl-4 text-right">{o.games}</td>
                  <td className="pl-4 text-right font-semibold">{o.score === null ? '–' : t.percent(o.score)}</td>
                  <td className="hidden pl-4 text-right sm:table-cell">{o.accuracy === null ? '–' : t.percent(decimal(o.accuracy))}</td>
                  <td className="hidden pl-4 text-right sm:table-cell">{o.win_after_opening === null ? '–' : t.percent(o.win_after_opening)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>
      )}
      <div className={pair}>
        <Panel title={t.insights.castling} note={t.insights.castlingNote}>
          <Rows max={100} middle={50} rows={data.habits.castling.map((c) => ({ key: c.key, name: c.name, value: c.score, note: t.games(c.games) }))} />
        </Panel>
        <Panel title={t.insights.queen} note={t.insights.queenNote}>
          <Rows max={100} middle={50} rows={data.habits.queen.map((c) => ({ key: c.key, name: c.name, value: c.score, note: t.games(c.games) }))} />
        </Panel>
      </div>
    </>
  )
}

// --- Résultats -----------------------------------------------------------------

const endings: Record<string, string> = t.insights.endings

function Results({ data }: { data: Report }) {
  const r = data.results
  const list = (o: 'win' | 'loss' | 'draw') => {
    const total = Object.values(r.endings[o]).reduce((a, b) => a + b, 0)
    return Object.entries(r.endings[o]).sort((a, b) => b[1] - a[1]).map(([key, n]) => ({
      key, name: endings[key], value: (100 * n) / total, text: t.percent(Math.round((100 * n) / total)), note: String(n), tone: o === 'loss' ? 'var(--critical)' : o === 'draw' ? 'var(--other)' : undefined,
    }))
  }
  const score = (rows: Report['results']['colors']) => rows.filter((x) => x.games > 0).map((x) => ({ key: x.key, name: x.name, value: x.score, note: t.games(x.games) }))
  return (
    <>
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-3">
        <Panel title={t.insights.howWin}><Rows max={100} rows={list('win')} /></Panel>
        <Panel title={t.insights.howLose}><Rows max={100} rows={list('loss')} /></Panel>
        <Panel title={t.insights.howDraw}><Rows max={100} rows={list('draw')} /></Panel>
      </div>
      <div className={pair}>
        <Panel title={t.insights.byOpponent} note={t.insights.byOpponentNote}>
          <Rows max={100} rows={r.gaps.filter((g) => g.games > 0).map((g) => ({ key: g.key, name: g.name, value: g.score, mark: g.expected, note: t.games(g.games) }))} />
        </Panel>
        <Panel title={t.insights.byLength} note={t.insights.byLengthNote}>
          <Rows max={100} middle={50} rows={score(r.lengths)} />
        </Panel>
        <Panel title={t.insights.byColor}><Rows max={100} middle={50} rows={score(r.colors)} /></Panel>
        {r.cadences.length > 1 && <Panel title={t.insights.byCadence}><Rows max={100} middle={50} rows={score(r.cadences)} /></Panel>}
      </div>
      {r.records.length > 0 && (
        <Panel title={t.insights.records}>
          <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {r.records.map((x) => (
              <li key={x.name} className="min-w-0">
                <p className="text-[0.9375rem] text-muted-foreground">{x.name}</p>
                <p className="display mt-0.5 truncate text-3xl font-semibold">{x.value}</p>
                <p className="mt-0.5 break-words text-sm text-muted-foreground">
                  {x.detail}{x.at && `, ${shortDate(x.at)}`}{x.game_id && <> · <Link className="link" to={`/games/${x.game_id}`}>{t.insights.see}</Link></>}
                </p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
