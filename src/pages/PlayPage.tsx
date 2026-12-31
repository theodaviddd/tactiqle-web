import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { api, type Color, type Hint, type Live, type Rival } from '@/api'
import { Board } from '@/components/Board'
import { ErrorNote } from '@/components/Feedback'
import { Coach, Title } from '@/components/pencil'
import { ScoreSheet } from '@/components/ScoreSheet'
import { PageSkeleton, Segmented } from '@/components/ui/kit'
import { Button } from '@/components/ui/button'
import { t } from '@/i18n'
import { labels, START } from '@/lib/format'
import { warmUp } from '@/lib/engine'
import { prepareHuman } from '@/lib/human'
import { cn } from '@/lib/utils'
import { useBusy } from '@/lib/version'

const HUMAN_MAX = 2000       // même limite que `engine.py`
const REPLY_DELAY = 700      // ms : une réponse instantanée se lit mal sur l'échiquier

export function PlayPage() {
  const { data: today, error } = useQuery({ queryKey: ['today'], queryFn: api.today })
  const [live, setLive] = useState<Live | null>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const resumed = useRef(false)
  useEffect(() => void prepareHuman(), [])

  useEffect(() => {
    if (!today?.live_game_id || resumed.current) return
    resumed.current = true
    api.live(today.live_game_id).then((l) => setLive((c) => c ?? l), setLoadError)
  }, [today])

  if (error) return <ErrorNote error={error} />
  if (!today) return <PageSkeleton board />
  if (live) return <Game live={live} setLive={setLive} onNew={() => setLive(null)} />
  if (today.live_game_id && !loadError && !resumed.current) return <PageSkeleton board />
  return <><ErrorNote error={loadError} /><Setup focus={today.focus?.name} onStart={(l) => { resumed.current = true; setLive(l) }} /></>
}

function Setup({ focus, onStart }: { focus?: string; onStart: (l: Live) => void }) {
  const { data: status } = useQuery({ queryKey: ['status'], queryFn: api.status })
  const [color, setColor] = useState<Color | 'random'>('random')
  const [guided, setGuided] = useState(true)
  const [elo, setElo] = useState<number | null>(null)
  const [cadence, setCadence] = useState<Rival | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const rival = status?.levels.find((l) => l.cadence === cadence) ?? status?.levels[0]
  const level = elo ?? rival?.elo ?? 1000
  useBusy(busy)

  async function start() {
    setBusy(true)
    try { onStart(await api.newLive(color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color, elo, rival?.cadence ?? 'rapid', guided)) } catch (e) { setError(e); setBusy(false) }
  }

  return (
    <div className="page grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-14">
      <div>
        <Title twice className="sm:!text-6xl">{t.play.title}</Title>
        <p className="mt-5 max-w-prose italic text-muted-foreground sm:text-xl">
          {rival?.known ? t.play.likeKnown : t.play.likeHuman}
          {focus && ` ${t.play.focus(focus.toLowerCase())}`}
        </p>
        <div className="panel mt-7 space-y-6">
          <Choice legend={t.play.youPlay} value={color} onChange={setColor}
            options={[['white', t.play.white], ['random', t.play.random], ['black', t.play.black]]} />
          <Choice legend={t.play.role} value={guided ? 'guided' : 'silent'} onChange={(v) => setGuided(v === 'guided')}
            options={[['guided', t.play.guided], ['silent', t.play.silent]]}
            hint={guided ? t.play.guidedNote : t.play.silentNote} />
          {status && status.levels.length > 1 && (
            <Choice legend={t.play.likeIn} value={rival!.cadence} onChange={(c) => { setCadence(c); setElo(null) }}
              options={status.levels.map((l) => [l.cadence, t.cadences[l.cadence]])} />
          )}
          <div>
            <label htmlFor="elo" className="flex items-baseline justify-between gap-3 text-xl font-bold">
              {t.play.level} <span className="font-normal"><span className="display text-3xl font-bold tabular-nums">{level}</span> Elo</span>
            </label>
            <input id="elo" type="range" min={400} max={3000} step={10} value={level} onChange={(e) => setElo(Number(e.target.value))}
              className="elo mt-2 h-11 w-full" />
            <p className="text-muted-foreground">
              {level > HUMAN_MAX ? `${t.play.stockfish} `
                : elo === null && rival?.known ? t.play.levelKnown : ''}
              {elo !== null && <Button variant="link" className="h-auto p-0" onClick={() => setElo(null)}>{t.play.levelReset}</Button>}
            </p>
          </div>
          <ErrorNote error={error} />
          <Button size="lg" className="w-full" onClick={start} disabled={busy}>{busy ? t.play.setting : t.play.start}</Button>
        </div>
      </div>
      <div className="hidden pt-3 lg:block" aria-hidden>
        <Board fen={START} orientation={color === 'black' ? 'black' : 'white'} />
      </div>
    </div>
  )
}

