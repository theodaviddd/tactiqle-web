import { useEffect, useRef } from 'react'
import type { Label } from '@/api'
import { Ring } from '@/components/pencil'
import { labels } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface SheetMove { ply: number; san: string; label?: Label }

/** La feuille de partie : un numéro, les blancs, les noirs. Le coach ajoute ses « ?? » et entoure le coup montré. */
export function ScoreSheet({ moves, ply, onPick, className }: { moves: SheetMove[]; ply: number; onPick?: (ply: number) => void; className?: string }) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const box = list.current, active = box?.querySelector<HTMLElement>('[aria-current]')
    if (active && box) box.scrollTo({ top: active.offsetTop - box.clientHeight / 2, behavior: 'smooth' })
  }, [ply])
  const rows: SheetMove[][] = []
  for (const m of moves) {
    if (m.ply % 2 || !rows.length) rows.push([m])
    else rows[rows.length - 1].push(m)
  }
  return (
    <ol ref={list} className={cn('relative overflow-y-auto overflow-x-hidden border-t border-foreground/80', className)}>
      {rows.map((row) => (
        <li key={row[0].ply} className="grid grid-cols-[2.75rem_1fr_1fr] items-center border-b border-foreground/20">
          <span className="tabular-nums text-muted-foreground">{Math.ceil(row[0].ply / 2)}</span>
          {row[0].ply % 2 === 0 && <span aria-hidden />}
          {row.map((m) => {
            const mark = m.label && labels[m.label].mark, here = m.ply === ply
            const inside = (
              <>
                {here && onPick && <Ring className="-left-3 top-1 h-[calc(100%-0.5rem)] w-[min(9rem,calc(100%+0.25rem))]" />}
                <span className={cn('relative', here && 'font-bold')}>{m.san}</span>
                {mark && <span className="coach relative ml-2 !leading-[0.6]">{mark}</span>}
              </>
            )
            const box = 'relative flex min-h-[2.75rem] items-center pr-1 text-left text-[1.3rem]'
            return onPick
              ? <button key={m.ply} type="button" onClick={() => onPick(m.ply)} aria-current={here || undefined} className={cn(box, 'transition-colors duration-150 hover:bg-secondary')}>{inside}</button>
              : <span key={m.ply} aria-current={here || undefined} className={box}>{inside}</span>
          })}
        </li>
      ))}
    </ol>
  )
}
