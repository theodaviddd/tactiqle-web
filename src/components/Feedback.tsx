import { AlertTriangle } from 'lucide-react'
import { t } from '@/i18n'

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null
  return (
    <p role="alert" className="rise flex items-start gap-2.5 rounded-xl bg-destructive/10 px-4 py-3">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" aria-hidden />
      {error instanceof Error ? error.message : t.errorNotes.unknown}
    </p>
  )
}
