import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { api, type NextPuzzle } from '@/api'
import { Board } from '@/components/Board'
import { ErrorNote } from '@/components/Feedback'
import { Coach, Title, Underline } from '@/components/pencil'
import { PageSkeleton } from '@/components/ui/kit'
import { Button } from '@/components/ui/button'
import { locale, t } from '@/i18n'
import { moveName, shortDate } from '@/lib/format'
import { useBusy } from '@/lib/version'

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
  useBusy(state?.phase === 'playing' || state?.phase === 'busy')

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
    <div className="page grid items-start gap-x-14 gap-y-5 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-9rem)))_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <div className="lg:col-start-2">
        <p className="flex justify-between gap-4 text-muted-foreground">
          <span>{data.due > 50 ? t.puzzle.many : t.puzzle.due(data.due)}{puzzle.is_focus && `, ${t.puzzle.focus}`}</span>
          <span className="shrink-0">{t.puzzle.diagram(puzzle.id)}</span>
        </p>
        <Title className="mt-3">{color === 'white' ? t.puzzle.whiteToPlay : t.puzzle.blackToPlay}</Title>
        <p className="mt-3 italic text-muted-foreground lg:text-xl">{t.puzzle.context(shortDate(puzzle.played_at), puzzle.opponent, moveName(puzzle.ply, puzzle.played_san))}</p>
      </div>
      <div className="lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <Board
          fen={failed ? puzzle.fen : state.fen} orientation={color}
          movable={state.phase === 'playing' ? color : null} onMove={onMove}
          lastMove={failed ? null : state.lastMove}
          highlight={state.hint ? [state.hint.square] : state.phase === 'solved' && state.lastMove ? [state.lastMove.slice(2, 4)] : []}
          arrows={failed ? [{ from: state.after!.best.slice(0, 2), to: state.after!.best.slice(2, 4), tone: 'good' }] : []}
        />
      </div>
      <div className="space-y-5 lg:col-start-2">
        <div aria-live="polite" className="space-y-4">
          {!over && (state.hint
            ? <Coach className="rise">{state.hint.text}</Coach>
            : state.step > 0 ? <Coach className="rise">{t.puzzle.goOn}</Coach>
              : <Coach>{puzzle.steps > 1 ? t.puzzle.findIn(puzzle.steps) : t.puzzle.find}</Coach>)}
          {over && state.after && (
            <section className="rise space-y-3.5">
              <h2><span className="coach !text-[3rem]"><Underline>{state.phase === 'solved' ? t.puzzle.solved : t.puzzle.failed}</Underline></span></h2>
              <p className="pt-1 text-xl">{t.puzzle.solution} <strong>{state.after.line}</strong></p>
              {state.after.comment && <Coach>{state.after.comment}</Coach>}
              <p>{t.pair(puzzle.theme_name, state.after.advice)}</p>
              <p className="border-t border-foreground/30 pt-3.5 text-muted-foreground">
                {state.after.interval === 0 ? t.puzzle.againSoon : t.puzzle.againIn(state.after.interval)}
              </p>
            </section>
          )}
        </div>
        <ErrorNote error={error} />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-foreground/80 pt-5 lg:border-0 lg:pt-1">
          {over ? (
            <>
              <Button size="lg" className="max-sm:w-full" onClick={() => load(puzzle.id)}>{t.puzzle.next}</Button>
              <Button asChild variant="outline"><Link to={`/games/${puzzle.game_id}?ply=${puzzle.ply}`}>{t.puzzle.seeGame}</Link></Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={showHint} disabled={state.phase !== 'playing' || !!state.hint}>
                {t.puzzle.hint}
              </Button>
              <Button variant="ghost" onClick={() => finish(false, true).catch(setError)} disabled={state.phase !== 'playing'}>{t.puzzle.seeSolution}</Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function Empty({ data }: { data: NextPuzzle }) {
  return (
    <div className="page max-w-xl space-y-6 py-6 lg:py-12">
      <Title twice>{data.total ? t.puzzle.upToDate : t.puzzle.none}</Title>
      <p className="text-xl">
        {data.total && data.next_due_at
          ? t.puzzle.nextReview(new Date(data.next_due_at).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }))
          : t.puzzle.noneNote}
      </p>
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link to="/play">{t.puzzle.play}</Link></Button>
        {!data.total && <Button asChild variant="outline"><Link to="/games">{t.puzzle.import}</Link></Button>}
      </div>
    </div>
  )
}
