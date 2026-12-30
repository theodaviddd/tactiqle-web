/**
 * Stockfish dans le navigateur. Le serveur envoie des positions, on lui rend des évaluations.
 * Les coups « humains » sont confiés à Maia (`human.ts`).
 *
 * Version « lite single » : 1,8 Mo, et aucun en-tête HTTP particulier à configurer.
 * Un moteur par Web Worker, plusieurs en parallèle.
 */
import scriptUrl from 'stockfish/bin/stockfish-19-lite-single.js?url'
import wasmUrl from 'stockfish/bin/stockfish-19-lite-single.wasm?url'
import { humanPolicy } from './human'

type StockfishRequest = { key: string; fen: string } & ({ nodes: number; multipv: number } | { elo: number })
export type EngineRequest = StockfishRequest | { key: string; fen: string; human: number }
export type EngineAnswer = { lines?: { cp: number | null; mate: number | null; pv: string[] }[]; move?: string; policy?: Record<string, number> }
/** Une partie en cours passe toujours devant les analyses de fond. */
export type Priority = 'now' | 'background'

const CORES = navigator.hardwareConcurrency || 2
// La moitié des petits processeurs, le quart des gros : l'ordinateur doit rester utilisable.
const POOL_SIZE = Math.max(1, CORES < 16 ? Math.min(4, Math.floor(CORES / 2)) : Math.min(8, Math.floor(CORES / 4)))
const PV_LENGTH = 12        // le serveur ne regarde pas plus loin
const TIMEOUT = 60_000
const CACHE_SIZE = 2000

class EngineError extends Error {
  constructor() { super('Stockfish ne démarre pas dans ce navigateur. Recharge la page, ou essaie un navigateur plus récent.') }
}

class Engine {
  private worker: Worker
  private onLine: (line: string) => void = () => undefined
  private fail: (e: Error) => void = () => undefined
  private ready: Promise<unknown>

  constructor() {
    const wasm = new URL(wasmUrl, location.href).href
    this.worker = new Worker(`${scriptUrl}#${encodeURIComponent(wasm)}`)
    this.worker.onmessage = (e) => this.onLine(String(e.data))
    this.worker.onerror = () => this.fail(new EngineError())
    this.ready = this.exchange(['uci'], 'uciok').then(() => this.exchange(['setoption name Hash value 16', 'isready'], 'readyok'))
    this.ready.catch(() => undefined)
  }

  /** Envoie des commandes et rend les lignes reçues jusqu'à `until` compris. */
  private exchange(commands: string[], until: string): Promise<string[]> {
    return new Promise((resolve, reject) => {
      const lines: string[] = []
      const timer = setTimeout(() => this.fail(new EngineError()), TIMEOUT)
      this.fail = (e) => { clearTimeout(timer); reject(e) }
      this.onLine = (line) => {
        lines.push(line)
        if (line.startsWith(until)) { clearTimeout(timer); resolve(lines) }
      }
      commands.forEach((c) => this.worker.postMessage(c))
    })
  }

  async run(req: StockfishRequest): Promise<EngineAnswer> {
    await this.ready
    if ('elo' in req) {
      const out = await this.exchange([
        'setoption name MultiPV value 1', 'setoption name UCI_LimitStrength value true',
        `setoption name UCI_Elo value ${req.elo}`, `position fen ${req.fen}`, 'go movetime 400',
      ], 'bestmove')
      return { move: out[out.length - 1].split(' ')[1] }
    }
    const out = await this.exchange([
      'setoption name UCI_LimitStrength value false', `setoption name MultiPV value ${req.multipv}`,
      `position fen ${req.fen}`, `go nodes ${req.nodes}`,
    ], 'bestmove')
    const lines: NonNullable<EngineAnswer['lines']> = []
    for (const line of out) {
      // Les scores « lowerbound / upperbound » sont provisoires.
      const m = /^info .*?\bmultipv (\d+) .*?\bscore (cp|mate) (-?\d+) (?!lowerbound|upperbound).*?\bpv (.+)$/.exec(line)
      if (!m) continue
      const value = Number(m[3])
      lines[Number(m[1]) - 1] = {
        cp: m[2] === 'cp' ? value : null, mate: m[2] === 'mate' ? value : null,
        pv: m[4].trim().split(' ').slice(0, PV_LENGTH),
      }
    }
    return { lines: lines.filter(Boolean) }
  }

  stop() { this.worker.terminate() }
}

interface Job { req: StockfishRequest; resolve: (a: EngineAnswer) => void; reject: (e: unknown) => void }

const waiting: Record<Priority, Job[]> = { now: [], background: [] }
const idle: Engine[] = []
let running = 0
const cache = new Map<string, Promise<EngineAnswer>>()

function pump() {
  while (running < POOL_SIZE) {
    const job = waiting.now.shift() ?? waiting.background.shift()
    if (!job) return
    running++
    const engine = idle.pop() ?? new Engine()
    engine.run(job.req).then(
      (answer) => { idle.push(engine); job.resolve(answer) },
      (error) => { engine.stop(); job.reject(error) },
    ).finally(() => { running--; pump() })
  }
}

function ask(req: EngineRequest, priority: Priority): Promise<EngineAnswer> {
  const known = cache.get(req.key)
  if (known) {
    // Déjà en file pour une analyse de fond, mais attendu maintenant : on le fait passer devant.
    const at = priority === 'now' ? waiting.background.findIndex((j) => j.req.key === req.key) : -1
    if (at >= 0) waiting.now.push(...waiting.background.splice(at, 1))
    return known
  }
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value!)
  const answer: Promise<EngineAnswer> = 'human' in req ? humanPolicy(req.fen, req.human).then((policy) => ({ policy }))
    : new Promise((resolve, reject) => waiting[priority].push({ req, resolve, reject }))
  cache.set(req.key, answer)
  answer.catch(() => cache.delete(req.key))
  pump()
  return answer
}

export async function answerAll(requests: EngineRequest[], priority: Priority): Promise<Record<string, EngineAnswer>> {
  const answers = await Promise.all(requests.map((r) => ask(r, priority)))
  return Object.fromEntries(requests.map((r, i) => [r.key, answers[i]]))
}

/** Calcule d'avance, sans attendre le résultat. */
export function warmUp(requests: EngineRequest[]) {
  requests.forEach((r) => ask(r, 'now').catch(() => undefined))
}
