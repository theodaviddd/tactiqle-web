import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { api, type Color, type GameReport, type GameSummary, type MoveRow } from '@/api'
import { Board } from '@/components/Board'
import { Legend } from '@/components/charts'
import { ErrorNote } from '@/components/Feedback'
import { Coach, Ring } from '@/components/pencil'
import { ScoreSheet } from '@/components/ScoreSheet'
import { Button } from '@/components/ui/button'
import { PageSkeleton, Panel, Segmented } from '@/components/ui/kit'
import { t } from '@/i18n'
import { decimal, evalText, labels, moveName, shortDate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useBusy } from '@/lib/version'

export function ReviewPage() {
  const id = Number(useParams().id)
  const { data: game, error } = useQuery({
    queryKey: ['game', id], queryFn: () => api.game(id), retry: false,
    refetchInterval: (q) => (q.state.data?.status === 'pending' && !q.state.data.too_old ? 4000 : false),
  })
  if (error) return <ErrorNote error={error} />
  if (!game) return <PageSkeleton board />
  if (game.status !== 'done') return <Panel title={`${game.white} – ${game.black}`} note={game.status === 'error' ? t.review.failed : game.too_old ? t.review.tooOld : t.review.pending} />
  return <Review key={game.id} game={game} />
}

const score = (result: string) => (result === '1/2-1/2' ? '½ – ½' : result.replace('-', ' – '))
const isError = (m: MoveRow) => m.label === 'mistake' || m.label === 'blunder'

