/** Graphiques : l'encre ivoire pour toi, du gris pour les autres, le crayon orange pour ce qui te coûte. Le détail au survol. */
import { useLayoutEffect, useRef, useState } from 'react'
import { Ring } from '@/components/pencil'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'
import { decimal } from '@/lib/format'

function useWidth() {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  return [box, width] as const
}

function niceTicks(min: number, max: number, wanted = 4) {
  const raw = (max - min) / wanted || 1
  const power = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((s) => s * power).find((s) => s >= raw) ?? raw
  const start = Math.floor(min / step) * step
  const ticks = []
  for (let t = start; t < max + step; t += step) ticks.push(Math.round(t * 100) / 100)
  return ticks
}

const tip = 'pointer-events-none z-20 w-max max-w-[15rem] bg-foreground px-3 py-2 text-sm text-background'

export function Legend({ items }: { items: { name: string; color: string; line?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-base text-muted-foreground">
      {items.map((i) => (
        <li key={i.name} className="flex items-center gap-2">
          <span aria-hidden className={i.line ? 'h-0.5 w-4' : 'h-3 w-3'} style={{ background: i.color }} />{i.name}
        </li>
      ))}
    </ul>
  )
}

export interface LinePoint { key: string; y: number; dot?: number; caption: React.ReactNode }

/** Courbe à une série. `dot` : valeur brute, quand la ligne est une moyenne. */
export function LineChart({ points, label, height = 230, ends, max }: {
  points: LinePoint[]; label: string; height?: number; ends?: [string, string]; max?: number
}) {
  const [box, width] = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const values = points.flatMap((p) => (p.dot === undefined ? [p.y] : [p.y, p.dot]))
  const ticks = niceTicks(Math.min(...values), Math.max(...values)).filter((t) => max === undefined || t <= max)
  const [low, high] = [ticks[0], Math.max(ticks[ticks.length - 1], ...values)]
  const left = 40, right = 10, top = 10
  const x = (i: number) => left + (i / Math.max(1, points.length - 1)) * (width - left - right)
  const y = (v: number) => top + (1 - (v - low) / (high - low)) * (height - top - 10)
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join('')
  const at = hover === null ? null : Math.min(hover, points.length - 1)
  const last = points.length - 1

  return (
    <figure>
      <div ref={box} className="relative touch-pan-y" style={{ height }} role="img" tabIndex={0} aria-label={t.charts.keys(label)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setHover(Math.max(0, Math.min(last, Math.round(((e.clientX - r.left - left) / (width - left - right)) * last))))
        }}
        onPointerLeave={() => setHover(null)} onBlur={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') setHover(Math.max(0, (at ?? last) - 1))
          if (e.key === 'ArrowRight') setHover(Math.min(last, (at ?? last) + 1))
        }}>
        {width > 0 && (
          <svg width={width} height={height} className="block" aria-hidden>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={left} x2={width - right} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
                <text x={left - 8} y={y(t)} dy="0.35em" textAnchor="end" className="fill-muted-foreground text-xs tabular-nums">{t}</text>
              </g>
            ))}
            {points.map((p, i) => p.dot !== undefined && <circle key={p.key} cx={x(i)} cy={y(p.dot)} r={3} fill="var(--other)" className="appear" />)}
            <path d={path} pathLength={1} className="draw" fill="none" stroke="var(--series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {at !== null && <line x1={x(at)} x2={x(at)} y1={top} y2={height - 10} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />}
            <circle cx={x(at ?? last)} cy={y(points[at ?? last].y)} r={4} fill="var(--series)" />
            <circle cx={x(at ?? last)} cy={y(points[at ?? last].y)} r={9} fill="none" stroke="var(--pencil)" strokeWidth={3} style={{ filter: 'url(#crayon)' }} />
          </svg>
        )}
        {at !== null && (
          <div className={cn(tip, 'absolute')} style={{
            left: Math.max(0, Math.min(width - 240, x(at) - 120)), width: 240,
            ...(y(points[at].y) > height / 2 ? { top: 0 } : { bottom: 0 }),
          }}>{points[at].caption}</div>
        )}
      </div>
      {ends && <p className="mt-1 flex justify-between pl-10 text-base text-muted-foreground"><span>{ends[0]}</span><span>{ends[1]}</span></p>}
    </figure>
  )
}

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 3) return null
  const low = Math.min(...values), span = Math.max(...values) - low || 1
  const at = (v: number, i: number) => `${(i / (values.length - 1)) * 100},${34 - ((v - low) / span) * 30}`
  return (
    <svg viewBox="0 0 100 38" preserveAspectRatio="none" aria-hidden className={cn('block h-12 w-full overflow-visible', className)}>
      <polyline points={values.map(at).join(' ')} fill="none" stroke="var(--series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export interface Row { key: string; name: string; value: number | null; text?: string; note?: string; mark?: number | null; tone?: string }

/** Barres horizontales, une par ligne. `mark` : repère de comparaison sur la même échelle. */
export function Rows({ rows, max, middle }: { rows: Row[]; max?: number; middle?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value ?? 0), 1)
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5">
          <span className="min-w-0">{r.name}{r.note && <span className="ml-2 text-base italic text-muted-foreground">{r.note}</span>}</span>
          <span className="font-bold tabular-nums">{r.text ?? (r.value === null ? '–' : t.percent(r.value))}</span>
          <span aria-hidden className="relative col-span-2 h-2 border-b border-border">
            {!!r.value && <span className="grow-x absolute bottom-0 left-0 h-[7px] transition-[width] duration-500 ease-smooth" style={{ width: `${Math.max(1, (100 * r.value) / top)}%`, background: r.tone ?? 'var(--series)', ...((r.tone === 'var(--below)' || r.tone === 'var(--critical)') && { filter: 'url(#crayon)' }) }} />}
            {middle !== undefined && <span className="absolute -inset-y-1 w-px bg-muted-foreground/60" style={{ left: `${(100 * middle) / top}%` }} />}
            {r.mark != null && <span className="absolute -inset-y-1 w-[3px] -translate-x-1/2 bg-[color:var(--other)] ring-2 ring-card" style={{ left: `${(100 * r.mark) / top}%` }} />}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Colonnes ordonnées. `mark` : valeur de tes adversaires. */
export function Columns({ items, height = 170 }: { items: { name: string; value: number; mark?: number; detail: string }[]; height?: number }) {
  const top = Math.max(...items.flatMap((i) => [i.value, i.mark ?? 0]), 1) * 1.15
  const worst = Math.max(...items.map((i) => i.value))
  return (
    <ol className="flex gap-1.5 sm:gap-2.5">
      {items.map((i, n) => (
        <li key={i.name} tabIndex={0} className="group relative min-w-0 flex-1 text-center" aria-label={`${t.pair(i.name, t.percent(decimal(i.value)))}. ${i.detail}`}>
          <span className="relative block border-b border-input" style={{ height }}>
            <span className="grow-y absolute inset-x-[12%] bottom-0 border-2 border-b-0 transition-[height] duration-500 ease-smooth"
              style={{ height: `${(100 * i.value) / top}%`, borderColor: 'var(--pencil)', background: i.value === worst ? 'var(--pencil)' : 'var(--hatch-pencil)', filter: 'url(#crayon)', animationDelay: `${n * 35}ms` }} />
            <span className="absolute inset-x-0 text-base font-bold tabular-nums" style={{ bottom: `calc(${(100 * Math.max(i.value, i.mark ?? 0)) / top}% + 5px)` }}>{decimal(i.value, i.value < 10 ? 1 : 0)}</span>
            {i.mark !== undefined && <span className="absolute inset-x-[4%] h-[3px] bg-foreground ring-2 ring-card" style={{ bottom: `${(100 * i.mark) / top}%` }} />}
          </span>
          <span className="mt-1.5 block text-sm text-muted-foreground sm:text-base">{i.name}</span>
          <span className={cn(tip, 'absolute bottom-full mb-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100',
            n < items.length / 3 ? 'left-0' : n >= (2 * items.length) / 3 ? 'right-0' : 'left-1/2 -translate-x-1/2')} aria-hidden>{i.detail}</span>
        </li>
      ))}
    </ol>
  )
}

/** Toi et tes adversaires, mesure par mesure. */
export function Duel({ rows }: { rows: { key: string; name: string; hint: string; mine: number; theirs: number; clear: boolean }[] }) {
  const low = Math.max(0, Math.floor((Math.min(...rows.flatMap((r) => [r.mine, r.theirs])) - 5) / 10) * 10)
  const at = (v: number) => `${(100 * (v - low)) / (100 - low)}%`
  return (
    <ul className="divide-y">
      {rows.map((r) => {
        const gap = r.mine - r.theirs
        return (
          <li key={r.key} className="grid gap-x-6 gap-y-2 py-3.5 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,15rem)_1fr_4.5rem] sm:items-center">
            <span className="min-w-0"><span className="block font-bold">{r.name}</span><span className="block text-base italic text-muted-foreground">{r.hint}</span></span>
            <span className="relative mx-2 block h-8" role="img" aria-label={t.charts.duel(t.percent(r.mine), t.percent(r.theirs))}>
              <span className="absolute inset-x-0 top-1/2 h-px bg-input" />
              <span className="absolute top-1/2 h-[3px] -translate-y-1/2 transition-all duration-500 ease-smooth" style={{ left: at(Math.min(r.mine, r.theirs)), width: `calc(${at(Math.max(r.mine, r.theirs))} - ${at(Math.min(r.mine, r.theirs))})`, background: gap >= 0 ? 'var(--series)' : 'var(--other)' }} />
              <span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-all duration-500 ease-smooth" style={{ left: at(r.theirs), background: 'var(--other)' }} />
              <span className="absolute top-1/2 h-[1.125rem] w-[1.125rem] -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-all duration-500 ease-smooth" style={{ left: at(r.mine), background: 'var(--series)' }} />
            </span>
            <span className="text-base sm:text-right"><span className="font-bold tabular-nums">{t.percent(r.mine)}</span>
              <span className={cn('ml-2 sm:ml-0 sm:block', !r.clear || !gap ? 'text-muted-foreground' : gap > 0 ? 'text-good' : 'text-destructive')}>{!r.clear || !gap ? t.them(t.percent(r.theirs)) : `${gap > 0 ? '+' : '−'}${Math.abs(gap)} ${t.charts.points}`}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Où tombent tes erreurs, vu de ton camp. */
export function ErrorBoard({ squares }: { squares: number[] }) {
  const [hover, setHover] = useState<number | null>(null)
  const most = Math.max(...squares, 1), total = squares.reduce((a, b) => a + b, 0)
  const name = (i: number) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1)
  const worst = squares.indexOf(most)
  const shown = hover ?? worst
  return (
    <div>
      <div className="board grid grid-cols-8" role="img" aria-label={t.charts.errorBoard(name(worst), most)} onPointerLeave={() => setHover(null)}>
        {Array.from({ length: 64 }, (_, n) => {
          const i = (7 - Math.floor(n / 8)) * 8 + (n % 8)
          return (
            <span key={i} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)} className={cn('relative aspect-square', (Math.floor(n / 8) + n) % 2 && 'hatched')}>
              <span className="absolute inset-0 transition-opacity duration-500" style={{ background: 'var(--below)', opacity: 0.8 * (squares[i] / most) ** 1.2 }} />
              {i === shown && <Ring className="-inset-[6%] z-10 h-[112%] w-[112%] [&>path]:stroke-[color:var(--ink)]" />}
              {n % 8 === 0 && <span className="absolute left-0.5 top-0 bg-[color:var(--paper)] px-0.5 text-xs italic leading-[1.1] text-[color:var(--ink)]">{8 - n / 8}</span>}
              {n >= 56 && <span className="absolute bottom-0 right-0.5 bg-[color:var(--paper)] px-0.5 text-xs italic leading-[1.1] text-[color:var(--ink)]">{'abcdefgh'[n - 56]}</span>}
            </span>
          )
        })}
      </div>
      <p className="mt-5"><strong>{name(shown)}</strong>{t.pair('', t.charts.errorsOf(squares[shown], total))}</p>
    </div>
  )
}

/** Points marqués selon le jour et le moment. Au-dessus de 50 % : l'encre. En dessous : le crayon. */
export function WeekGrid({ slots }: { slots: { day: string; part: string; games: number; score: number | null }[] }) {
  const parts = [...new Set(slots.map((s) => s.part))]
  const days = [...new Set(slots.map((s) => s.day))]
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[20rem] table-fixed border-separate border-spacing-1 text-center text-base">
        <thead><tr><td className="w-12" />{parts.map((p) => <th key={p} className="pb-1 text-sm font-normal italic sm:text-base text-muted-foreground">{p}</th>)}</tr></thead>
        <tbody>{days.map((day) => (
          <tr key={day}>
            <th className="pr-2 text-left font-normal text-muted-foreground">{day.slice(0, 3)}.</th>
            {parts.map((part) => {
              const s = slots.find((x) => x.day === day && x.part === part)!
              const enough = s.games >= 5 && s.score !== null
              const far = enough ? Math.min(1, Math.abs(s.score! - 50) / 25) : 0
              return (
                <td key={part} title={t.pair(t.charts.slot(day, part.toLowerCase()), t.games(s.games))} className="bg-secondary p-0">
                  <span className="block py-2.5 tabular-nums" style={{ background: `color-mix(in oklab, ${enough && s.score! >= 50 ? 'var(--series)' : 'var(--below)'} ${Math.round(far * 45)}%, transparent)` }}>
                    {enough ? <span className="font-bold">{s.score}</span> : <span className="text-muted-foreground" aria-label={t.charts.tooFew}>·</span>}
                  </span>
                </td>
              )
            })}
          </tr>
        ))}</tbody>
      </table>
    </div>
  )
}

/** Victoires, nulles, défaites sur une seule barre. */
export function OutcomeBar({ wins, draws, losses, className }: { wins: number; draws: number; losses: number; className?: string }) {
  const total = wins + draws + losses || 1
  return (
    <span className={cn('flex h-2 gap-[3px]', className)} role="img" aria-label={t.outcomeBar(wins, draws, losses)}>
      {([[wins, 'var(--win)'], [draws, 'var(--draw)'], [losses, 'var(--critical)']] as const).map(([n, color], i) => n > 0 && (
        <span key={i} className="transition-[flex-grow] duration-500 ease-smooth" style={{ flexGrow: n / total, background: color }} />
      ))}
    </span>
  )
}
