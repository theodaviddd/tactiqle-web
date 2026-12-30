import { useEffect, useMemo, useRef, useState } from 'react'
import { Chess, type Square } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import type { Color } from '@/api'
import { t } from '@/i18n'

interface Props {
  fen: string
  orientation: Color
  /** Camp que le joueur peut bouger. Absent : échiquier en lecture seule. */
  movable?: Color | null
  onMove?: (uci: string) => void
  lastMove?: string | null
  arrows?: { from: string; to: string; tone: 'good' | 'bad' }[]
  highlight?: string[]
}

const tones = { good: 'rgb(240,128,28)', bad: 'rgb(203,75,60)' }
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
  if (lastMove) for (const s of [lastMove.slice(0, 2), lastMove.slice(2, 4)]) styles[s] = { background: 'rgba(250, 176, 88, 0.72)' }
  for (const s of highlight) styles[s] = { background: 'rgba(0, 128, 156, 0.7)' }
  if (selected) styles[selected] = { background: 'rgba(247, 154, 62, 0.9)' }
  for (const m of targets) {
    styles[m.to] = {
      ...styles[m.to],
      backgroundImage: m.captured
        ? 'radial-gradient(circle, transparent 60%, rgba(9,40,48,0.42) 62%)'
        : 'radial-gradient(circle, rgba(9,40,48,0.42) 18%, transparent 20%)',
    }
  }

  return (
    <div ref={box} className="relative w-full overflow-hidden rounded-xl" style={{ aspectRatio: 1 }}>
      {width > 0 && (
        <Chessboard
          boardWidth={width}
          position={fen}
          boardOrientation={orientation}
          arePiecesDraggable={canMove}
          isDraggablePiece={({ piece }) => canMove && piece[0] === movable![0]}
          onPieceDrop={(from, to) => attempt(from as Square, to as Square)}
          onPromotionCheck={() => false}
          onSquareClick={(s) => click(s as Square)}
          customArrows={arrows.map((a) => [a.from as Square, a.to as Square, tones[a.tone]])}
          customSquareStyles={styles}
          customLightSquareStyle={{ backgroundColor: 'var(--square-light)' }}
          customDarkSquareStyle={{ backgroundColor: 'var(--square-dark)' }}
          animationDuration={still ? 0 : 220}
        />
      )}
      {promotion && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/50 appear" role="dialog" aria-label={t.board.promotion}>
          <div className="rise flex gap-1 rounded-2xl bg-raised p-2">
            {([['q', '♛', t.board.queen], ['r', '♜', t.board.rook], ['b', '♝', t.board.bishop], ['n', '♞', t.board.knight]] as const).map(([p, glyph, name]) => (
              <button
                key={p} aria-label={name} className="h-14 w-14 rounded-xl text-4xl transition hover:bg-accent active:scale-95"
                onClick={() => { onMove?.(promotion.from + promotion.to + p); setPromotion(null) }}
              >{glyph}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
