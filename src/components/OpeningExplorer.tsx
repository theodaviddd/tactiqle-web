import { useState } from 'react'
import { Link } from 'react-router-dom'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { RotateCcw, Undo2 } from 'lucide-react'
import { api, type Cadence, type Color, type Period } from '@/api'
import { Board } from '@/components/Board'
import { Legend, OutcomeBar } from '@/components/charts'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { Panel, Segmented } from '@/components/ui/kit'
import { plural } from '@/lib/format'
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
    <Panel title="Explorateur" note="Tous les coups joués dans tes parties, et ce qu'ils t'ont rapporté. Clique sur un coup, ou joue‑le sur l'échiquier."
      action={<Segmented label="Couleur" value={color} options={[['white', 'Blancs'], ['black', 'Noirs']]} onChange={(c) => { setColor(c); setLine([]) }} />}>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,24rem)_1fr] lg:gap-8">
        <div>
          <Board fen={data.fen} orientation={color} movable={turn} onMove={play} lastMove={last?.uci} />
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="outline" disabled={!line.length} onClick={() => setLine(line.slice(0, -1))}><Undo2 className="mr-2 h-4 w-4" aria-hidden />Reculer</Button>
            <Button size="sm" variant="ghost" disabled={!line.length} onClick={() => setLine([])}><RotateCcw className="mr-2 h-4 w-4" aria-hidden />Début</Button>
          </div>
        </div>
        <div className="min-w-0">
          <p className="flex min-h-[2rem] flex-wrap items-center gap-x-1 gap-y-1">
            {data.line.length === 0 && <span className="text-muted-foreground">Position de départ</span>}
            {data.line.map((m, i) => (
              <button key={i} onClick={() => setLine(data.line.slice(0, i + 1).map((x) => x.san))}
                className={cn('rounded-lg px-1.5 py-1 font-semibold transition-colors hover:bg-secondary', i === data.line.length - 1 && 'bg-secondary')}>
                {i % 2 === 0 && <span className="font-normal text-muted-foreground">{i / 2 + 1}. </span>}{m.label}
              </button>
            ))}
          </p>
          <p className="mt-2 text-lg">
            {data.name && <strong>{data.name}. </strong>}{plural(data.games, 'partie')}{data.score !== null && <>, <strong>{data.score} %</strong> des points</>}
          </p>
          <div className="mt-4"><Legend items={[{ name: 'Gagnées', color: 'var(--win)' }, { name: 'Nulles', color: 'var(--draw)' }, { name: 'Perdues', color: 'var(--critical)' }]} /></div>
          <p className="mt-5 font-semibold">{data.your_turn ? 'Tes coups' : 'Leurs réponses'}</p>
          {data.moves.length ? (
            <ul key={data.fen} className="mt-1">
              {data.moves.map((m, i) => (
                <li key={m.san} className="appear" style={{ animationDelay: `${i * 25}ms` }}>
                  <button onClick={() => setLine([...data.line.map((x) => x.san), m.san])}
                    onPointerEnter={() => void client.prefetchQuery(query([...data.line.map((x) => x.san), m.san]))}
                    className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[3.25rem_3.5rem_1fr_3rem] items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors duration-200 hover:bg-secondary">
                    <span className="font-semibold">{m.label}</span>
                    <span className="text-sm tabular-nums text-muted-foreground">{Math.round((100 * m.games) / ahead)} %<span className="block text-xs">{m.games} p.</span></span>
                    <OutcomeBar wins={m.wins} draws={m.draws} losses={m.losses} />
                    <span className="text-right font-semibold tabular-nums">{m.score} %</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="mt-1 text-muted-foreground">Tu n'as jamais été plus loin dans cette ligne.</p>}
          {data.line.length > 0 && data.recent.length > 0 && (
            <p className="mt-5 text-muted-foreground">Dernières parties : {data.recent.map((g, i) => (
              <span key={g.id}>{i > 0 && ', '}<Link className="link" to={`/games/${g.id}?ply=${data.line.length}`}>{g.opponent}</Link></span>
            ))}</p>
          )}
        </div>
      </div>
    </Panel>
  )
}
