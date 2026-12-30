import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Color } from '@/api'
import { arrowPath, at, circlePath } from '@/components/pencil'
import { t } from '@/i18n'

interface Props {
  fen: string
  orientation: Color
  /** Camp que le joueur peut bouger. Absent : échiquier en lecture seule. */
  movable?: Color | null
  onMove?: (uci: string) => void
  lastMove?: string | null
  arrows?: { from: string; to: string; tone: 'good' | 'bad' }[]
  /** Cases que le coach entoure. */
  highlight?: string[]
}

/** Le crayon orange montre quoi jouer, le rouge ce qui menace. */
const tones = { good: 'var(--pencil)', bad: '#c8281c' }
const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function Board({ fen, orientation, movable = null, onMove, lastMove, arrows = [], highlight = [] }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [selected, setSelected] = useState<Square | null>(null)
  const [promotion, setPromotion] = useState<{ from: Square; to: Square } | null>(null)
  const game = useMemo(() => new Chess(fen), [fen])

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { setSelected(null); setPromotion(null) }, [fen])

  const canMove = movable !== null && game.turn() === movable[0]
  const targets = selected ? game.moves({ square: selected, verbose: true }) : []

  function attempt(from: Square, to: Square): boolean {
    if (!canMove) return false
    const found = game.moves({ square: from, verbose: true }).filter((m) => m.to === to)
    if (!found.length) return false
    setSelected(null)
    if (found[0].promotion) {
      setPromotion({ from, to })
      return false
    }
    onMove?.(from + to)
    return true
  }

  function click(square: Square) {
    if (!canMove || (selected && attempt(selected, square))) return
    setSelected(game.get(square)?.color === movable![0] && square !== selected ? square : null)
  }

  const styles: Record<string, React.CSSProperties> = {}
  const tint = (alpha: number) => ({ boxShadow: `inset 0 0 0 99px rgba(255, 122, 47, ${alpha})` })
  if (lastMove) for (const s of [lastMove.slice(0, 2), lastMove.slice(2, 4)]) styles[s] = tint(0.34)
  if (selected) styles[selected] = tint(0.62)
  const u = width / 8
  const files = orientation === 'white' ? 'abcdefgh' : 'hgfedcba'

  return (
    <div className="relative pb-[1.65rem]">
      <div ref={box} className="board relative w-full" style={{ aspectRatio: 1 }}>
        {width > 0 && (
          <>
            <Chessboard
              boardWidth={width}
              position={fen}
              boardOrientation={orientation}
              arePiecesDraggable={canMove}
              isDraggablePiece={({ piece }) => canMove && piece[0] === movable![0]}
              onPieceDrop={(from, to) => attempt(from as Square, to as Square)}
              onPromotionCheck={() => false}
              onSquareClick={(s) => click(s as Square)}
              customArrowColor="rgb(255,122,47)"
              showBoardNotation={false}
              customSquareStyles={styles}
              customLightSquareStyle={{ backgroundColor: 'var(--paper)' }}
              customDarkSquareStyle={{ backgroundColor: 'var(--paper)', backgroundImage: 'var(--hatch)' }}
              customDropSquareStyle={{ boxShadow: 'inset 0 0 0 3px var(--pencil)' }}
              animationDuration={still ? 0 : 220}
            />
            <svg aria-hidden width={width} height={width} className="pointer-events-none absolute inset-0 z-[5] overflow-visible" fill="none" strokeLinecap="round" strokeLinejoin="round">
              {targets.map((m) => {
                const [x, y] = at(m.to, orientation)
                return m.captured
                  ? <path key={m.san} d={circlePath(m.to, orientation, u)} stroke="var(--pencil)" strokeWidth={u * 0.07} />
                  : <circle key={m.san} cx={(x + 0.5) * u} cy={(y + 0.5) * u} r={u * 0.13} fill="var(--pencil)" stroke="var(--paper)" strokeWidth={1.5} />
              })}
              <g style={{ filter: 'url(#crayon)' }}>
                {highlight.map((s) => <path key={fen + s} className="trace" pathLength={1} d={circlePath(s, orientation, u)} stroke="var(--pencil)" strokeWidth={Math.max(3.5, u * 0.1)} />)}
                {arrows.map((a) => <path key={fen + a.from + a.to} className="trace" pathLength={1} d={arrowPath(a.from, a.to, orientation, u)} stroke={tones[a.tone]} strokeWidth={Math.max(3.5, u * 0.1)} />)}
              </g>
            </svg>
          </>
        )}
      {promotion && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 appear" role="dialog" aria-label={t.board.promotion}>
          <div className="rise flex gap-1 border border-foreground/50 bg-raised p-2">
            {([['q', '♛', t.board.queen], ['r', '♜', t.board.rook], ['b', '♝', t.board.bishop], ['n', '♞', t.board.knight]] as const).map(([p, glyph, name]) => (
              <button
                key={p} aria-label={name} className="h-14 w-14 text-4xl transition hover:bg-accent active:scale-95"
                onClick={() => { onMove?.(promotion.from + promotion.to + p); setPromotion(null) }}
              >{glyph}</button>
            ))}
          </div>
        </div>
      )}
      </div>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 -left-[1.15rem] bottom-[1.65rem] grid w-3 text-center text-xs italic text-muted-foreground">
        {files.split('').map((_, i) => <span key={i} className="self-center">{orientation === 'white' ? 8 - i : i + 1}</span>)}
      </span>
      <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 grid grid-cols-8 text-center text-xs italic leading-4 text-muted-foreground">
        {files.split('').map((f) => <span key={f}>{f}</span>)}
      </span>
    </div>
  )
}
