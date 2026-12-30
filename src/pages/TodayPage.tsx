import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api, type Session, type Today } from '@/api'
import { Board } from '@/components/Board'
import { Sparkline } from '@/components/charts'
import { FocusCard } from '@/components/FocusCard'
import { ErrorNote } from '@/components/Feedback'
import { Coach, Tally, Tick, Title } from '@/components/pencil'
import { ChessComForm, PgnForm } from '@/components/ImportForms'
import { InsightCard } from '@/components/InsightCard'
import { Button } from '@/components/ui/button'
import { PageSkeleton, Panel } from '@/components/ui/kit'
import { locale, t } from '@/i18n'
import { decimal, moveName, opponentOf, shortDate, START } from '@/lib/format'
import { cn } from '@/lib/utils'

const DAILY_PUZZLES = 10

export function TodayPage() {
  const { data, error } = useQuery({ queryKey: ['today'], queryFn: api.today })
  if (error) return <ErrorNote error={error} />
  if (!data) return <PageSkeleton />
  if (data.total_games === 0) return <Welcome />

  return (
    <div className="page space-y-12">
      <Hero today={data} />
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        <Plan today={data} />
        {data.focus ? <FocusCard focus={data.focus} /> : (
          <Panel title={t.today.learning} note={data.analyzed < data.min_games
            ? t.today.needGames(data.min_games, data.analyzed)
            : t.today.needAnalysis} />
        )}
      </div>
      {data.insights.length > 0 && (
        <section>
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-[1.75rem]">{t.today.notices}</h2>
            <Link to="/insights" className="link py-2">{t.today.seeAll(data.insight_count)}</Link>
          </div>
          <div className="grid gap-x-14 gap-y-10 md:grid-cols-2">{data.insights.map((i) => <InsightCard key={i.title} insight={i} />)}</div>
        </section>
      )}
      <div className="grid gap-x-14 gap-y-12 lg:grid-cols-2">
        {data.session && <LastSession session={data.session} accuracy={data.accuracy} />}
        <Activity activity={data.activity} />
      </div>
    </div>
  )
}

/** Une vraie position à résoudre : l'entraînement commence dès l'ouverture. */
function Hero({ today }: { today: Today }) {
  const { data, error } = useQuery({ queryKey: ['next-puzzle'], queryFn: () => api.nextPuzzle(), staleTime: 0 })
  const puzzle = data?.puzzle
  const color = puzzle?.fen.split(' ')[1] === 'b' ? 'black' : 'white'
  const to = puzzle ? '/puzzles' : '/play'
  if (!data && !error) return <div className="skeleton h-[34rem]" />
  return (
    <section className="grid items-start gap-x-14 gap-y-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] sm:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_minmax(0,31rem)]">
      <div className="sm:self-end">
        <Title className="sm:!text-6xl" twice={!puzzle}>{puzzle ? (color === 'white' ? t.puzzle.whiteToPlay : t.puzzle.blackToPlay) : t.today.upToDate}</Title>
        <p className="mt-2.5 max-w-md italic text-muted-foreground sm:mt-5 sm:text-xl">
          {puzzle ? t.today.from(shortDate(puzzle.played_at), puzzle.opponent) : t.today.adapt}
        </p>
      </div>
      <Link to={to} tabIndex={-1} aria-hidden className="mt-1 block sm:col-start-2 sm:row-span-2 sm:row-start-1">
        <Board fen={puzzle?.fen ?? START} orientation={color} />
      </Link>
      <div>
        {puzzle && (
          <>
            <p className="text-xl">{t.today.notBest(moveName(puzzle.ply, puzzle.played_san))}</p>
            <Coach className="mt-3">{t.today.findBetter}</Coach>
          </>
        )}
        <div className={cn('flex flex-wrap items-center gap-x-6 gap-y-3', puzzle && 'mt-6 border-t border-foreground/80 pt-6 sm:border-0 sm:pt-2')}>
          <Button asChild size="lg" className="max-sm:w-full"><Link to={to}>{puzzle ? t.today.solve : t.today.playMe}</Link></Button>
          {puzzle && <Button asChild variant="ghost" className="px-0"><Link to="/play">{today.live_game_id ? t.today.resume : t.today.playGame}</Link></Button>}
        </div>
        {today.activity.streak > 1 && <p className="mt-5 text-muted-foreground">{t.today.streak(today.activity.streak)}</p>}
      </div>
    </section>
  )
}

