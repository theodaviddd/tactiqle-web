/** File d'analyse : tant qu'un onglet est ouvert, il analyse les parties en attente. */
import { useSyncExternalStore } from 'react'
import { api } from '@/api'
import { t } from '@/i18n'
import { personal } from '@/lib/session'

interface State {
  running: boolean
  paused: boolean
  error: string | null
  /** Durée moyenne d'une partie, en ms, pour estimer le temps restant. */
  pace: number | null
}

const PAUSE_KEY = personal('tactiqle-analysis-paused')
/** Deux parties de front : quand l'une n'a plus que quelques positions à creuser, l'autre occupe les moteurs. */
const PARALLEL = 2

let state: State = { running: false, paused: localStorage.getItem(PAUSE_KEY) === '1', error: null, pace: null }
const listeners = new Set<() => void>()
const set = (next: Partial<State>) => { state = { ...state, ...next }; listeners.forEach((l) => l()) }

export const useAnalysis = () =>
  useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)

async function drain(onProgress: () => void) {
  const busy = new Set<number>()
  const start = Date.now()
  let done = 0
  let failed = false
  // Choisir une partie est fait à tour de rôle, sinon deux lignes prendraient la même.
  let picking: Promise<unknown> = Promise.resolve()
  const pick = () => {
    const next = picking.then(async () => {
      const { game } = await api.nextAnalysis([...busy])
      if (game) busy.add(game.id)
      return game
    })
    picking = next.catch(() => undefined)
    return next
  }
  async function lane() {
    while (!state.paused && !failed) {
      const game = await pick()
      if (!game) return
      try {
        await api.analyze(game.id)
      } catch (e) {
        failed = true
        throw e
      } finally {
        busy.delete(game.id)
      }
      done++
      set({ pace: (Date.now() - start) / done })
      onProgress()
    }
  }
  const results = await Promise.allSettled(Array.from({ length: PARALLEL }, lane))
  const broken = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
  if (broken) throw broken.reason
}

export async function runAnalysis(onProgress: () => void) {
  if (state.running || state.paused) return
  set({ running: true, error: null })
  try {
    // Un seul onglet à la fois ; les autres attendent leur tour. Verrou absent hors HTTPS.
    if (navigator.locks) await navigator.locks.request('tactiqle-analysis', () => drain(onProgress))
    else await drain(onProgress)
    set({ running: false })
  } catch (e) {
    set({ running: false, error: e instanceof Error ? e.message : t.errorNotes.analysis })
  }
  onProgress()
}

/** La partie en cours se termine, puis la file s'arrête, même après un rechargement de la page. */
export function setPaused(paused: boolean) {
  if (paused) localStorage.setItem(PAUSE_KEY, '1')
  else localStorage.removeItem(PAUSE_KEY)
  set({ paused })
}
