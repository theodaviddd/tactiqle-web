import { AlertTriangle } from 'lucide-react'
import { t } from '@/i18n'

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="rise flex items-start gap-2.5 border-y border-destructive/50 py-3 text-destructive">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
      {error instanceof Error ? error.message : t.errorNotes.unknown}
    </p>
  )
}
