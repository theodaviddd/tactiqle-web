/** Licences : ce que Tactiqle livre au navigateur, sous quelles conditions, et où trouver le code source. */
import { Panel } from '@/components/ui/kit'
import { SOURCE } from '@/lib/source'
import { briques, autres } from '@/licences.json'

const version = (nom: string) => briques.find((b) => b.nom === nom)?.version ?? ''
const Dehors = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a className="link" href={href} target="_blank" rel="noreferrer">{children}</a>
)

export function LicencesPage() {
  const stockfish = version('stockfish')
  return (
    <div className="page space-y-6">
      <h1>Licences</h1>
      <Panel title="Tactiqle">
        <div className="max-w-prose space-y-3">
          <p>La partie de Tactiqle qui tourne dans ton navigateur est un logiciel libre, sous licence GPL-3.0. Tu peux l’utiliser, l’étudier, la modifier et la partager selon les termes de cette licence.</p>
          <p>© 2026 Pixle Solutions. Elle est fournie sans aucune garantie.</p>
          <p>{SOURCE
            ? <><Dehors href={SOURCE}>Code source de cette version</Dehors></>
            : <span className="text-muted-foreground">Version de développement : le lien vers le code source apparaît dans la version publiée.</span>}</p>
        </div>
      </Panel>
      <Panel title="Les moteurs d’échecs">
        <ul className="max-w-prose space-y-4">
          <li><b>Stockfish.js {stockfish}</b> analyse tes parties. Licence GPL-3.0. <Dehors href={`https://github.com/nmrugg/stockfish.js/tree/v${stockfish}`}>Code source de Stockfish.js</Dehors></li>
          <li><b>Maia-3</b> joue comme un humain de ton niveau. Il vient de CSSLab, à l’université de Toronto. Son code est publié sous AGPL-3.0. <Dehors href="https://github.com/CSSLab/maia3">Code source de Maia-3</Dehors></li>
        </ul>
      </Panel>
      <Panel title="Les autres briques" note={<>Avec {autres} autres petites briques. <a className="link" href="/licences.txt" target="_blank" rel="noreferrer">Lire tous les textes de licence</a></>}>
        <ul className="divide-y">
          {briques.filter((b) => b.nom !== 'stockfish').map((b) => (
            <li key={b.nom} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5">
              <span className="min-w-0 break-words">{b.nom} <span className="text-muted-foreground">{b.version}</span></span>
              <span className="text-muted-foreground">{b.licence}</span>
            </li>
          ))}
          <li className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"><span>Noms d’ouvertures, <Dehors href="https://github.com/lichess-org/chess-openings">lichess-org/chess-openings</Dehors></span><span className="text-muted-foreground">CC0</span></li>
        </ul>
      </Panel>
    </div>
  )
}
