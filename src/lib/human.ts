/** L'adversaire humain : ce que des joueurs d'un niveau donné joueraient dans une position. */
import type { Question, Reply } from './maia.worker'

let worker: Worker | null = null
let count = 0
const waiting = new Map<number, { resolve: (p: Record<string, number>) => void; reject: (e: Error) => void }>()

function fail() {
  // On repart d'un travailleur neuf au prochain essai : le modèle a pu mal se télécharger.
  worker?.terminate()
  worker = null
  const lost = [...waiting.values()]
  waiting.clear()
  lost.forEach((w) => w.reject(new Error('Ton adversaire n’a pas pu se charger. Vérifie ta connexion et réessaie.')))
}

/** Charge le modèle (45 Mo, une seule fois, puis gardé par le navigateur) avant d'en avoir besoin. */
export function prepareHuman(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' })
    worker.onerror = fail
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (!data.policy) return fail()
      waiting.get(data.id)?.resolve(data.policy)
      waiting.delete(data.id)
    }
  }
  return worker
}

export function humanPolicy(fen: string, level: number): Promise<Record<string, number>> {
  return new Promise((resolve, reject) => {
    const question: Question = { id: ++count, fen, level }
    waiting.set(question.id, { resolve, reject })
    prepareHuman().postMessage(question)
  })
}
