import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Chess } from 'chess.js'
import { AlertTriangle, Eye, Flag, Lightbulb, Undo2 } from 'lucide-react'
import { api, type Color, type Hint, type Live, type Rival } from '@/api'
import { Board } from '@/components/Board'
import { ErrorNote } from '@/components/Feedback'
import { PageSkeleton, Segmented } from '@/components/ui/kit'
import { Button } from '@/components/ui/button'
import { labels, outcomeText } from '@/lib/format'
import { warmUp } from '@/lib/engine'
import { prepareHuman } from '@/lib/human'
import { cn } from '@/lib/utils'

const rivals: Record<Rival, string> = { rapid: 'Rapide', blitz: 'Blitz' }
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

  async function start() {
    setBusy(true)
    try { onStart(await api.newLive(color === 'random' ? (Math.random() < 0.5 ? 'white' : 'black') : color, elo, rival?.cadence ?? 'rapid', guided)) } catch (e) { setError(e); setBusy(false) }
  }

  return (
    <div className="page grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-14">
      <div>
        <h1 className="sm:text-5xl sm:leading-[1.05]">Joue contre moi</h1>
        <p className="mt-3 max-w-prose text-lg text-muted-foreground">
          Je joue comme {rival?.known ? 'les adversaires que tu croises sur Chess.com' : 'un vrai joueur de ton niveau'} : mêmes coups naturels, mêmes erreurs.
          {focus && ` Pendant la partie, je surveille surtout ton axe de travail : ${focus.toLowerCase()}.`}
        </p>
        <div className="panel mt-7 space-y-7 p-5 sm:p-7">
          <Choice legend="Tu joues" value={color} onChange={setColor}
            options={[['white', 'Les blancs'], ['random', 'Au hasard'], ['black', 'Les noirs']]} />
          <Choice legend="Mon rôle" value={guided ? 'guided' : 'silent'} onChange={(v) => setGuided(v === 'guided')}
            options={[['guided', 'Je te conseille'], ['silent', 'Je me tais']]}
            hint={guided ? 'Je te préviens avant une grosse erreur et je te montre mes menaces.' : 'Aucune aide pendant la partie, juste l’analyse à la fin.'} />
          {status && status.levels.length > 1 && (
            <Choice legend="Je joue comme tes adversaires en" value={rival!.cadence} onChange={(c) => { setCadence(c); setElo(null) }}
              options={status.levels.map((l) => [l.cadence, rivals[l.cadence]])} />
          )}
          <div>
            <label htmlFor="elo" className="flex items-baseline justify-between gap-3 font-semibold">
              Mon niveau <span><span className="display text-2xl tabular-nums">{level}</span> Elo</span>
            </label>
            <input id="elo" type="range" min={400} max={3000} step={10} value={level} onChange={(e) => setElo(Number(e.target.value))}
              className="mt-3 h-6 w-full accent-[hsl(var(--primary))]" />
            <p className="mt-1 text-[0.9375rem] text-muted-foreground">
              {level > HUMAN_MAX ? 'Au-delà de 2000, c’est Stockfish bridé qui joue : plus fort, mais moins humain. '
                : elo === null && rival?.known ? 'Le niveau de tes derniers adversaires, ajusté selon tes résultats contre moi.' : ''}
              {elo !== null && <Button variant="link" className="h-auto p-0" onClick={() => setElo(null)}>Revenir au niveau conseillé</Button>}
            </p>
          </div>
          <ErrorNote error={error} />
          <Button size="lg" className="w-full" onClick={start} disabled={busy}>{busy ? 'Installation des pièces…' : 'Commencer'}</Button>
        </div>
      </div>
      <div className="hidden lg:block" aria-hidden>
        <Board fen="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" orientation={color === 'black' ? 'black' : 'white'} />
      </div>
    </div>
  )
}

