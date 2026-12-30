import { useQueryClient } from '@tanstack/react-query'
import { Pause, Play } from 'lucide-react'
import type { Status } from '@/api'
import { runAnalysis, setPaused, useAnalysis } from '@/lib/analysis'
import { duration, plural } from '@/lib/format'

/** Avancement de l'analyse, toujours au même endroit pour ne jamais décaler les pages. */
export function AnalysisStatus({ status }: { status: Status }) {
  const client = useQueryClient()
  const { error, paused, pace } = useAnalysis()
  const { pending, done, months_left } = status
  const importing = status.username !== null && months_left > 0
  if (!pending && !importing) return null

  const resume = () => {
    setPaused(false)
    void runAnalysis(() => client.invalidateQueries({ queryKey: ['status'] }))
  }
  const stopped = paused || !!error
  const total = done + pending
  const detail = error ? `Arrêtée. ${error}` : paused ? 'En pause.'
    : importing ? `Import de l'historique, encore ${plural(months_left, 'mois', 'mois')}.`
      : pace !== null && pending > 5 ? `Encore ${duration(pace * pending)}, onglet ouvert.` : 'Garde cet onglet ouvert.'
  return (
    <div className="appear rounded-2xl p-3.5" style={{ background: 'var(--field-soft)' }}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1" role={error ? 'alert' : 'status'}>
          <p className="text-sm font-semibold tabular-nums">{done} parties analysées sur {total}</p>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--field-muted)' }}>{detail}</p>
        </div>
        {pending > 0 && (
          <button onClick={stopped ? resume : () => setPaused(true)} aria-label={stopped ? "Reprendre l'analyse" : "Mettre l'analyse en pause"}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 transition duration-200 hover:bg-white/20 active:scale-95">
            {stopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-black/25" aria-hidden>
        <div className="h-full rounded-full bg-mandarin transition-[width] duration-1000 ease-smooth" style={{ width: `${(100 * done) / Math.max(1, total)}%` }} />
      </div>
    </div>
  )
}
