/** Licences : ce que Tactiqle livre au navigateur, sous quelles conditions, et où trouver le code source. */
import { Title } from '@/components/pencil'
import { Panel } from '@/components/ui/kit'
import { t } from '@/i18n'
import { SOURCE } from '@/lib/source'
import { briques, autres } from '@/licences.json'

const version = (nom: string) => briques.find((b) => b.nom === nom)?.version ?? ''
const Dehors = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a className="link" href={href} target="_blank" rel="noreferrer">{children}</a>
)

export function LicencesPage() {
  const stockfish = version('stockfish')
  return (
    <div className="page space-y-9">
      <Title>{t.licences.title}</Title>
      <Panel title="Tactiqle">
        <div className="max-w-prose space-y-3">
          <p>{t.licences.free}</p>
          <p>{t.licences.warranty}</p>
          <p>{SOURCE
            ? <><Dehors href={SOURCE}>{t.licences.source}</Dehors></>
            : <span className="text-muted-foreground">{t.licences.noSource}</span>}</p>
        </div>
      </Panel>
      <Panel title={t.licences.engines}>
        <ul className="max-w-prose space-y-4">
          <li><b>Stockfish.js {stockfish}</b> {t.licences.stockfish} <Dehors href={`https://github.com/nmrugg/stockfish.js/tree/v${stockfish}`}>{t.licences.stockfishSource}</Dehors></li>
          <li><b>Maia-3</b> {t.licences.maia} <Dehors href="https://github.com/CSSLab/maia3">{t.licences.maiaSource}</Dehors></li>
        </ul>
      </Panel>
      <Panel title={t.licences.others} note={<>{t.licences.othersNote(autres)} <a className="link" href={`${import.meta.env.BASE_URL}licences.txt`} target="_blank" rel="noreferrer">{t.licences.all}</a></>}>
        <ul className="divide-y">
          {briques.filter((b) => b.nom !== 'stockfish').map((b) => (
            <li key={b.nom} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
              <span className="min-w-0 break-words">{b.nom} <span className="text-muted-foreground">{b.version}</span></span>
              <span className="text-muted-foreground">{b.licence}</span>
            </li>
          ))}
          <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"><span>{t.licences.pieces} <Dehors href="https://commons.wikimedia.org/wiki/File:Chess_plt45.svg">Colin M.L. Burnett</Dehors></span><span className="text-muted-foreground">GPL-2.0-or-later</span></li>
          <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"><span>{t.licences.openings} <Dehors href="https://github.com/lichess-org/chess-openings">lichess-org/chess-openings</Dehors></span><span className="text-muted-foreground">CC0</span></li>
        </ul>
      </Panel>
    </div>
  )
}
