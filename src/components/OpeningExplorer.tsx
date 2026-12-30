import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { api, type Cadence, type Color, type Period } from '@/api'
import { Board } from '@/components/Board'
import { Legend, OutcomeBar } from '@/components/charts'
import { ErrorNote } from '@/components/Feedback'
import { Coach } from '@/components/pencil'
import { Button } from '@/components/ui/button'
import { Panel, Segmented } from '@/components/ui/kit'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

/** Parcourt tes propres parties coup par coup. */
export function OpeningExplorer({ color, setColor, period, cadence }: { color: Color; setColor: (c: Color) => void; period: Period; cadence: Cadence }) {
  const client = useQueryClient()
  const [line, setLine] = useState<string[]>([])
  const query = (l: string[]) => ({ queryKey: ['openings', color, l.join(' '), period, cadence], queryFn: () => api.openings(color, l, period, cadence), staleTime: 60_000 })
  const { data, error } = useQuery({ ...query(line), placeholderData: keepPreviousData })
  if (error && !data) return <ErrorNote error={error} />
  if (!data) return <div className="skeleton h-96" />

  const turn: Color = data.fen.split(' ')[1] === 'w' ? 'white' : 'black'
  const play = (uci: string) => {
    const c = new Chess(data.fen)
    const move = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    setLine([...data.line.map((m) => m.san), move.san])
  }
  const last = data.line[data.line.length - 1]
  const ahead = data.moves.reduce((n, m) => n + m.games, 0) || 1
  return (
    <Panel title={t.explorer.title} note={t.explorer.note}
      action={<Segmented label={t.explorer.color} value={color} options={[['white', t.white], ['black', t.black]]} onChange={(c) => { setColor(c); setLine([]) }} />}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,25rem)_minmax(0,1fr)] lg:gap-14">
        <div>
          <Board fen={data.fen} orientation={color} movable={turn} onMove={play} lastMove={last?.uci} />
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" disabled={!line.length} onClick={() => setLine(line.slice(0, -1))}>{t.explorer.back}</Button>
            <Button size="sm" variant="ghost" disabled={!line.length} onClick={() => setLine([])}>{t.explorer.start}</Button>
          </div>
        </div>
        <div className="min-w-0">
          <p className="flex min-h-[2rem] flex-wrap items-center gap-x-1 gap-y-1">
            {data.line.length === 0 && <span className="text-muted-foreground">{t.explorer.startPosition}</span>}
            {data.line.map((m, i) => (
              <button key={i} onClick={() => setLine(data.line.slice(0, i + 1).map((x) => x.san))}
                className={cn('min-h-[2.75rem] px-1.5 text-xl transition-colors hover:bg-secondary', i === data.line.length - 1 && 'font-bold underline decoration-[color:var(--pencil)] decoration-[3px] underline-offset-[6px]')}>
                {i % 2 === 0 && <span className="font-normal text-muted-foreground">{i / 2 + 1}.\u00a0</span>}{m.label}
              </button>
            ))}
          </p>
          <p className="mt-2 text-xl">
            {data.name && <strong>{data.name}. </strong>}{t.games(data.games)}{data.score !== null && <>, <strong>{t.percent(data.score)}</strong> {t.explorer.ofPoints}</>}
          </p>
          <div className="mt-4"><Legend items={[{ name: t.explorer.won, color: 'var(--win)' }, { name: t.explorer.drawn, color: 'var(--draw)' }, { name: t.explorer.lost, color: 'var(--critical)' }]} /></div>
          <p className="mt-6 text-xl font-bold">{data.your_turn ? t.explorer.yourMoves : t.explorer.theirMoves}</p>
          {data.moves.length ? (
            <ul key={data.fen} className="mt-2 border-t border-foreground/80">
              {data.moves.map((m, i) => (
                <li key={m.san} className="appear border-b border-foreground/20" style={{ animationDelay: `${i * 25}ms` }}>
                  <button onClick={() => setLine([...data.line.map((x) => x.san), m.san])}
                    onPointerEnter={() => void client.prefetchQuery(query([...data.line.map((x) => x.san), m.san]))}
                    className="grid w-full grid-cols-[3.25rem_3.5rem_1fr_3.25rem] items-center gap-3 py-2 text-left transition-colors duration-200 hover:bg-secondary">
                    <span className="text-xl font-bold">{m.label}</span>
                    <span className="text-base tabular-nums text-muted-foreground">{t.percent(Math.round((100 * m.games) / ahead))}<span className="block text-sm">{t.explorer.games(m.games)}</span></span>
                    <OutcomeBar wins={m.wins} draws={m.draws} losses={m.losses} />
                    <span className="text-right font-bold tabular-nums">{t.percent(m.score)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <Coach className="mt-3">{t.explorer.end}</Coach>}
          {data.line.length > 0 && data.recent.length > 0 && (
            <p className="mt-5 text-muted-foreground">{t.explorer.recent} {data.recent.map((g, i) => (
              <span key={g.id}>{i > 0 && ', '}<Link className="link" to={`/games/${g.id}?ply=${data.line.length}`}>{g.opponent}</Link></span>
            ))}</p>
          )}
        </div>
      </div>
    </Panel>
  )
}