function Choice<T extends string>({ legend, value, onChange, options, hint }: {
  legend: string; value: T; onChange: (v: T) => void; options: [T, string][]; hint?: string
}) {
  return (
    <div>
      <p className="text-xl font-bold">{legend}</p>
      <Segmented label={legend} className="mt-1" value={value} options={options} onChange={onChange} />
      {hint && <p key={hint} className="appear mt-1.5 text-muted-foreground">{hint}</p>}
    </div>
  )
}

function Game({ live, setLive, onNew }: { live: Live; setLive: (l: Live) => void; onNew: () => void }) {
  const client = useQueryClient()
  const [optimistic, setOptimistic] = useState<{ fen: string; uci: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [hint, setHint] = useState<Hint | null>(null)
  const [reveal, setReveal] = useState(false)
  const [showThreat, setShowThreat] = useState(false)
  const [confirmResign, setConfirmResign] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const over = live.status === 'finished'
  useBusy(!over)
  useEffect(() => warmUp(live.warmup), [live.warmup])
  const show = (uci: string) => {
    const c = new Chess(live.fen)
    c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
    return { fen: c.fen(), uci }
  }
  const pending = live.pending ? show(live.pending) : null
  const board = optimistic ?? pending ?? { fen: live.fen, uci: live.moves[live.moves.length - 1] ?? null }

  async function act(request: () => Promise<Live>, delay = 0) {
    setBusy(true); setError(null)
    try {
      const [next] = await Promise.all([request(), new Promise((r) => setTimeout(r, delay))])
      setLive(next)
      setHint(null); setReveal(false); setShowThreat(false); setConfirmResign(false)
      if (next.status === 'finished') void client.invalidateQueries()
      else void client.invalidateQueries({ queryKey: ['today'] })
    } catch (e) { setError(e) } finally { setOptimistic(null); setBusy(false) }
  }
  const onMove = (uci: string) => { setOptimistic(show(uci)); void act(() => api.liveMove(live.id, uci), REPLY_DELAY) }
  async function askHint() {
    setBusy(true); setError(null)
    try { setHint(await api.liveHint(live.id, Math.min(3, (hint?.level ?? 0) + 1))) } catch (e) { setError(e) } finally { setBusy(false) }
  }

  const arrows = showThreat && live.threat ? [{ from: live.threat.arrow[0], to: live.threat.arrow[1], tone: 'bad' as const }]
    : hint?.squares.length === 2 ? [{ from: hint.squares[0], to: hint.squares[1], tone: 'good' as const }] : []
  const myTurn = !busy && !over && !live.pending

  return (
    <div className="page grid items-start gap-6 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-13rem)))_minmax(0,1fr)] lg:gap-14">
      <div className="space-y-5">
        <div><h1 className="!text-[2rem] sm:!text-4xl">Coach Tactiqle</h1><p className="mt-1 italic text-muted-foreground">{live.elo} Elo{live.elo <= HUMAN_MAX && ` ${t.play.inCadence[live.cadence]}`}</p></div>
        <Board fen={board.fen} lastMove={board.uci} orientation={live.user_color} movable={myTurn ? live.user_color : null}
          onMove={onMove} arrows={arrows} highlight={hint?.squares.length === 1 ? hint.squares : []} />
      </div>
      <div className="flex flex-col gap-4">
        <section className="min-h-[8rem] lg:pt-[5.5rem]" aria-live="polite">
          <div key={`${live.moves.length}-${live.pending}-${hint?.level}-${busy && !!optimistic}-${over}`} className="appear">
          {over ? <Result live={live} />
            : live.pending && live.feedback ? <Warning live={live} reveal={reveal} />
              : live.pending ? <Coach>{t.play.risky}</Coach>
                : busy && optimistic ? <p className="text-muted-foreground">{t.play.thinking}</p>
                  
                  : <Advice live={live} hint={hint} showThreat={showThreat} />}
          </div>
        </section>
        <ErrorNote error={error} />

        {over ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            {live.game_id && <Button asChild size="lg"><Link to={`/games/${live.game_id}`}>{t.play.seeAnalysis}</Link></Button>}
            <Button variant="outline" onClick={onNew}>{t.play.newGame}</Button>
          </div>
        ) : live.pending ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            <Button disabled={busy} onClick={() => act(() => api.liveTakeback(live.id))}>{t.play.takeMove}</Button>
            <Button disabled={busy} variant="outline" onClick={() => act(() => api.liveConfirm(live.id), REPLY_DELAY)}>{t.play.playAnyway}</Button>
            {live.feedback?.reveal && !reveal && <Button variant="ghost" onClick={() => setReveal(true)}>{t.play.explain}</Button>}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-3">
            {live.guided && (
              <>
                {live.threat && !showThreat && <Button variant="outline" disabled={busy} onClick={() => setShowThreat(true)}>{t.play.threat}</Button>}
                <Button variant="outline" disabled={busy || hint?.level === 3} onClick={askHint}>{hint ? t.play.moreHint : t.play.hint}</Button>
                <Button variant="ghost" disabled={busy || live.moves.length < 2} onClick={() => act(() => api.liveTakeback(live.id))}>{t.play.takeBack}</Button>
              </>
            )}
            {confirmResign
              ? <Button variant="destructive" disabled={busy} onClick={() => act(() => api.liveResign(live.id))}>{t.play.confirmResign}</Button>
              : <Button variant="ghost" disabled={busy} onClick={() => setConfirmResign(true)}>{t.play.resign}</Button>}
          </div>
        )}
        {live.sans.length > 0 && <ScoreSheet className="mt-2 max-h-60" ply={live.sans.length} moves={live.sans.map((san, i) => ({ ply: i + 1, san }))} />}
      </div>
    </div>
  )
}

