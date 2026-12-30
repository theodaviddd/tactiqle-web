import type { Color, Label, Outcome } from '@/api'
import { locale, t } from '@/i18n'

export const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/** L'année n'apparaît que si ce n'est pas celle en cours. */
export const shortDate = (iso: string) => {
  const date = new Date(iso)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year })
}

export const decimal = (n: number, digits = 1) =>
  n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const monthName = (m: string) => new Date(m + '-15').toLocaleDateString(locale, { month: 'long', year: 'numeric' })

export const outcomeClass = (o: Outcome) =>
  o === 'win' ? 'text-good' : o === 'loss' ? 'text-destructive' : 'text-muted-foreground'

export const opponentOf = (g: { white: string; black: string; user_color: Color | null }) =>
  g.user_color === 'white' ? g.black : g.user_color === 'black' ? g.white : `${g.white} – ${g.black}`

/** « 24… Cc3 » : le numéro du coup, puis le coup, comme dans un livre. */
export const moveName = (ply: number, san: string) => `${Math.ceil(ply / 2)}${ply % 2 ? '.' : '…'}\u00a0${san}`

export const labels: Record<Label, { text: string; mark: string; className: string }> = {
  book: { text: t.labels.book, mark: '', className: 'text-muted-foreground' },
  best: { text: t.labels.best, mark: '', className: 'text-good' },
  good: { text: t.labels.good, mark: '', className: 'text-foreground' },
  inaccuracy: { text: t.labels.inaccuracy, mark: '?!', className: 'text-warning' },
  mistake: { text: t.labels.mistake, mark: '?', className: 'text-destructive' },
  blunder: { text: t.labels.blunder, mark: '??', className: 'text-destructive' },
}

export function evalText(cp: number | null, mate: number | null): string {
  if (mate !== null) return mate === 0 ? t.mate : t.mateIn(Math.abs(mate))
  if (cp === null) return t.mate
  return (cp > 0 ? '+' : cp < 0 ? '−' : '') + decimal(Math.abs(cp) / 100)
}

export function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return t.minutes(minutes)
  return t.hours(Math.floor(minutes / 60), String(minutes % 60).padStart(2, '0'))
}