function Choice<T extends string>({ legend, value, onChange, options, hint }: {
  legend: string; value: T; onChange: (v: T) => void; options: [T, string][]; hint?: string
}) {
  return (
    <div>
      <p className="mb-2.5 font-semibold">{legend}</p>
      <Segmented label={legend} value={value} options={options} onChange={onChange} />
      {hint && <p key={hint} className="appear mt-2.5 text-[0.9375rem] text-muted-foreground">{hint}</p>}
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
    <div className="page grid items-start gap-6 lg:grid-cols-[minmax(0,min(38rem,calc(100dvh-9rem)))_1fr] lg:gap-10">
      <div className="space-y-3">
        <p className="flex items-center gap-2.5 font-semibold"><img src="/chess-knight.svg" alt="" className="h-7 w-7 rounded-lg" />Coach Tactiqle <span className="font-normal text-muted-foreground">{live.elo} Elo{live.elo <= HUMAN_MAX && ` en ${rivals[live.cadence].toLowerCase()}`}</span></p>
        <Board fen={board.fen} lastMove={board.uci} orientation={live.user_color} movable={myTurn ? live.user_color : null}
          onMove={onMove} arrows={arrows} highlight={hint?.squares.length === 1 ? hint.squares : []} />
      </div>
      <div className="flex flex-col gap-4">
        <section className="panel min-h-[11rem] p-5 sm:p-6" aria-live="polite">
          <div key={`${live.moves.length}-${live.pending}-${hint?.level}-${busy && !!optimistic}-${over}`} className="appear">
          {over ? <Result live={live} />
            : live.pending && live.feedback ? <Warning live={live} reveal={reveal} />
              : live.pending ? <p>Ce coup me semble risqué. Tu le reprends ou tu le maintiens ?</p>
                : busy && optimistic ? <p className="text-muted-foreground">Je réfléchis…</p>
                  : <Advice live={live} hint={hint} showThreat={showThreat} />}
          </div>
        </section>
        <ErrorNote error={error} />

        {over ? (
          <div className="flex flex-wrap gap-2">
            {live.game_id && <Button asChild><Link to={`/games/${live.game_id}`}>Voir l'analyse</Link></Button>}
            <Button variant="outline" onClick={onNew}>Nouvelle partie</Button>
          </div>
        ) : live.pending ? (
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy} onClick={() => act(() => api.liveTakeback(live.id))}><Undo2 className="mr-2 h-4 w-4" aria-hidden />Reprendre mon coup</Button>
            <Button disabled={busy} variant="outline" onClick={() => act(() => api.liveConfirm(live.id), REPLY_DELAY)}>Jouer quand même</Button>
            {live.feedback?.reveal && !reveal && <Button variant="ghost" onClick={() => setReveal(true)}><Eye className="mr-2 h-4 w-4" aria-hidden />Explique-moi</Button>}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {live.guided && (
              <>
                {live.threat && !showThreat && <Button variant="outline" disabled={busy} onClick={() => setShowThreat(true)}><Eye className="mr-2 h-4 w-4" aria-hidden />Que menaces-tu ?</Button>}
                <Button variant="outline" disabled={busy || hint?.level === 3} onClick={askHint}><Lightbulb className="mr-2 h-4 w-4" aria-hidden />{hint ? 'Un indice de plus' : 'Un indice'}</Button>
                <Button variant="ghost" disabled={busy || live.moves.length < 2} onClick={() => act(() => api.liveTakeback(live.id))}><Undo2 className="mr-2 h-4 w-4" aria-hidden />Reprendre</Button>
              </>
            )}
            {confirmResign
              ? <Button variant="destructive" disabled={busy} onClick={() => act(() => api.liveResign(live.id))}>Confirmer l'abandon</Button>
              : <Button variant="ghost" disabled={busy} onClick={() => setConfirmResign(true)}><Flag className="mr-2 h-4 w-4" aria-hidden />Abandonner</Button>}
          </div>
        )}
        <Moves sans={live.sans} />
      </div>
    </div>
  )
}

function Warning({ live, reveal }: { live: Live; reveal: boolean }) {
  const f = live.feedback!
  return (
    <div className="space-y-2">
      <h2 className="flex items-center gap-2 text-xl">
        <AlertTriangle className="h-5 w-5 text-warning" aria-hidden /> {f.san}, tu es sûr ?
      </h2>
      <p>{f.text}</p>
      {f.is_focus && <p className="font-medium">C'est exactement ton axe de travail.</p>}
      {reveal && <p className="border-t pt-2">{f.reveal}</p>}
    </div>
  )
}

function Advice({ live, hint, showThreat }: { live: Live; hint: Hint | null; showThreat: boolean }) {
  const f = live.feedback
  return (
    <div className="space-y-3">
      {f && (
        <p>
          <strong>{f.san}</strong> <span className={cn('font-medium', labels[f.label].className)}>{labels[f.label].text}</span>
          {f.label === 'inaccuracy' ? <span className="mt-1 block">{f.reveal}</span> : f.text && <span className="mt-1 block">{f.text}</span>}
        </p>
      )}
      {live.check && <p className="font-medium">Tu es en échec.</p>}
      {live.threat && <p>{showThreat ? live.threat.text : 'Attention, mon dernier coup prépare quelque chose. Tu vois quoi ?'}</p>}
      {hint && <p className="rounded-xl bg-secondary px-4 py-3">{hint.text}</p>}
      {!f && !live.threat && !hint && !live.check && <p className="text-muted-foreground">À toi de jouer.</p>}
    </div>
  )
}

function Result({ live }: { live: Live }) {
  const change = (live.rating_after ?? 0) - (live.rating_before ?? 0)
  return (
    <div className="space-y-2">
      <h2 className="text-3xl">{outcomeText[live.outcome ?? 'draw']} <span className="text-base font-normal text-muted-foreground">({live.reason})</span></h2>
      <p>
        {change === 0 ? `Le niveau conseillé reste à ${live.rating_after}.` : `Le niveau conseillé passe de ${live.rating_before} à ${live.rating_after}.`}
        {' '}La prochaine partie en tiendra compte.
      </p>
      {live.game_id && <p className="text-muted-foreground">J'analyse la partie : tes erreurs deviendront des puzzles.</p>}
    </div>
  )
}

function Moves({ sans }: { sans: string[] }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { if (end.current) end.current.scrollTop = end.current.scrollHeight }, [sans.length])
  if (!sans.length) return null
  return (
    <div ref={end} className="panel max-h-48 overflow-y-auto p-5 leading-8">
      {sans.map((san, i) => <span key={i} className="mr-2 inline-block">{i % 2 === 0 && <span className="text-muted-foreground">{i / 2 + 1}. </span>}{san}</span>)}
    </div>
  )
}