function Warning({ live, reveal }: { live: Live; reveal: boolean }) {
  const f = live.feedback!
  return (
    <div className="space-y-3">
      <h2 className="!text-[1.75rem]">{t.play.sure(f.san)}</h2>
      {f.text && <Coach>{f.text}</Coach>}
      {f.is_focus && <p>{t.play.isFocus}</p>}
      {reveal && <p className="border-t border-foreground/30 pt-3">{f.reveal}</p>}
    </div>
  )
}

function Advice({ live, hint, showThreat }: { live: Live; hint: Hint | null; showThreat: boolean }) {
  const f = live.feedback
  return (
    <div className="space-y-3">
      {f && (
        <p>
          <strong className="text-xl">{f.san}</strong> <span className={cn('italic', labels[f.label].className)}>{labels[f.label].text}</span>
          {f.label === 'inaccuracy' ? <span className="mt-1 block">{f.reveal}</span> : f.text && <span className="mt-1 block">{f.text}</span>}
        </p>
      )}
      {live.check && <p className="text-xl font-bold">{t.play.check}</p>}
      {live.threat && <Coach>{showThreat ? live.threat.text : t.play.prepares}</Coach>}
      {hint && <Coach>{hint.text}</Coach>}
      {!f && !live.threat && !hint && !live.check && <Coach>{t.play.yourMove}</Coach>}
    </div>
  )
}

function Result({ live }: { live: Live }) {
  const change = (live.rating_after ?? 0) - (live.rating_before ?? 0)
  return (
    <div className="space-y-3">
      <h2 className="!text-4xl">{t.outcomes[live.outcome ?? 'draw']} <span className="text-lg font-normal italic text-muted-foreground">({live.reason})</span></h2>
      <p>
        {change === 0 ? t.play.levelStays(live.rating_after ?? 0) : t.play.levelMoves(live.rating_before ?? 0, live.rating_after ?? 0)}
        {' '}{t.play.nextGame}
      </p>
      {live.game_id && <p className="text-muted-foreground">{t.play.analysing}</p>}
    </div>
  )
}
