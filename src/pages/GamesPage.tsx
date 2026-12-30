import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RefreshCw, Search } from 'lucide-react'
import { api, type GameFilter, type GameRow } from '@/api'
import { ErrorNote } from '@/components/Feedback'
import { ChessComForm, PgnForm } from '@/components/ImportForms'
import { Button } from '@/components/ui/button'
import { Collapse, PageSkeleton, Panel, Segmented } from '@/components/ui/kit'
import { cadenceNames, decimal, opponentOf, outcomeClass, outcomeText, plural } from '@/lib/format'
import { cn } from '@/lib/utils'

const PAGE = 60
type View = 'all' | 'win' | 'loss' | 'draw' | 'todo'

export function GamesPage() {
  const client = useQueryClient()
  const [limit, setLimit] = useState(PAGE)
  const [view, setView] = useState<View>('all')
  const [search, setSearch] = useState('')
  const q = useDeferredValue(search.trim())
  const filter: GameFilter = { outcome: view === 'todo' ? 'all' : view, todo: view === 'todo', q }
  const { data: games, error, isPlaceholderData } = useQuery({
    queryKey: ['games', limit, filter], queryFn: () => api.games(limit, filter), placeholderData: keepPreviousData,
  })
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const refresh = () => client.invalidateQueries()
  const sync = useMutation({ mutationFn: api.sync, onSuccess: refresh })
  const retry = useMutation({ mutationFn: api.retry, onSuccess: refresh })
  if (error && !games) return <ErrorNote error={error} />
  if (!games || !status) return <PageSkeleton />

  const days: [string, GameRow[]][] = []
  for (const g of games) {
    const day = new Date(g.played_at).toDateString()
    if (days[days.length - 1]?.[0] === day) days[days.length - 1][1].push(g)
    else days.push([day, [g]])
  }
  const empty = games.length === 0 && view === 'all' && !q
  return (
    <div className="page space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>Tes parties</h1>
        {status.username && (
          <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
            <RefreshCw className={cn('mr-2 h-4 w-4', sync.isPending && 'animate-spin')} aria-hidden />
            Récupérer les nouvelles
          </Button>
        )}
      </div>
      {!empty && (
        <div className="flex flex-wrap gap-3">
          <Segmented label="Filtre" className="no-scrollbar max-w-full overflow-x-auto" value={view} onChange={(v) => { setView(v); setLimit(PAGE) }}
            options={[['all', 'Toutes'], ['win', 'Gagnées'], ['loss', 'Perdues'], ['draw', 'Nulles'], ['todo', 'À revoir']]} />
          <label className="relative min-w-[13rem] flex-1 sm:max-w-xs">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE) }} placeholder="Adversaire ou ouverture" aria-label="Chercher un adversaire ou une ouverture"
              className="h-11 w-full rounded-full border border-input bg-transparent pl-11 pr-4 transition-colors duration-200 placeholder:text-muted-foreground hover:border-foreground/40" />
          </label>
        </div>
      )}
      {(sync.error || (sync.data && !sync.data.added) || status.failed > 0) && (
        <div className="space-y-3">
          <ErrorNote error={sync.error} />
          {sync.data && !sync.data.added && <p role="status" className="rise text-muted-foreground">Aucune nouvelle partie sur Chess.com.</p>}
          {status.failed > 0 && (
            <p className="flex flex-wrap items-center gap-3 rounded-xl bg-secondary px-4 py-3">
              {plural(status.failed, 'analyse a échoué', 'analyses ont échoué')}.
              <Button size="sm" variant="outline" onClick={() => retry.mutate()}>Réessayer</Button>
            </p>
          )}
        </div>
      )}

      <div className={cn('space-y-6 transition-opacity duration-200', isPlaceholderData && 'opacity-50')}>
        {days.map(([day, list]) => (
          <section key={day}>
            <h2 className="mb-2 text-base text-muted-foreground">{dayName(day)}</h2>
            <ul className="panel divide-y overflow-hidden">{list.map((g) => <Row key={g.id} game={g} />)}</ul>
          </section>
        ))}
        {!games.length && !empty && <p className="py-8 text-muted-foreground">Aucune partie ne correspond.</p>}
        {games.length >= limit && (
          <div className="text-center"><Button variant="outline" onClick={() => setLimit(limit + PAGE)}>Voir plus de parties</Button></div>
        )}
      </div>

      <Panel>
        <Collapse open={empty} summary={<span className="font-semibold">Importer d'autres parties</span>}>
          <div className="grid gap-8 px-1 pb-1 pt-6 md:grid-cols-2">
            <ChessComForm current={status.username} />
            <PgnForm defaultPlayer={status.username} />
          </div>
        </Collapse>
      </Panel>
    </div>
  )
}

function dayName(day: string) {
  const date = new Date(day)
  const ago = Math.round((new Date(new Date().toDateString()).getTime() - date.getTime()) / 86_400_000)
  if (ago === 0) return "Aujourd'hui"
  if (ago === 1) return 'Hier'
  const text = date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  return text[0].toUpperCase() + text.slice(1)
}

function Row({ game: g }: { game: GameRow }) {
  const accuracy = g.user_color === 'black' ? g.accuracy_black : g.accuracy_white
  const elo = g.user_color === 'black' ? g.white_elo : g.black_elo
  const body = (
    <>
      <span className={cn('w-[4.5rem] shrink-0 font-semibold', outcomeClass(g.outcome))}>{g.outcome ? outcomeText[g.outcome] : g.result}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{opponentOf(g)}{g.user_color && elo && <span className="ml-2 font-normal tabular-nums text-muted-foreground">{elo}</span>}</span>
        <span className="block truncate text-[0.9375rem] text-muted-foreground">
          {[g.time_class && g.time_class in cadenceNames && cadenceNames[g.time_class as keyof typeof cadenceNames], g.opening].filter(Boolean).join(', ')}
        </span>
      </span>
      <span className="shrink-0 text-right">
        {g.status === 'done' && g.user_color ? (
          <>
            <span className="block font-semibold tabular-nums">{accuracy === null ? '–' : `${decimal(accuracy)} %`}</span>
            <span className="block text-[0.9375rem] text-muted-foreground">{plural(g.blunders ?? 0, 'gaffe')}</span>
          </>
        ) : g.status === 'error' ? <span className="text-destructive">Échec</span>
          : g.status === 'done' ? null
            : <span className="text-[0.9375rem] text-muted-foreground">En attente</span>}
      </span>
    </>
  )
  const className = 'flex items-center gap-3 px-4 py-3.5 sm:gap-5 sm:px-6'
  return (
    <li>{g.status === 'done'
      ? <Link to={`/games/${g.id}`} className={cn(className, 'transition-colors duration-200 hover:bg-secondary')}>{body}</Link>
      : <div className={className}>{body}</div>}
    </li>
  )
}
