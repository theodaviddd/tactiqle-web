import { Link } from 'react-router-dom'
import type { Insight } from '@/api'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

const kinds = {
  good: { text: t.insight.good, className: 'text-good' },
  info: { text: t.insight.info, className: 'text-muted-foreground' },
  warning: { text: t.insight.warning, className: '' },
}

export function InsightCard({ insight, className }: { insight: Insight; className?: string }) {
  const { text, className: tone } = kinds[insight.kind]
  return (
    <article className={cn('panel flex min-w-0 flex-col', className)}>
      <p className={cn('coach coach-small self-start', tone)}>{text}</p>
      <h3 className="mt-2 text-[1.4rem] font-bold leading-snug">{insight.title}</h3>
      <p className="mt-1.5">{insight.text}</p>
      <p className="mt-1.5 italic text-muted-foreground">{insight.advice}</p>
      {insight.game_ids.length > 0 && (
        <p className="mt-auto flex flex-wrap gap-x-5 pt-3">
          {insight.game_ids.map((id, i) => (
            <Link key={id} to={`/games/${id}`} className="link py-2.5">{t.insight.example(i + 1)}</Link>
          ))}
        </p>
      )}
    </article>
  )
}
