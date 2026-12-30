/**
 * Entrées et sorties de Maia-3, un réseau entraîné à prédire le coup qu'un humain
 * d'un niveau donné jouerait (CSSLab, université de Toronto).
 *
 * Il voit toujours l'échiquier du côté du joueur au trait : quand c'est aux noirs,
 * on retourne les rangées et on échange les couleurs.
 */
import { Chess } from 'chess.js'

const PIECES = 'pnbrqk'
const PROMOTIONS = 'qrbn'
const file = (square: string) => square.charCodeAt(0) - 97
const index = (square: string, flip: boolean) => (flip ? 8 - Number(square[1]) : Number(square[1]) - 1) * 8 + file(square)

/** 64 cases × 12 : mes six pièces, puis celles de l'adversaire. */
export function encode(fen: string): Float32Array {
  const chess = new Chess(fen)
  const me = chess.turn()
  const tokens = new Float32Array(64 * 12)
  for (const piece of chess.board().flat()) {
    if (piece) tokens[index(piece.square, me === 'b') * 12 + (piece.color === me ? 0 : 6) + PIECES.indexOf(piece.type)] = 1
  }
  return tokens
}

/** Probabilité de chaque coup légal, à partir des 4352 sorties brutes du réseau. */
export function toPolicy(fen: string, logits: Float32Array): Record<string, number> {
  const chess = new Chess(fen)
  const flip = chess.turn() === 'b'
  const moves = chess.moves({ verbose: true }).map((m) => ({
    uci: m.from + m.to + (m.promotion ?? ''),
    logit: logits[m.promotion
      ? 4096 + file(m.from) * 32 + file(m.to) * 4 + PROMOTIONS.indexOf(m.promotion)
      : index(m.from, flip) * 64 + index(m.to, flip)],
  }))
  const top = Math.max(...moves.map((m) => m.logit))
  const weights = moves.map((m) => Math.exp(m.logit - top))
  const total = weights.reduce((a, b) => a + b, 0)
  return Object.fromEntries(moves.map((m, i) => [m.uci, weights[i] / total]))
}
