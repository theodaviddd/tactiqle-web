import { language, t } from '@/i18n'
import { account } from '@/lib/account'
import { answerAll, type EngineAnswer, type EngineRequest, type Priority } from '@/lib/engine'

export type Color = 'white' | 'black'
export type Outcome = 'win' | 'loss' | 'draw' | null
export type Label = 'book' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder'
export type Phase = 'opening' | 'middlegame' | 'endgame'

export type Rival = 'rapid' | 'blitz'
/** `known` : tiré de tes vrais adversaires, et non d'une valeur par défaut. */
export interface Level { cadence: Rival; elo: number; known: boolean }
export interface Status {
  username: string | null; levels: Level[]; synced_at: string | null
  pending: number; done: number; failed: number
  /** Mois d'historique Chess.com pas encore importés. */
  months_left: number
  /** Nombre maximum de parties, quand un compte hébergé l'a atteint. */
  max_games: number | null
  /** Nombre de parties récentes analysées sans l'accès complet. Null : toutes. */
  analysis_limit: number | null
}
export interface Focus {
  theme: string; name: string; advice: string
  baseline: number; current: number | null; target: number
  games_done: number; games_needed: number
}
export type Topic = 'overview' | 'errors' | 'time' | 'openings' | 'results'
export interface Insight {
  topic: Topic; kind: 'good' | 'info' | 'warning'; title: string; text: string; advice: string; weight: number; game_ids: number[]
}
export interface Session {
  at: string; games: number; wins: number; losses: number; score: number | null; accuracy: number | null
  rating: number | null; change: number | null
  results: { id: number; outcome: Outcome; opponent: string; done: boolean }[]
}
export interface Today {
  total_games: number; analyzed: number; min_games: number
  focus: Focus | null; insights: Insight[]; insight_count: number
  session: Session | null; activity: { streak: number; days: { date: string; games: number; puzzles: number }[] }
  accuracy: number[]
  puzzles_due: number; puzzles_done_today: number
  review: { id: number; white: string; black: string; user_color: Color; outcome: Outcome; played_at: string } | null
  live_game_id: number | null
}
export interface GameRow {
  id: number; source: string; url: string | null; white: string; black: string
  white_elo: number | null; black_elo: number | null; result: string
  user_color: Color | null; outcome: Outcome; played_at: string; time_class: string | null; opening: string | null
  status: 'pending' | 'done' | 'error'; error: string | null
  /** Plus ancienne que les parties analysées sans l'accès complet. */
  too_old: boolean
  accuracy_white: number | null; accuracy_black: number | null; reviewed_at: string | null
  blunders: number | null; mistakes: number | null
}
export interface MoveRow {
  ply: number; color: Color; san: string; uci: string; fen_before: string
  cp: number | null; mate: number | null; win: number; drop_pct: number; accuracy: number; label: Label; phase: Phase
  theme: string | null; theme_name: string | null; comment: string | null
  best_uci: string | null; best_san: string | null; best_line: string | null; refutation: string | null
  clock: number | null; spent: number | null
}
export interface Side {
  accuracy: number | null; labels: Record<Exclude<Label, 'book'>, number>; spent: number | null; phases: Record<Phase, number | null>
}
export interface GameSummary {
  sides: Record<Color, Side>; story: string[]; decisive: number | null
  moments: { ply: number; text: string; label: Label; drop: number; color: Color }[]
  lesson: { name: string; advice: string; count: number } | null
}
export interface GameReport extends GameRow { moves: MoveRow[]; start_fen: string; report: GameSummary | null }
export interface Weakness {
  theme: string; name: string; advice: string; share: number; count: number; games: number
  rate: number; recent_rate: number; previous_rate: number | null
  examples: { game_id: number; ply: number; san: string; best_san: string }[]
}
export type Period = 'recent' | 'year' | 'all'
export type Cadence = 'all' | 'rapid' | 'blitz' | 'bullet' | 'daily'
export interface Bucket { key: string; name: string; games: number; score: number | null }
export interface OpeningRow {
  name: string; color: Color; games: number; score: number | null; accuracy: number | null; win_after_opening: number | null
}
export interface Report {
  min_games: number; cadences: Cadence[]
  overview: {
    games: number; analyzed: number; wins: number; draws: number; losses: number; score: number | null
    accuracy: number | null; their_accuracy: number | null; blunders: number | null; their_blunders: number | null; since: string | null
  }
  insights: Insight[]
  ratings: { cadence: Cadence; games: number; current: number; start: number; peak: number; peak_at: string; points: { at: string; elo: number }[] }[]
  profile: { key: string; name: string; hint: string; mine: number; theirs: number; count: number; clear: boolean }[]
  history: { game_id: number; played_at: string; accuracy: number; outcome: Outcome; opponent: string; blunders: number }[]
  monthly: { month: string; games: number; score: number | null; accuracy: number | null }[]
  weaknesses: Weakness[]
  errors: {
    total: number; squares: number[]
    phases: { phase: Phase; moves: number; accuracy: number | null; their_accuracy: number | null; errors: number }[]
    pieces: { key: string; name: string; moves: number; rate: number; errors: number }[]
    by_move: { name: string; moves: number; rate: number; their_rate: number }[]
    motifs: { key: string; name: string; missed: number; suffered: number }[]
  }
  timing: {
    by_spent: { name: string; moves: number; rate: number }[]; by_clock: { name: string; moves: number; rate: number }[]
    pace: { phase: Phase; mine: number; theirs: number }[]
    slots: { day: string; part: string; games: number; score: number | null }[]
    session: Bucket[]; after: Bucket[]; left_when_losing: number | null; left_moves: number
  }
  openings: OpeningRow[]
  habits: { castling: Bucket[]; queen: Bucket[] }
  results: {
    colors: Bucket[]; endings: Record<'win' | 'draw' | 'loss', Record<string, number>>
    gaps: (Bucket & { expected: number | null })[]; lengths: Bucket[]; cadences: Bucket[]
    records: { name: string; value: string; detail: string | null; game_id: number | null; at: string | null }[]
  }
  focus: Focus | null
  past_focuses: { theme: string; name: string; baseline: number; final: number; mastered: number; ended_at: string }[]
  puzzles: { total: number; fresh: number; mastered: number; due: number }
}
export interface OpeningTree {
  color: Color; fen: string; line: { san: string; label: string; uci: string }[]; games: number; score: number | null
  your_turn: boolean; name: string | null
  moves: { san: string; label: string; uci: string; games: number; wins: number; draws: number; losses: number; score: number }[]
  recent: { id: number; opponent: string; outcome: Outcome; played_at: string }[]
}
export interface GameFilter { outcome: 'all' | 'win' | 'loss' | 'draw'; todo: boolean; q: string }
export interface Puzzle {
  id: number; fen: string; theme: string; theme_name: string; is_focus: boolean; steps: number
  played_san: string; game_id: number; ply: number; opponent: string; played_at: string; reps: number; lapses: number
}
export interface NextPuzzle { puzzle: Puzzle | null; due: number; total: number; next_due_at: string | null }
export interface Feedback { label: Label; san: string; text: string | null; reveal: string | null; theme: string | null; is_focus: boolean }
export interface Live {
  id: number; user_color: Color; elo: number; cadence: Rival; guided: boolean; fen: string; moves: string[]; sans: string[]; check: boolean
  status: 'playing' | 'finished'; result: string | null; reason: string | null; outcome: Outcome; pending: string | null
  hints: number; takebacks: number; game_id: number | null; rating_before: number | null; rating_after: number | null
  warmup: EngineRequest[]
  feedback: Feedback | null; threat: { text: string; arrow: [string, string] } | null
}
export interface Hint { level: number; text: string; squares: string[] }

