import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { Check, Lightbulb, X } from 'lucide-react'
import { api, type NextPuzzle } from '@/api'
import { Board } from '@/components/Board'
import { ErrorNote } from '@/components/Feedback'
import { PageSkeleton } from '@/components/ui/kit'
import { Button } from '@/components/ui/button'
import { plural, shortDate } from '@/lib/format'

const play = (fen: string, uci: string) => {
  const c = new Chess(fen)
  c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return c.fen()
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface State {
  fen: string; lastMove: string | null; step: number; phase: 'playing' | 'busy' | 'solved' | 'failed'
  hint: { text: string; square: string } | null; hinted: boolean
  after: { line: string; comment: string | null; advice: string; interval: number; best: string } | null
}

export function PuzzlesPage() {
  const client = useQueryClient()
  const [data, setData] = useState<NextPuzzle | null>(null)
  const [state, setState] = useState<State | null>(null)
  const [error, setError] = useState<unknown>(null)

  const load = useCallback(async (exclude?: number) => {
    setError(null)
    try {
      const next = await api.nextPuzzle(exclude)
      setData(next)
      setState(next.puzzle && { fen: next.puzzle.fen, lastMove: null, step: 0, phase: 'playing', hint: null, hinted: false, after: null })
    } catch (e) { setError(e) }
  }, [])
  useEffect(() => { void load() }, [load])

  if (!data) return error ? <ErrorNote error={error} /> : <PageSkeleton board />
  const { puzzle } = data
  if (!puzzle || !state) return <Empty data={data} />
  const color = puzzle.fen.split(' ')[1] === 'w' ? 'white' : 'black'

  async function finish(success: boolean, hinted: boolean) {
    const [result, solution] = await Promise.all([api.puzzleResult(puzzle!.id, success, hinted), api.puzzleSolution(puzzle!.id)])
    setState((s) => s && {
      ...s, phase: success ? 'solved' : 'failed', hint: null,
      after: { ...solution, interval: result.interval_days, best: solution.moves[0] },
    })
    void client.invalidateQueries({ queryKey: ['today'] })
    void client.invalidateQueries({ queryKey: ['next-puzzle'] })
  }

  async function onMove(uci: string) {
    const current = state!
    const fen = play(current.fen, uci)
    setError(null)
    setState({ ...current, fen, lastMove: uci, phase: 'busy', hint: null })
    try {
      const r = await api.puzzleMove(puzzle!.id, current.step, uci)
      if (!r.correct || r.done) return await finish(r.correct, current.hinted)
      await wait(350)
      setState({ ...current, fen: play(fen, r.reply!), lastMove: r.reply, step: current.step + 1, phase: 'playing', hint: null })
    } catch (e) {
      setError(e)
      setState(current)
    }
  }

  async function showHint() {
    try {
      const hint = await api.puzzleHint(puzzle!.id, state!.step)
      setState((s) => s && { ...s, hint, hinted: true })
    } catch (e) { setError(e) }
  }

  const over = state.phase === 'solved' || state.phase === 'failed'
  const failed = state.phase === 'failed' && state.after
  return (
    <div className="page grid items-start gap-6 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-6rem)))_1fr] lg:gap-10">
      <Board
        fen={failed ? puzzle.fen : state.fen} orientation={color}
        movable={state.phase === 'playing' ? color : null} onMove={onMove}
        lastMove={failed ? null : state.lastMove} highlight={state.hint ? [state.hint.square] : []}
        arrows={failed ? [{ from: state.after!.best.slice(0, 2), to: state.after!.best.slice(2, 4), tone: 'good' }] : []}
      />
      <div className="space-y-5">
        <div>
          <p className="font-semibold text-warning">
            {data.due > 50 ? 'Plus de 50 puzzles' : plural(data.due, 'puzzle')} à travailler{puzzle.is_focus && ' · ton axe de travail'}
          </p>
          <h1 className="mt-1">{color === 'white' ? 'Les blancs jouent' : 'Les noirs jouent'}</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            Le {shortDate(puzzle.played_at)} contre {puzzle.opponent}, tu avais joué {puzzle.played_san}. Trouve mieux
            {puzzle.steps > 1 ? `, en ${puzzle.steps} coups` : ''}.
          </p>
        </div>

        <div aria-live="polite" className="space-y-4">
          {!over && state.step > 0 && <p className="rise font-semibold text-good">Bien vu, continue.</p>}
          {state.hint && <p className="rise rounded-xl bg-secondary px-4 py-3">{state.hint.text}</p>}
          {over && state.after && (
            <section className="panel rise space-y-3 p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-2xl">
                {state.phase === 'solved'
                  ? <><Check className="h-6 w-6 text-good" aria-hidden /> Trouvé</>
                  : <><X className="h-6 w-6 text-destructive" aria-hidden /> Pas cette fois</>}
              </h2>
              <p>Solution : <strong>{state.after.line}</strong></p>
              {state.after.comment && <p>{state.after.comment}</p>}
              <p className="text-muted-foreground">{puzzle.theme_name} : {state.after.advice}</p>
              <p className="text-sm text-muted-foreground">
                {state.after.interval === 0 ? 'Je te le repose dans 10 minutes.' : `Je te le repose dans ${plural(state.after.interval, 'jour')}.`}
              </p>
            </section>
          )}
        </div>
        <ErrorNote error={error} />
        <div className="flex flex-wrap gap-2">
          {over ? (
            <>
              <Button onClick={() => load(puzzle.id)}>Puzzle suivant</Button>
              <Button asChild variant="outline"><Link to={`/games/${puzzle.game_id}?ply=${puzzle.ply}`}>Voir la partie</Link></Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={showHint} disabled={state.phase !== 'playing' || !!state.hint}>
                <Lightbulb className="mr-2 h-4 w-4" aria-hidden /> Un indice
              </Button>
              <Button variant="ghost" onClick={() => finish(false, true).catch(setError)} disabled={state.phase !== 'playing'}>Voir la solution</Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Empty({ data }: { data: NextPuzzle }) {
  return (
    <div className="page max-w-xl space-y-4 py-12">
      <h1>{data.total ? 'Tu es à jour' : 'Pas encore de puzzle'}</h1>
      <p className="text-lg text-muted-foreground">
        {data.total && data.next_due_at
          ? `Prochaine révision le ${new Date(data.next_due_at).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}. Chaque nouvelle partie peut en ajouter.`
          : 'Je les fabrique à partir de tes erreurs. Importe des parties ou joue contre moi pour commencer.'}
      </p>
      <div className="flex gap-2">
        <Button asChild><Link to="/play">Jouer une partie</Link></Button>
        {!data.total && <Button asChild variant="outline"><Link to="/games">Importer des parties</Link></Button>}
      </div>
    </div>
  )
}
