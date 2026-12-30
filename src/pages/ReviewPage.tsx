import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { api, type Color, type GameReport, type GameSummary, type MoveRow } from '@/api'
import { Board } from '@/components/Board'
import { Legend } from '@/components/charts'
import { ErrorNote } from '@/components/Feedback'
import { Button } from '@/components/ui/button'
import { PageSkeleton, Panel, Segmented } from '@/components/ui/kit'
import { t } from '@/i18n'
import { decimal, evalText, labels, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'

export function ReviewPage() {
  const id = Number(useParams().id)
  const { data: game, error } = useQuery({
    queryKey: ['game', id], queryFn: () => api.game(id), retry: false,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? 4000 : false),
  })
  if (error) return <ErrorNote error={error} />
  if (!game) return <PageSkeleton board />
  if (game.status !== 'done') return <Panel title={`${game.white} – ${game.black}`} note={game.status === 'error' ? t.review.failed : t.review.pending} />
  return <Review key={game.id} game={game} />
}

const isError = (m: MoveRow) => m.label === 'mistake' || m.label === 'blunder'

function Review({ game }: { game: GameReport }) {
  const client = useQueryClient()
  const { moves, report } = game
  const [params] = useSearchParams()
  const [ply, setPly] = useState(() => Math.max(0, Math.min(Number(params.get('ply')) || 0, moves.length)))
  const [playing, setPlaying] = useState(false)
  const [tab, setTab] = useState<'summary' | 'moves'>(ply ? 'moves' : 'summary')
  const mine = useMemo(() => moves.filter((m) => isError(m) && (!game.user_color || m.color === game.user_color)), [moves, game.user_color])
  const move = ply > 0 ? moves[ply - 1] : null
  const me = game.user_color ?? 'white'
  const go = (n: number) => { setPlaying(false); setPly(Math.max(0, Math.min(moves.length, n))) }

  useEffect(() => { void api.reviewed(game.id).then(() => client.invalidateQueries({ queryKey: ['today'] })) }, [game.id, client])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1))
      else if (e.key === 'ArrowRight') setPly((p) => Math.min(moves.length, p + 1))
      else return
      setPlaying(false)
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moves.length])
  useEffect(() => {
    if (!playing) return
    if (ply >= moves.length) { setPlaying(false); return }
    // On s'attarde sur les erreurs.
    const timer = setTimeout(() => setPly(ply + 1), move && isError(move) ? 2600 : 850)
    return () => clearTimeout(timer)
  }, [playing, ply, moves.length, move])

  const lastFen = useMemo(() => {
    const last = moves[moves.length - 1]
    const c = new Chess(last.fen_before)
    c.move({ from: last.uci.slice(0, 2), to: last.uci.slice(2, 4), promotion: last.uci[4] })
    return c.fen()
  }, [moves])
  const fen = ply < moves.length ? moves[ply].fen_before : lastFen
  const arrows = move && move.comment && move.best_uci
    ? [{ from: move.best_uci.slice(0, 2), to: move.best_uci.slice(2, 4), tone: 'good' as const }] : []
  const next = mine.find((m) => m.ply > ply)
  const control = 'text-muted-foreground hover:text-foreground'

  return (
    <div className="page space-y-6">
      <header>
        <h1 className="break-words">{game.white} – {game.black}</h1>
        <p className="mt-2 text-muted-foreground">
          {[game.outcome ? t.outcomes[game.outcome] : game.result, shortDate(game.played_at), game.opening].filter(Boolean).join(', ')}
          {game.url && <>. <a className="link" href={game.url} target="_blank" rel="noreferrer">{t.review.onChessCom}</a></>}
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-15rem)))_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-8 xl:gap-x-10">
        <div>
          <div className="flex gap-2.5">
            <EvalBar win={move ? move.win : 50} text={move ? evalText(move.cp, move.mate) : decimal(0)} bottom={me} />
            <div className="min-w-0 flex-1"><Board fen={fen} orientation={me} lastMove={move?.uci} arrows={arrows} /></div>
          </div>
          <div className="mt-3 flex items-center justify-center gap-1">
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.first} onClick={() => go(0)}><ChevronFirst className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.previous} onClick={() => go(ply - 1)}><ChevronLeft className="h-6 w-6" /></Button>
            <Button size="icon" aria-label={playing ? t.review.pause : t.review.play} onClick={() => { if (!playing && ply >= moves.length) setPly(0); setPlaying(!playing) }}>
              {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
            </Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.next} onClick={() => go(ply + 1)}><ChevronRight className="h-6 w-6" /></Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.last} onClick={() => go(moves.length)}><ChevronLast className="h-5 w-5" /></Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {move && (
            <section className="panel min-h-[9.5rem] p-5 sm:p-6" aria-live={playing ? 'off' : 'polite'}>
              <div key={ply} className="appear"><MoveComment move={move} /></div>
            </section>
          )}
          {next && <Button className="self-start" variant={move ? 'outline' : 'default'} onClick={() => go(next.ply)}>{move && isError(move) ? t.review.nextError : t.review.goToError}</Button>}
          <Segmented label={t.review.view} className="w-fit" value={tab} onChange={setTab} options={[['summary', t.review.summary], ['moves', t.review.moves]]} />
          <div key={tab} className="appear">
            {tab === 'summary' && report ? <Summary report={report} me={me} known={!!game.user_color} names={game} errors={mine.length} ply={ply} onPick={go} />
              : <MoveList moves={moves} ply={ply} onPick={go} />}
          </div>
        </div>
        <Panel className="lg:col-start-1 lg:row-start-2" title={t.review.film}>
          <GameChart moves={moves} errors={mine} me={me} known={!!game.user_color} ply={ply} onPick={go} />
        </Panel>
      </div>
    </div>
  )
}

