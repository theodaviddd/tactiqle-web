import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check } from 'lucide-react'
import { api, type Session, type Today } from '@/api'
import { Board } from '@/components/Board'
import { Sparkline } from '@/components/charts'
import { FocusCard } from '@/components/FocusCard'
import { ErrorNote } from '@/components/Feedback'
import { ChessComForm, PgnForm } from '@/components/ImportForms'
import { InsightCard } from '@/components/InsightCard'
import { Button } from '@/components/ui/button'
import { PageSkeleton, Panel } from '@/components/ui/kit'
import { decimal, opponentOf, outcomeText, plural, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'

const DAILY_PUZZLES = 10

export function TodayPage() {
  const { data, error } = useQuery({ queryKey: ['today'], queryFn: api.today })
  if (error) return <ErrorNote error={error} />
  if (!data) return <PageSkeleton />
  if (data.total_games === 0) return <Welcome />

  return (
    <div className="page space-y-5 sm:space-y-6">
      <Hero today={data} />
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <Plan today={data} />
        {data.focus ? <FocusCard focus={data.focus} /> : (
          <Panel title="J'apprends à te connaître" note={data.analyzed < data.min_games
            ? `Il me faut ${data.min_games} parties analysées pour choisir ton premier axe de travail. J'en ai ${data.analyzed}.`
            : 'Je choisirai ton axe de travail dès que tes 30 dernières parties seront analysées.'} />
        )}
      </div>
      {data.insights.length > 0 && (
        <section>
          <div className="mb-4 mt-4 flex flex-wrap items-baseline justify-between gap-3">
            <h2 className="text-2xl">Ce que je remarque</h2>
            <Link to="/insights" className="link font-semibold">Voir les {data.insight_count} constats</Link>
          </div>
          <div className="grid gap-5 sm:gap-6 md:grid-cols-2">{data.insights.map((i) => <InsightCard key={i.title} insight={i} />)}</div>
        </section>
      )}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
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
  if (!data && !error) return <div className="skeleton h-[27.5rem] !rounded-3xl" />
  return (
    <section className="field grid items-center gap-6 overflow-hidden rounded-3xl p-6 sm:grid-cols-[1fr_minmax(0,20rem)] sm:gap-10 sm:p-9 lg:grid-cols-[1fr_minmax(0,23rem)]">
      <div>
        {today.activity.streak > 1 && <p className="font-semibold text-mandarin">{today.activity.streak} jours d'affilée</p>}
        <h1 className="mt-1 sm:text-5xl sm:leading-[1.05]">
          {puzzle ? `${puzzle.played_san} n'était pas le bon coup. Tu trouves mieux ?` : 'À jour. On joue une partie ?'}
        </h1>
        <p className="mt-4 max-w-md text-lg" style={{ color: 'var(--field-muted)' }}>
          {puzzle ? `Ta partie du ${shortDate(puzzle.played_at)} contre ${puzzle.opponent}. ${color === 'white' ? 'Les blancs jouent.' : 'Les noirs jouent.'}`
            : 'Je m’adapte à ton niveau et je te préviens avant une grosse erreur.'}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild variant="accent" size="lg"><Link to={to}>{puzzle ? 'Résoudre' : 'Jouer contre moi'}</Link></Button>
          {puzzle && <Button asChild size="lg" variant="ghost" className="bg-white/10 hover:bg-white/20 hover:text-white"><Link to="/play">{today.live_game_id ? 'Reprendre ma partie' : 'Jouer une partie'}</Link></Button>}
        </div>
      </div>
      <Link to={to} tabIndex={-1} aria-hidden className="block transition-transform duration-500 ease-smooth hover:scale-[1.015]">
        <Board fen={puzzle?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'} orientation={color} />
      </Link>
    </section>
  )
}

function Plan({ today }: { today: Today }) {
  const target = Math.min(DAILY_PUZZLES, today.puzzles_done_today + today.puzzles_due)
  const solved = Math.min(target, today.puzzles_done_today)
  const steps = [
    target > 0 && {
      done: solved >= target, to: '/puzzles', share: solved / target,
      title: solved >= target ? 'Puzzles du jour terminés' : `Résous ${plural(target - solved, 'puzzle')}`,
      text: 'Des positions de tes propres parties, là où tu t’es trompé.',
    },
    today.review && {
      done: false, to: `/games/${today.review.id}`, share: 0,
      title: `Revois ta partie contre ${opponentOf(today.review)}`,
      text: `${today.review.outcome === 'loss' ? 'Une défaite' : 'Une partie'} du ${shortDate(today.review.played_at)}, pas encore revue.`,
    },
    {
      done: false, to: '/play', share: 0,
      title: today.live_game_id ? 'Reprends ta partie contre moi' : 'Joue une partie contre moi',
      text: today.focus ? `Je surveille surtout ton axe : ${today.focus.name.toLowerCase()}.` : 'Je te conseille à chaque coup, à ton niveau.',
    },
  ].filter((s): s is Exclude<typeof s, false | null> => Boolean(s))

  return (
    <Panel title="Au programme aujourd'hui">
      <ol className="-mx-3 -mb-2">
        {steps.map((step) => (
          <li key={step.to}>
            <Link to={step.to} className="group flex items-center gap-4 rounded-xl p-3 transition-colors duration-200 hover:bg-secondary">
              <Ring share={step.share} done={step.done} />
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{step.title}</span>
                <span className="block text-[0.9375rem] text-muted-foreground">{step.text}</span>
              </span>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-300 ease-smooth group-hover:translate-x-1 group-hover:text-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

function Ring({ share, done }: { share: number; done: boolean }) {
  if (done) return <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-5 w-5" aria-label="Fait" /></span>
  return (
    <svg viewBox="0 0 36 36" className="h-9 w-9 shrink-0 -rotate-90" aria-hidden>
      <circle cx={18} cy={18} r={15.5} fill="none" strokeWidth={3.5} className="stroke-input" />
      {share > 0 && <circle cx={18} cy={18} r={15.5} fill="none" strokeWidth={3.5} stroke="var(--mandarin)" pathLength={1} strokeDasharray={`${share} 1`} strokeLinecap="round" />}
    </svg>
  )
}

function LastSession({ session: s, accuracy }: { session: Session; accuracy: number[] }) {
  const change = s.change ?? 0
  return (
    <Panel title="Ta dernière session" note={`${shortDate(s.at)}, ${plural(s.games, 'partie')}`}>
      <div className="flex flex-wrap items-end gap-x-10 gap-y-5">
        <div>
          <p className="text-[0.9375rem] text-muted-foreground">Classement</p>
          <p className="display text-4xl font-semibold tabular-nums">{s.rating ?? '–'}
            {change !== 0 && <span className={cn('ml-2 text-lg', change > 0 ? 'text-good' : 'text-destructive')}>{change > 0 ? '+' : '−'}{Math.abs(change)}</span>}
          </p>
        </div>
        <div>
          <p className="text-[0.9375rem] text-muted-foreground">Précision</p>
          <p className="display text-4xl font-semibold tabular-nums">{s.accuracy === null ? '–' : decimal(s.accuracy)}</p>
        </div>
        <div className="min-w-[9rem] flex-1">
          <p className="text-[0.9375rem] text-muted-foreground">Précision, 20 dernières parties</p>
          <Sparkline values={accuracy} className="mt-1" />
        </div>
      </div>
      <ul className="mt-6 flex flex-wrap gap-2">
        {s.results.map((g) => {
          const text = g.outcome ? outcomeText[g.outcome] : '–'
          const className = cn('flex h-9 w-9 items-center justify-center rounded-full text-sm font-semibold text-white transition-transform duration-200', g.done && 'hover:scale-110')
          const style = { background: g.outcome === 'win' ? 'var(--series)' : g.outcome === 'loss' ? 'var(--critical)' : 'hsl(var(--muted-foreground))' }
          const label = `${text} contre ${g.opponent}`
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
    <Panel title="Tes 14 derniers jours" note={`${plural(games, 'partie')} et ${plural(puzzles, 'puzzle')}`}>
      <ol className="flex h-36 items-end gap-1.5 sm:gap-2">
        {activity.days.map((d, i) => {
          const total = d.games + d.puzzles
          const date = new Date(d.date + 'T12:00')
          return (
            <li key={d.date} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2 text-center"
              title={`${date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} : ${plural(d.games, 'partie')}, ${plural(d.puzzles, 'puzzle')}`}>
              <span className={cn('grow-y block rounded-md', !total && 'bg-secondary')} style={{ height: total ? `${Math.max(8, (80 * total) / top)}%` : 6, animationDelay: `${i * 25}ms`, ...(total && { background: 'var(--series)' }) }} />
              <span className={cn('text-xs', i === activity.days.length - 1 ? 'font-bold' : 'text-muted-foreground')}>{date.toLocaleDateString('fr-FR', { weekday: 'narrow' })}</span>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function Welcome() {
  return (
    <div className="page mx-auto max-w-4xl space-y-6">
      <section className="field rounded-3xl p-7 sm:p-10">
        <h1 className="sm:text-5xl sm:leading-[1.05]">Montre-moi comment tu joues</h1>
        <p className="mt-4 max-w-xl text-lg" style={{ color: 'var(--field-muted)' }}>
          J'analyse tes parties, je repère les erreurs qui reviennent, et je te fais travailler dessus jusqu'à ce qu'elles disparaissent.
        </p>
      </section>
      <div className="grid gap-6 md:grid-cols-2">
        <Panel><ChessComForm /></Panel>
        <Panel><PgnForm /></Panel>
      </div>
      <p className="text-muted-foreground">Pas de partie sous la main ? <Link className="link" to="/play">Joue contre moi</Link></p>
    </div>
  )
}