function Review({ game }: { game: GameReport }) {
  useBusy(true)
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
        <p className="italic text-muted-foreground">
          {[shortDate(game.played_at), game.opening].filter(Boolean).join(', ')}
          {game.url && <>. <a className="link not-italic" href={game.url} target="_blank" rel="noreferrer">{t.review.onChessCom}</a></>}
        </p>
        <div className="mt-2 flex items-end justify-between gap-4 border-b border-foreground/80 pb-3">
          <h1 className="min-w-0 !text-[1.6rem] !leading-[1.25] sm:!text-4xl sm:!leading-[1.2]">
            {(['white', 'black'] as const).map((side, i) => {
              const elo = side === 'white' ? game.white_elo : game.black_elo
              return <span key={side} className={cn('block break-words', game.user_color !== side && 'font-normal')}>{game[side]}{elo && `, ${elo}`}{!i && <span className="sr-only"> – </span>}</span>
            })}
          </h1>
          <p className="shrink-0 text-right">
            {game.outcome && <span className="coach mr-1 block">{t.outcomes[game.outcome]}</span>}
            <span className="text-[2rem] font-bold leading-none tabular-nums sm:text-[2.5rem]">{score(game.result)}</span>
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-19rem)))_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-x-14">
        <div>
          <div className="flex gap-4">
            <div className="min-w-0 flex-1"><Board fen={fen} orientation={me} lastMove={move?.uci} arrows={arrows} highlight={move && isError(move) ? [move.uci.slice(2, 4)] : []} /></div>
            <EvalBar win={move ? move.win : 50} text={move ? evalText(move.cp, move.mate) : decimal(0)} bottom={me} />
          </div>
          <div className="mt-3 flex items-center justify-center gap-1">
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.first} onClick={() => go(0)}><ChevronFirst className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.previous} onClick={() => go(ply - 1)}><ChevronLeft className="h-6 w-6" /></Button>
            <Button size="icon" variant="outline" className="mx-1 rounded-full" aria-label={playing ? t.review.pause : t.review.play} onClick={() => { if (!playing && ply >= moves.length) setPly(0); setPlaying(!playing) }}>
              {playing ? <Pause className="h-5 w-5" /> : <Play className="ml-0.5 h-5 w-5" />}
            </Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.next} onClick={() => go(ply + 1)}><ChevronRight className="h-6 w-6" /></Button>
            <Button variant="ghost" size="icon" className={control} aria-label={t.review.last} onClick={() => go(moves.length)}><ChevronLast className="h-5 w-5" /></Button>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {move && (
            <section className="min-h-[9.5rem]" aria-live={playing ? 'off' : 'polite'}>
              <div key={ply} className="appear"><MoveComment move={move} /></div>
            </section>
          )}
          {next && <Button className="self-start" variant={move ? 'outline' : 'default'} onClick={() => go(next.ply)}>{move && isError(move) ? t.review.nextError : t.review.goToError}</Button>}
          <Segmented label={t.review.view} className="w-fit" value={tab} onChange={setTab} options={[['summary', t.review.summary], ['moves', t.review.moves]]} />
          <div key={tab} className="appear">
            {tab === 'summary' && report ? <Summary report={report} me={me} known={!!game.user_color} names={game} errors={mine.length} ply={ply} onPick={go} />
              : <ScoreSheet moves={moves} ply={ply} onPick={go} className="max-h-[28rem]" />}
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
    <div className={cn('flex w-2.5 shrink-0 overflow-hidden bg-[color:var(--ink)] ring-1 ring-foreground/50 mb-[1.65rem]', bottom === 'white' ? 'flex-col-reverse' : 'flex-col')}
      role="img" aria-label={t.review.evalBar(t.percent(Math.round(win)), text)} title={text}>
      <span className="block w-full bg-[color:var(--paper)] transition-[height] duration-500 ease-smooth" style={{ height: `${white}%` }} />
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
      <section className="panel">
        {report.story.length > 0
          ? <p className="text-xl leading-relaxed">{report.story.join(' ')}</p>
          : <p className="text-xl">{errors ? t.review.toReview(errors) : t.review.clean}</p>}
        {report.moments.length > 0 && (
          <>
            <h2 className="mt-6 !text-base !font-normal italic text-muted-foreground">{t.review.keyMoments}</h2>
            <ul className="mt-1 grid grid-cols-2 gap-x-6">
              {report.moments.map((m) => (
                <li key={m.ply}>
                  <button onClick={() => onPick(m.ply)} aria-current={m.ply === ply || undefined}
                    className={'relative h-full w-full border-b border-foreground/20 py-2.5 text-left transition duration-200 hover:border-foreground'}>
                    {m.ply === ply && <Ring className="-left-3 top-0.5 h-[calc(100%-0.25rem)] w-full" />}
                    <span className="relative block text-xl font-bold">{m.text}<span className="coach ml-1.5 !leading-[0.6]">{labels[m.label].mark}</span></span>
                    <span className={'relative block text-base text-muted-foreground'}>{known ? (m.color === me ? t.you : t.review.opponent) : m.color === 'white' ? t.white : t.black}, −{t.percent(m.drop)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {report.lesson && known && (
          <div className="mt-7"><h2 className="!text-xl">{t.review.lesson(report.lesson.name.toLowerCase())}</h2><Coach className="mt-3">{report.lesson.advice}</Coach></div>
        )}
      </section>
      <section className="panel">
        <table className="w-full table-fixed text-center">
          <thead>
            <tr>
              <th className="pb-3 align-bottom font-bold"><span className="block truncate">{known ? t.you : names[me]}</span></th>
              <th className="w-[42%] pb-3 align-bottom text-base font-normal italic text-muted-foreground">{t.review.accuracy}</th>
              <th className="pb-3 align-bottom font-bold"><span className="block truncate">{names[other]}</span></th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr className="display text-[2rem] font-bold"><td className="pb-3">{left.accuracy === null ? '–' : decimal(left.accuracy)}</td><td /><td className="pb-3">{right.accuracy === null ? '–' : decimal(right.accuracy)}</td></tr>
            {lines.map(([name, a, b]) => (
              <tr key={name} className="border-t"><td className="py-2 font-bold">{a}</td><td className="text-base text-muted-foreground">{name}</td><td className="font-bold">{b}</td></tr>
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
        <h2 className="!text-[1.75rem]">
          {moveName(move.ply, move.san)}{label.mark && ` ${label.mark}`}{' '}
          <span className={cn('ml-1 text-lg font-normal italic', label.className)}>{label.text}</span>
        </h2>
        <span className="text-lg tabular-nums text-muted-foreground">{evalText(move.cp, move.mate)}</span>
      </div>
      {move.comment
        ? <Coach className="mt-3">{move.comment}</Coach>
        : <p className="mt-2 text-muted-foreground">{move.label === 'good' && move.best_san ? t.review.slightlyBetter(move.best_san) : t.review.fine}</p>}
      {move.comment && (
        <dl className="mt-4 space-y-1">
          {move.best_line && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">{t.review.toPlay}</dt><dd className="min-w-0">{move.best_line}</dd></div>}
          {move.refutation && <div className="flex gap-2"><dt className="w-20 shrink-0 text-muted-foreground">{t.review.line}</dt><dd className="min-w-0">{move.refutation}</dd></div>}
        </dl>
      )}
    </>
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
        {current ? <><strong className="text-foreground">{moveName(current.ply, current.san)}</strong>, {t.review.chances(t.percent(Math.round(wins[shown])))} {known ? t.review.forYou : me === 'white' ? t.review.forWhite : t.review.forBlack}{current.spent !== null && t.review.playedIn(decimal(current.spent, current.spent < 10 ? 1 : 0))}</>
          : t.review.hover}
      </p>
      <div className="relative cursor-pointer touch-pan-y" onPointerMove={(e) => setHover(at(e))} onPointerLeave={() => setHover(null)} onPointerDown={(e) => onPick(at(e))}>
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-40 w-full overflow-visible" role="img" aria-label={t.review.curve}>
            {[0, 50, 100].map((v) => <line key={v} x1={0} x2={W} y1={H - (v / 100) * H} y2={H - (v / 100) * H} stroke="var(--grid)" vectorEffect="non-scaling-stroke" />)}
            <path d={`${path}L${W},${H}L0,${H}Z`} fill="var(--series)" opacity={0.12} />
            <path d={path} fill="none" stroke="var(--series)" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>
          {errors.map((m) => (
            <span key={m.ply} aria-hidden className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px]"
              style={{ left: `${(m.ply / n) * 100}%`, top: `${100 - wins[m.ply]}%`, borderColor: 'var(--critical)', filter: 'url(#crayon)' }} />
          ))}
        </div>
        {slowest > 0 && (
          <div className="relative mt-4 h-14 border-b border-input" aria-hidden>
            {moves.map((m) => m.spent !== null && (
              <span key={m.ply} className="absolute bottom-0 " style={{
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