function Plan({ today }: { today: Today }) {
  const target = Math.min(DAILY_PUZZLES, today.puzzles_done_today + today.puzzles_due)
  const solved = Math.min(target, today.puzzles_done_today)
  const steps = [
    target > 0 && {
      done: solved >= target, to: '/puzzles', solved,
      title: solved >= target ? t.today.puzzlesDone : t.today.solvePuzzles(target - solved),
      text: t.today.puzzlesNote,
    },
    today.review && {
      done: false, to: `/games/${today.review.id}`, solved: 0,
      title: t.today.review(opponentOf(today.review)),
      text: (today.review.outcome === 'loss' ? t.today.reviewLoss : t.today.reviewGame)(shortDate(today.review.played_at)),
    },
    {
      done: false, to: '/play', solved: 0,
      title: today.live_game_id ? t.today.resumeMe : t.today.playAgainstMe,
      text: today.focus ? t.today.watchFocus(today.focus.name.toLowerCase()) : t.today.advise,
    },
  ].filter((s): s is Exclude<typeof s, false | null> => Boolean(s))

  return (
    <Panel title={t.today.plan}>
      <ol className="-mt-2 divide-y">
        {steps.map((step, i) => (
          <li key={step.to}>
            <Link to={step.to} className="group flex items-start gap-4 py-4">
              <span className="relative w-7 shrink-0 text-2xl leading-7 text-muted-foreground"><span aria-hidden>{i + 1}</span>{step.done && <Tick className="absolute -left-1 -top-1 h-9 w-9" label={t.today.done} />}</span>
              <span className="min-w-0 flex-1">
                <span className="block break-words text-xl font-bold underline decoration-transparent underline-offset-4 transition-colors duration-200 group-hover:decoration-foreground/60">{step.title}</span>
                <span className="mt-0.5 block text-muted-foreground">{step.text}</span>
                {step.solved > 0 && <Tally count={step.solved} size={26} className="mt-3" />}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function LastSession({ session: s, accuracy }: { session: Session; accuracy: number[] }) {
  const change = s.change ?? 0
  return (
    <Panel title={t.today.session} note={`${shortDate(s.at)}, ${t.games(s.games)}`}>
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div>
          <p className="text-base text-muted-foreground">{t.today.rating}</p>
          <p className="display text-4xl font-bold tabular-nums">{s.rating ?? '–'}
            {change !== 0 && <span className={cn('ml-2 text-lg', change > 0 ? 'text-good' : 'text-destructive')}>{change > 0 ? '+' : '−'}{Math.abs(change)}</span>}
          </p>
        </div>
        <div>
          <p className="text-base text-muted-foreground">{t.today.accuracy}</p>
          <p className="display text-4xl font-bold tabular-nums">{s.accuracy === null ? '–' : decimal(s.accuracy)}</p>
        </div>
        <div className="min-w-[9rem] flex-1">
          <p className="text-base text-muted-foreground">{t.today.accuracyOf20}</p>
          <Sparkline values={accuracy} className="mt-1" />
        </div>
      </div>
      <ul className="mt-6 flex flex-wrap gap-2">
        {s.results.map((g) => {
          const text = g.outcome ? t.outcomes[g.outcome] : '–'
          const className = cn('flex h-11 w-11 items-center justify-center text-lg font-bold')
          const style = { background: g.outcome === 'win' ? 'var(--series)' : g.outcome === 'loss' ? 'transparent' : 'var(--other)', color: g.outcome === 'loss' ? 'hsl(var(--foreground))' : 'hsl(var(--background))', boxShadow: g.outcome === 'loss' ? 'inset 0 0 0 1px hsl(var(--input))' : undefined }
          const label = `${text} ${t.against(g.opponent)}`
          return <li key={g.id}>{g.done
            ? <Link to={`/games/${g.id}`} title={label} aria-label={label} className={className} style={style}>{text[0]}</Link>
            : <span title={label} aria-label={label} role="img" className={className} style={style}>{text[0]}</span>}</li>
        })}
      </ul>
    </Panel>
  )
}

function Activity({ activity }: { activity: Today['activity'] }) {
  const top = Math.max(...activity.days.map((d) => d.games + d.puzzles), 4)
  const [games, puzzles] = [activity.days.reduce((n, d) => n + d.games, 0), activity.days.reduce((n, d) => n + d.puzzles, 0)]
  return (
    <Panel title={t.today.activity} note={`${t.games(games)} ${t.and} ${t.puzzles(puzzles)}`}>
      <ol className="flex h-36 items-end gap-1.5 sm:gap-2">
        {activity.days.map((d, i) => {
          const total = d.games + d.puzzles
          const date = new Date(d.date + 'T12:00')
          return (
            <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center"
              title={t.pair(date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }), `${t.games(d.games)}, ${t.puzzles(d.puzzles)}`)}>
              <span className={cn('grow-y block', total ? 'hatched border border-[color:var(--ink)]' : 'bg-secondary')} style={{ height: total ? `${Math.max(8, (80 * total) / top)}%` : 6, animationDelay: `${i * 25}ms` }} />
              <span className={cn('text-sm', i === activity.days.length - 1 ? 'font-semibold' : 'text-muted-foreground')}>{date.toLocaleDateString(locale, { weekday: 'narrow' })}</span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function Welcome() {
  return (
    <div className="page max-w-4xl space-y-10">
      <section className="pt-2">
        <Title twice className="sm:!text-6xl">{t.today.welcome}</Title>
        <p className="mt-6 max-w-xl text-xl">
          {t.today.welcomeNote}
        </p>
      </section>
      <div className="grid gap-x-14 gap-y-8 md:grid-cols-2">
        <Panel><ChessComForm /></Panel>
        <Panel><PgnForm /></Panel>
      </div>
      <p className="text-muted-foreground">{t.today.noGame} <Link className="link" to="/play">{t.today.noGamePlay}</Link></p>
    </div>
  )
}