async function call<T>(path: string, body?: unknown): Promise<T> {
  // La personne a changé dans un autre onglet : cette page va se recharger, et n'envoie plus rien d'ici là.
  if (account?.changed()) throw new Error(t.account.signInAgain)
  const token = account?.token() ?? null
  const headers = {
    'Accept-Language': language,      // le serveur rédige dans la langue de l'interface
    ...(token && { Authorization: `Bearer ${token}` }),
  }
  const init: RequestInit =
    body === undefined ? { headers, cache: 'no-store' }
      : body instanceof FormData ? { method: 'POST', headers, body }
        : { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  let response: Response
  try {
    response = await fetch(`${import.meta.env.BASE_URL}api${path}`, init)
  } catch {
    throw new Error(account ? t.account.offline : t.errorNotes.serverDown)
  }
  if (response.status === 401) account?.refused(token)      // session finie : retour à la connexion, sur une page neuve
  if (!response.ok) {
    const detail = await response.json().then((d) => d.detail, () => null)
    throw new Error(typeof detail === 'string' ? detail : t.errorNotes.server)
  }
  return response.json()
}

/** Requête qui peut réclamer des calculs : on répond avec Stockfish jusqu'à obtenir le résultat. */
async function callWithEngine<T>(path: string, body: object = {}, priority: Priority = 'now'): Promise<T> {
  const evals: Record<string, EngineAnswer> = {}
  for (;;) {
    const result = await call<T | { need: EngineRequest[] }>(path, { ...body, evals })
    if (!(result && typeof result === 'object' && 'need' in result)) return result
    Object.assign(evals, await answerAll(result.need, priority))
  }
}

const zone = new URLSearchParams({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? '' }).toString()

export const api = {
  status: () => call<Status>('/status'),
  today: () => call<Today>('/today?' + zone),
  insights: (period: Period, cadence: Cadence) => call<Report>(`/insights?period=${period}&cadence=${cadence}&${zone}`),
  openings: (color: Color, line: string[], period: Period, cadence: Cadence) =>
    call<OpeningTree>('/openings?' + new URLSearchParams({ color, line: line.join(' '), period, cadence })),
  setProfile: (username: string) => call<{ username: string; added: number; remaining: number }>('/profile', { username }),
  deleteAccount: (email: string) => call<{ ok: true }>('/account/delete', { email }),
  signOut: (everywhere: boolean) => call<{ ok: true }>('/account/sign-out', { everywhere }),
  sync: () => call<{ added: number; remaining: number }>('/sync', {}),
  games: (limit: number, { outcome, todo, q }: GameFilter) =>
    call<GameRow[]>('/games?' + new URLSearchParams({ limit: String(limit), q, todo: String(todo), ...(outcome !== 'all' && { outcome }) })),
  game: (id: number) => call<GameReport>(`/games/${id}`),
  reviewed: (id: number) => call(`/games/${id}/reviewed`, {}),
  retry: () => call<{ retried: number }>('/games/retry', {}),
  uploadPgn: (file: File, player: string) => {
    const form = new FormData()
    form.append('file', file)
    form.append('player', player)
    return call<{ added: number[]; skipped: number }>('/games/pgn', form)
  },
  nextAnalysis: (exclude: number[]) =>
    call<{ game: { id: number } | null }>('/analysis/next?' + exclude.map((id) => `exclude=${id}`).join('&')),
  analyze: (id: number) => callWithEngine<{ ok: true }>(`/analysis/${id}`, {}, 'background'),
  nextPuzzle: (exclude?: number) => call<NextPuzzle>('/puzzles/next' + (exclude ? `?exclude=${exclude}` : '')),
  puzzleMove: (id: number, step: number, uci: string) =>
    callWithEngine<{ correct: boolean; done: boolean; reply: string | null }>(`/puzzles/${id}/move`, { step, uci }),
  puzzleHint: (id: number, step: number) => call<{ text: string; square: string }>(`/puzzles/${id}/hint?step=${step}`),
  puzzleSolution: (id: number) =>
    call<{ moves: string[]; line: string; comment: string | null; advice: string }>(`/puzzles/${id}/solution`),
  puzzleResult: (id: number, success: boolean, hinted: boolean) =>
    call<{ interval_days: number }>(`/puzzles/${id}/result`, { success, hinted }),
  newLive: (color: Color, elo: number | null, cadence: Rival, guided: boolean) =>
    callWithEngine<Live>('/live', { color, elo, cadence, guided, seed: Math.random().toString(36).slice(2) }),
  live: (id: number) => call<Live>(`/live/${id}`),
  liveMove: (id: number, uci: string) => callWithEngine<Live>(`/live/${id}/move`, { uci }),
  liveConfirm: (id: number) => callWithEngine<Live>(`/live/${id}/confirm`),
  liveTakeback: (id: number) => call<Live>(`/live/${id}/takeback`, {}),
  liveHint: (id: number, level: number) => callWithEngine<Hint>(`/live/${id}/hint?level=${level}`),
  liveResign: (id: number) => call<Live>(`/live/${id}/resign`, {}),
}
