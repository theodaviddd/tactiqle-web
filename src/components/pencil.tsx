/** Le crayon orange du coach : ronds, traits, flèches, bâtons et mots écrits dans la marge. L'encre est à toi, le crayon est à lui. */
import { cn } from '@/lib/utils'

const stroke = { fill: 'none', stroke: 'var(--pencil)', strokeLinecap: 'round', strokeLinejoin: 'round' } as const
const rough = { filter: 'url(#crayon)' }

/** Le grain du trait, posé une seule fois dans la page. */
export function PencilDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        <filter id="crayon" x="-5%" y="-30%" width="110%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" />
        </filter>
      </defs>
    </svg>
  )
}

/** Un trait sous le dernier mot, ou sous toute la ligne. */
export function Underline({ children, twice = false, className }: { children: React.ReactNode; twice?: boolean; className?: string }) {
  return (
    <span className={cn('relative inline-block', className)}>
      {children}
      <svg aria-hidden viewBox="0 0 100 14" preserveAspectRatio="none" className="pointer-events-none absolute -bottom-[0.16em] left-0 h-[0.3em] min-h-[9px] w-full overflow-visible" style={rough}>
        <path d={`M0 6Q38 0 ${twice ? '99 3.5M7 12.5Q46 7 88 10' : '99 4'}`} {...stroke} strokeWidth="max(2.5px, 0.085em)" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  )
}

/** Titre de page : le dernier mot est souligné, comme sur une copie corrigée. */
export function Title({ children, className, twice }: { children: string; className?: string; twice?: boolean }) {
  const cut = children.trimEnd().replace(/\s([?!.…])$/, '\u00a0$1').lastIndexOf(' ')
  return <h1 className={className}>{children.slice(0, cut + 1)}<Underline twice={twice}>{children.slice(cut + 1)}</Underline></h1>
}

/** Un mot entouré. Le parent est en position relative. */
export function Ring({ className, style, width = 3 }: { className?: string; style?: React.CSSProperties; width?: number }) {
  return (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className={cn('pointer-events-none absolute overflow-visible', className)} style={{ ...rough, ...style }}>
      <path d="M44 3Q3 2 2 48Q2 97 50 97Q99 95 98 47Q96 2 34 7" {...stroke} strokeWidth={width} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Tick({ className, label }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('overflow-visible', className)} style={rough} role={label ? 'img' : undefined} aria-label={label} aria-hidden={!label}>
      <path d="M5 21l11 13L37 5" {...stroke} strokeWidth={5} />
    </svg>
  )
}

/** Des bâtons barrés par cinq. Au-delà de quarante, on ne compte plus : c'est à l'appelant de changer d'échelle. */
export function Tally({ count, size = 46, className }: { count: number; size?: number; className?: string }) {
  const groups = Array.from({ length: Math.ceil(count / 5) }, (_, g) => Math.min(5, count - g * 5))
  return (
    <span aria-hidden className={cn('flex flex-wrap gap-x-3 gap-y-3', className)} style={{ minHeight: size }}>
      {groups.map((n, g) => (
        <svg key={g} viewBox="0 0 74 54" height={size} width={(size * 74) / 54} className="overflow-visible" style={rough}>
          {Array.from({ length: n }, (_, k) => (
            <path key={k} {...stroke} strokeWidth={5}
              d={k < 4 ? `M${14 + k * 15} ${2 + ((g * 5 + k) % 3) * 3}L${11 + k * 15} ${52 - ((g + k) % 2) * 4}` : 'M1 43L71 11'} />
          ))}
        </svg>
      ))}
    </span>
  )
}

/** Ce que le coach écrit à la main. Un long texte reste lisible : il repasse en caractères d'imprimerie. */
export function Coach({ children, className, as: Tag = 'p' }: { children: string; className?: string; as?: 'p' | 'span' }) {
  const long = children.length > 190
  return <Tag className={cn(Tag === 'span' && 'inline-block', long ? 'italic text-warning' : cn('coach', children.length > 95 && 'coach-small'), className)}>{children}</Tag>
}

/** Position d'une case dans l'échiquier, en huitièmes, vue du camp qui joue. */
type Side = 'white' | 'black'
export const at = (square: string, side: Side): [number, number] => {
  const file = 'abcdefgh'.indexOf(square[0]), rank = Number(square[1])
  return side === 'white' ? [file, 8 - rank] : [7 - file, rank - 1]
}

/** Un rond autour d'une case. `u` : côté d'une case en pixels. */
export function circlePath(square: string, side: Side, u: number) {
  const [x, y] = at(square, side), k = u / 43
  const q = (a: number, b: number) => `${(x * u + a * k).toFixed(1)} ${(y * u + b * k).toFixed(1)}`
  return `M${q(20, 1)}Q${q(-3, 2)} ${q(1, 24)}Q${q(4, 44)} ${q(24, 42)}Q${q(44, 40)} ${q(42, 18)}Q${q(39, -2)} ${q(13, 3)}`
}

export function arrowPath(from: string, to: string, side: Side, u: number) {
  const centre = (s: string) => at(s, side).map((n) => n * u + u / 2)
  const [x1, y1] = centre(from), [x2, y2] = centre(to)
  const angle = Math.atan2(y2 - y1, x2 - x1), length = Math.hypot(x2 - x1, y2 - y1), tip = length - u * 0.3
  const p = (r: number, side: number) => [x1 + Math.cos(angle) * r - Math.sin(angle) * side, y1 + Math.sin(angle) * r + Math.cos(angle) * side].map((n) => n.toFixed(1)).join(' ')
  return `M${p(u * 0.36, 0)}Q${p(length / 2, u * 0.14)} ${p(tip, 0)}M${p(tip - u * 0.3, u * 0.28)}L${p(tip, 0)}L${p(tip - u * 0.32, -u * 0.26)}`
}
