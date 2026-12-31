import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { api, type GameFilter, type GameRow } from '@/api'
import { ErrorNote } from '@/components/Feedback'
import { ChessComForm, PgnForm } from '@/components/ImportForms'
import { Title } from '@/components/pencil'
import { Button } from '@/components/ui/button'
import { Collapse, PageSkeleton, Panel, Segmented } from '@/components/ui/kit'
import { locale, t } from '@/i18n'
import { decimal, opponentOf, outcomeClass } from '@/lib/format'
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
        <Title>{t.library.title}</Title>
        {status.username && (
          <Button variant="outline" onClick={() => sync.mutate()} disabled={sync.isPending}>
            {sync.isPending ? t.imports.importing : t.library.sync}
          </Button>
        )}
      </div>
      {!empty && (
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <Segmented label={t.library.filter} value={view} onChange={(v) => { setView(v); setLimit(PAGE) }}
            options={[['all', t.library.all], ['win', t.library.won], ['loss', t.library.lost], ['draw', t.library.drawn], ['todo', t.library.todo]]} />
          <label className="relative min-w-[13rem] flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setLimit(PAGE) }} placeholder={t.library.search} aria-label={t.library.searchLabel}
              className="h-12 w-full border border-input bg-transparent pl-10 pr-3 text-[1.0625rem] transition-colors duration-200 placeholder:text-muted-foreground hover:border-foreground/40" />
          </label>
        </div>
      )}
      {(sync.error || (sync.data && !sync.data.added) || status.failed > 0) && (
        <div className="space-y-3">
          <ErrorNote error={sync.error} />
          {sync.data && !sync.data.added && <p role="status" className="rise text-muted-foreground">{t.library.nothingNew}</p>}
          {status.failed > 0 && (
            <p className="flex flex-wrap items-center gap-3 border-y border-foreground/30 py-3">
              {t.library.failed(status.failed)}
              <Button size="sm" variant="outline" onClick={() => retry.mutate()}>{t.library.retry}</Button>
            </p>
          )}
        </div>
      )}

      {status.analysis_limit !== null && games.some((g) => g.too_old) && <p className="text-muted-foreground">{t.library.recentOnly(status.analysis_limit)}</p>}

      <div className={cn('space-y-9 transition-opacity duration-200', isPlaceholderData && 'opacity-50')}>
        {days.map(([day, list]) => (
          <section key={day}>
            <h2 className="mb-1 !text-xl">{dayName(day)}</h2>
            <ul className="divide-y divide-foreground/20 border-t border-foreground/80">{list.map((g) => <Row key={g.id} game={g} />)}</ul>
          </section>
        ))}
        {!games.length && !empty && <p className="py-8 text-muted-foreground">{t.library.noMatch}</p>}
        {games.length >= limit && (
          <div className="text-center"><Button variant="outline" onClick={() => setLimit(limit + PAGE)}>{t.library.more}</Button></div>
        )}
      </div>

      <Panel>
        <Collapse open={empty} summary={<span className="flex min-h-[2.75rem] items-center text-xl font-bold">{t.library.importMore}</span>}>
          <div className="grid gap-x-14 gap-y-8 px-1 pb-1 pt-4 md:grid-cols-2">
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
  if (ago === 0) return t.library.today
  if (ago === 1) return t.library.yesterday
  const text = date.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  return text[0].toUpperCase() + text.slice(1)
}

function Row({ game: g }: { game: GameRow }) {
  const accuracy = g.user_color === 'black' ? g.accuracy_black : g.accuracy_white
  const elo = g.user_color === 'black' ? g.white_elo : g.black_elo
  const body = (
    <>
      <span className={cn('w-[4.75rem] shrink-0 italic', outcomeClass(g.outcome))}>{g.outcome ? t.outcomes[g.outcome] : g.result}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xl font-bold">{opponentOf(g)}{g.user_color && elo && <span className="ml-2 text-base font-normal tabular-nums text-muted-foreground">{elo}</span>}</span>
        <span className="line-clamp-2 text-base leading-snug text-muted-foreground">
          {[g.time_class && g.time_class in t.cadences && t.cadences[g.time_class as keyof typeof t.cadences], g.opening].filter(Boolean).join(', ')}
        </span>
      </span>
      <span className="shrink-0 text-right">
        {g.status === 'done' && g.user_color ? (
          <>
            <span className="block text-xl tabular-nums">{accuracy === null ? '–' : t.percent(decimal(accuracy))}</span>
            <span className={cn('block text-base', g.blunders ? 'text-warning' : 'text-muted-foreground')}>{t.blunders(g.blunders ?? 0)}</span>
          </>
        ) : g.status === 'error' ? <span className="text-destructive">{t.library.error}</span>
          : g.status === 'done' ? null
            : <span className="italic text-muted-foreground">{g.too_old ? t.library.notAnalysed : t.library.waiting}</span>}
      </span>
    </>
  )
  const className = 'flex items-center gap-3 py-3.5 sm:gap-6'
  return (
    <li>{g.status === 'done'
      ? <Link to={`/games/${g.id}`} className={cn(className, 'transition-colors duration-200 hover:bg-secondary')}>{body}</Link>
      : <div className={className}>{body}</div>}
    </li>
  )
}
