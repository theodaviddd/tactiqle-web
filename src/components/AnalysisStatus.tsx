import { useQueryClient } from '@tanstack/react-query'
import { Pause, Play } from 'lucide-react'
import type { Status } from '@/api'
import { t } from '@/i18n'
import { runAnalysis, setPaused, useAnalysis } from '@/lib/analysis'
import { duration } from '@/lib/format'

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
  const detail = error ? t.analysis.stopped(error) : paused ? t.analysis.paused
    : importing ? t.analysis.importing(months_left)
      : pace !== null && pending > 5 ? t.analysis.left(duration(pace * pending)) : t.analysis.keepOpen
  return (
    <div className="appear border-t border-foreground/30 pt-3.5">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1" role={error ? 'alert' : 'status'}>
          <p className="text-base font-bold tabular-nums">{t.analysis.done(done, total)}</p>
          <p className="mt-0.5 text-sm" style={{ color: 'var(--field-muted)' }}>{detail}</p>
        </div>
        {pending > 0 && (
          <button onClick={stopped ? resume : () => setPaused(true)} aria-label={stopped ? t.analysis.resume : t.analysis.pause}
            className="flex h-11 w-11 shrink-0 items-center justify-center border border-input transition duration-200 hover:border-foreground">
            {stopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      <div className="mt-3 h-1 bg-secondary" aria-hidden>
        <div className="h-full bg-mandarin transition-[width] duration-1000 ease-smooth" style={{ filter: 'url(#crayon)', width: `${(100 * done) / Math.max(1, total)}%` }} />
      </div>
    </div>
  )
}