/** Chances de gain, du point de vue des blancs : la partie claire est la leur. */
function EvalBar({ win, text, bottom }: { win: number; text: string; bottom: Color }) {
  const white = Math.max(3, Math.min(97, win))
  return (
    <div className={cn('flex w-3.5 shrink-0 overflow-hidden rounded-full bg-[#17323a] ring-1 ring-border sm:w-4', bottom === 'white' ? 'flex-col-reverse' : 'flex-col')}
      role="img" aria-label={t.review.evalBar(t.percent(Math.round(win)), text)} title={text}>
      <span className="block w-full bg-[#f4f8f8] transition-[height] duration-500 ease-smooth" style={{ height: `${white}%` }} />
    </div>
  )
}

function Summary({ report, me, known, names, errors, ply, onPick }: {
  report: GameSummary; me: Color; known: boolean; names: GameReport; errors: number; ply: number; onPick: (p: number) => void
}) {
  const other: Color = me === 'white' ? 'black' : 'white'
  const [left, right] = [report.sides[me], report.sides[other]]
  const lines = [
    [t.review.best, left.labels.best, right.labels.best], [t.review.inaccuracies, left.labels.inaccuracy, right.labels.inaccuracy],
    [t.review.mistakes, left.labels.mistake, right.labels.mistake], [t.review.blunders, left.labels.blunder, right.labels.blunder],
    ...(['opening', 'middlegame', 'endgame'] as const).filter((p) => left.phases[p] !== null || right.phases[p] !== null)
      .map((p) => [t.phases[p], ...[left, right].map((side) => { const value = side.phases[p]; return value === null ? '–' : t.percent(value) })]),
    ...(left.spent !== null && right.spent !== null ? [[t.review.time, `${decimal(left.spent)} s`, `${decimal(right.spent)} s`]] : []),
  ] as [string, React.ReactNode, React.ReactNode][]
  return (
    <div className="space-y-5">
      <section className="panel p-5 sm:p-6">
        {report.story.length > 0
          ? <p className="text-lg leading-relaxed">{report.story.join(' ')}</p>
          : <p className="text-lg">{errors ? t.review.toReview(errors) : t.review.clean}</p>}
        {report.moments.length > 0 && (
          <>
            <h2 className="mt-5 text-base">{t.review.keyMoments}</h2>
            <ul className="mt-2 grid grid-cols-2 gap-2">
              {report.moments.map((m) => (
                <li key={m.ply}>
                  <button onClick={() => onPick(m.ply)} aria-current={m.ply === ply || undefined}
                    className={cn('h-full w-full rounded-xl px-3 py-2 text-left transition duration-200 active:scale-[0.97]', m.ply === ply ? 'bg-primary text-primary-foreground' : 'bg-secondary hover:bg-accent')}>
                    <span className="block font-semibold">{m.text}{labels[m.label].mark}</span>
                    <span className={cn('block text-sm', m.ply !== ply && 'text-muted-foreground')}>{known ? (m.color === me ? t.you : t.review.opponent) : m.color === 'white' ? t.white : t.black}, −{t.percent(m.drop)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {report.lesson && known && (
          <p className="mt-5 border-t pt-4"><strong>{t.review.lesson(report.lesson.name.toLowerCase())} </strong>{report.lesson.advice}</p>
        )}
      </section>
      <section className="panel p-5 sm:p-6">
        <table className="w-full table-fixed text-center">
          <thead>
            <tr>
              <th className="pb-3 align-bottom font-semibold"><span className="block truncate">{known ? t.you : names[me]}</span></th>
              <th className="w-[42%] pb-3 align-bottom text-sm font-normal text-muted-foreground">{t.review.accuracy}</th>
              <th className="pb-3 align-bottom font-semibold"><span className="block truncate">{names[other]}</span></th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr className="display text-3xl font-semibold"><td className="pb-3">{left.accuracy === null ? '–' : decimal(left.accuracy)}</td><td /><td className="pb-3">{right.accuracy === null ? '–' : decimal(right.accuracy)}</td></tr>
            {lines.map(([name, a, b]) => (
              <tr key={name} className="border-t"><td className="py-2 font-semibold">{a}</td><td className="text-[0.9375rem] text-muted-foreground">{name}</td><td className="font-semibold">{b}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}

function MoveComment({ move }: { move: MoveRow }) {
  const label = labels[move.label]
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2>
          {Math.ceil(move.ply / 2)}{move.color === 'white' ? '.' : '...'} {move.san}{' '}
          <span className={cn('ml-1 text-base font-semibold', label.className)}>{label.text}</span>
        </h2>
        <span className="font-semibold tabular-nums text-muted-foreground">{evalText(move.cp, move.mate)}</span>
      </div>
      {move.comment
        ? <p className="mt-2">{move.comment}</p>
        : <p className="mt-2 text-muted-foreground">{move.label === 'good' && move.best_san ? t.review.slightlyBetter(move.best_san) : t.review.fine}</p>}
      {move.comment && (
        <dl className="mt-3 space-y-1 text-[0.9375rem]">
          {move.best_line && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">{t.review.toPlay}</dt><dd className="min-w-0">{move.best_line}</dd></div>}
          {move.refutation && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">{t.review.line}</dt><dd className="min-w-0">{move.refutation}</dd></div>}
        </dl>
      )}
    </>
  )
}

function MoveList({ moves, ply, onPick }: { moves: MoveRow[]; ply: number; onPick: (p: number) => void }) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const active = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (active && list.current) list.current.scrollTo({ top: active.offsetTop - list.current.clientHeight / 2, behavior: 'smooth' })
  }, [ply])
  const rows: MoveRow[][] = []
  for (const m of moves) {
    if (m.color === 'white' || !rows.length) rows.push([m])
    else rows[rows.length - 1].push(m)
  }
  return (
    <ol ref={list} className="panel relative max-h-[26rem] overflow-y-auto p-3">
      {rows.map((row) => (
        <li key={row[0].ply} className="grid grid-cols-[2.5rem_1fr_1fr] items-center">
          <span className="text-right text-sm tabular-nums text-muted-foreground">{Math.ceil(row[0].ply / 2)}.&nbsp;</span>
          {row.map((m) => (
            <button key={m.ply} onClick={() => onPick(m.ply)} aria-current={m.ply === ply || undefined}
              className={cn('rounded-lg px-2.5 py-1.5 text-left transition-colors duration-150', m.ply === ply ? 'bg-primary font-semibold text-primary-foreground' : 'hover:bg-secondary')}>
              {m.san}{labels[m.label].mark && <span className={cn('ml-0.5 font-bold', m.ply !== ply && labels[m.label].className)}>{labels[m.label].mark}</span>}
            </button>
          ))}
        </li>
      ))}
    </ol>
  )
}

/** Tes chances de gain et le temps passé sur chaque coup, sur le même axe. Un clic amène à la position. */
function GameChart({ moves, errors, me, known, ply, onPick }: { moves: MoveRow[]; errors: MoveRow[]; me: Color; known: boolean; ply: number; onPick: (p: number) => void }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 1000, H = 160
  const n = moves.length
  const x = (p: number) => (p / n) * W
  const wins = [50, ...moves.map((m) => (me === 'white' ? m.win : 100 - m.win))]
  const path = wins.map((w, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${(H - (w / 100) * H).toFixed(1)}`).join('')
  const slowest = Math.max(...moves.map((m) => m.spent ?? 0))
  const at = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    return Math.max(0, Math.min(n, Math.round(((e.clientX - r.left) / r.width) * n)))
  }
  const shown = hover ?? ply
  const current = shown > 0 ? moves[shown - 1] : null
  return (
    <div>
      <p className="mb-3 min-h-[1.5rem] text-muted-foreground tabular-nums">
        {current ? <><strong className="text-foreground">{Math.ceil(current.ply / 2)}{current.color === 'white' ? '.' : '...'} {current.san}</strong>, {t.review.chances(t.percent(Math.round(wins[shown])))} {known ? t.review.forYou : me === 'white' ? t.review.forWhite : t.review.forBlack}{current.spent !== null && t.review.playedIn(decimal(current.spent, current.spent < 10 ? 1 : 0))}</>
          : t.review.hover}
      </p>
      <div className="relative cursor-pointer touch-pan-y" onPointerMove={(e) => setHover(at(e))} onPointerLeave={() => setHover(null)} onPointerDown={(e) => onPick(at(e))}>
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-40 w-full overflow-visible" role="img" aria-label={t.review.curve}>
            {[0, 50, 100].map((v) => <line key={v} x1={0} x2={W} y1={H - (v / 100) * H} y2={H - (v / 100) * H} stroke="var(--grid)" vectorEffect="non-scaling-stroke" />)}
            <path d={`${path}L${W},${H}L0,${H}Z`} fill="var(--series)" opacity={0.12} />
            <path d={path} fill="none" stroke="var(--series)" strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {errors.map((m) => (
            <span key={m.ply} aria-hidden className="absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card"
              style={{ left: `${(m.ply / n) * 100}%`, top: `${100 - wins[m.ply]}%`, background: 'var(--critical)' }} />
          ))}
        </div>
        {slowest > 0 && (
          <div className="relative mt-4 h-14 border-b border-input" aria-hidden>
            {moves.map((m) => m.spent !== null && (
              <span key={m.ply} className="absolute bottom-0 rounded-t-sm" style={{
                left: `${((m.ply - 0.8) / n) * 100}%`, width: `max(2px, ${(0.6 / n) * 100}%)`, height: `${Math.max(3, (100 * m.spent) / slowest)}%`,
                background: m.color === me ? 'var(--series)' : 'var(--other)',
              }} />
            ))}
          </div>
        )}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-foreground transition-[left] duration-200 ease-smooth" style={{ left: `${(shown / n) * 100}%` }} />
      </div>
      <div className="mt-3">
        <Legend items={[
          { name: known ? t.review.yourChances : me === 'white' ? t.review.whiteChances : t.review.blackChances, color: 'var(--series)', line: true },
          { name: t.review.errorsToReview, color: 'var(--critical)' },
          ...(slowest > 0 ? [{ name: known ? t.review.yourTime : t.review.anyTime, color: 'var(--series)' }, { name: known ? t.review.theirTime : t.review.otherSide, color: 'var(--other)' }] : []),
        ]} />
      </div>
    </div>
  )
}
