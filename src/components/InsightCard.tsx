import { Link } from 'react-router-dom'
import { AlertTriangle, Info, TrendingUp } from 'lucide-react'
import type { Insight } from '@/api'
import { t } from '@/i18n'
import { cn } from '@/lib/utils'

const kinds = {
  good: { icon: TrendingUp, text: t.insight.good, className: 'text-good' },
  info: { icon: Info, text: t.insight.info, className: 'text-muted-foreground' },
  warning: { icon: AlertTriangle, text: t.insight.warning, className: 'text-warning' },
}

export function InsightCard({ insight, className }: { insight: Insight; className?: string }) {
  const { icon: Icon, text, className: tone } = kinds[insight.kind]
  return (
    <article className={cn('panel flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <p className={cn('flex items-center gap-2 text-sm font-semibold', tone)}><Icon className="h-4 w-4" aria-hidden />{text}</p>
      <h3 className="mt-2 text-lg font-semibold leading-snug">{insight.title}</h3>
      <p className="mt-1.5">{insight.text}</p>
      <p className="mt-1.5 text-muted-foreground">{insight.advice}</p>
      {insight.game_ids.length > 0 && (
        <p className="mt-auto flex flex-wrap gap-2 pt-4">
          {insight.game_ids.map((id, i) => (
            <Link key={id} to={`/games/${id}`} className="rounded-full bg-secondary px-3 py-1.5 text-sm font-semibold transition duration-200 hover:bg-primary hover:text-primary-foreground">{t.insight.example(i + 1)}</Link>
          ))}
        </p>
      )}
    </article>
  )
}
