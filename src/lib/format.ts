import type { Cadence, Color, Label, Outcome, Phase } from '@/api'

/** L'année n'apparaît que si ce n'est pas celle en cours. */
export const shortDate = (iso: string) => {
  const date = new Date(iso)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year })
}

export const decimal = (n: number, digits = 1) =>
  n.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const plural = (n: number, one: string, many = one + 's') => `${n} ${n > 1 ? many : one}`

export const phaseNames: Record<Phase, string> = { opening: 'Ouverture', middlegame: 'Milieu de jeu', endgame: 'Finale' }

export const cadenceNames: Record<Cadence, string> = { all: 'Toutes', rapid: 'Rapide', blitz: 'Blitz', bullet: 'Bullet', daily: 'Par jour' }

export const monthName = (m: string) => new Date(m + '-15').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })

export const outcomeText: Record<'win' | 'loss' | 'draw', string> = { win: 'Victoire', loss: 'Défaite', draw: 'Nulle' }

export const outcomeClass = (o: Outcome) =>
  o === 'win' ? 'text-good' : o === 'loss' ? 'text-destructive' : 'text-muted-foreground'

export const opponentOf = (g: { white: string; black: string; user_color: Color | null }) =>
  g.user_color === 'white' ? g.black : g.user_color === 'black' ? g.white : `${g.white} – ${g.black}`

export const labels: Record<Label, { text: string; mark: string; className: string }> = {
  book: { text: 'Théorie', mark: '', className: 'text-muted-foreground' },
  best: { text: 'Meilleur coup', mark: '', className: 'text-good' },
  good: { text: 'Bon coup', mark: '', className: 'text-foreground' },
  inaccuracy: { text: 'Imprécision', mark: '?!', className: 'text-warning' },
  mistake: { text: 'Erreur', mark: '?', className: 'text-destructive' },
  blunder: { text: 'Gaffe', mark: '??', className: 'text-destructive' },
}

export function evalText(cp: number | null, mate: number | null): string {
  if (mate !== null) return mate === 0 ? 'Mat' : `Mat en ${Math.abs(mate)}`
  if (cp === null) return 'Mat'
  return (cp > 0 ? '+' : cp < 0 ? '−' : '') + decimal(Math.abs(cp) / 100)
}

export function duration(ms: number): string {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`
}
