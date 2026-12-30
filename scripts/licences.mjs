// Rassemble les licences de tout ce qui est livré au navigateur.
//   node scripts/licences.mjs     écrit src/licences.json (la liste) et public/licences.txt (les textes complets)
// Lancé avant chaque construction. S'arrête si une brique n'a pas de licence connue ou pas de texte.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const lire = (...f) => readFileSync(path.join(racine, ...f), 'utf8').replace(/\r\n/g, '\n').trim()
const CONNUES = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'OFL-1.1', 'GPL-3.0'])
// Paquets publiés sans leur texte : celui d'un paquet du même dépôt, ou celui du dépôt.
const VOISIN = { '@radix-ui/react-compose-refs': '@radix-ui/react-slot', '@react-dnd/invariant': 'react-dnd', '@react-dnd/shallowequal': 'react-dnd' }
const RECOPIE = { 'onnxruntime-web': 'onnxruntime.txt', 'onnxruntime-common': 'onnxruntime.txt', 'guid-typescript': 'guid-typescript.txt' }
// Seulement des types : rien n'arrive dans le navigateur.
const TYPES = /^(@types\/|undici-types$)/

const texteDe = (nom) => {
  if (RECOPIE[nom]) return lire('scripts', 'licences', RECOPIE[nom])
  const dossier = path.join('node_modules', VOISIN[nom] ?? nom)
  const fichiers = readdirSync(path.join(racine, dossier)).filter((f) => /^(licen[sc]e|copying|notice)/i.test(f)).sort()
  if (!fichiers.length) throw new Error(`${nom} : texte de licence introuvable`)
  return fichiers.map((f) => lire(dossier, f)).join('\n\n')
}

const paquets = Object.entries(JSON.parse(lire('package-lock.json')).packages)
  .filter(([chemin, p]) => chemin && !p.dev && !p.devOptional && existsSync(path.join(racine, chemin)))
  .map(([chemin, p]) => ({ nom: chemin.split('node_modules/').pop(), version: p.version, licence: p.license }))
  .filter(({ nom }) => !TYPES.test(nom)).sort((a, b) => (a.nom < b.nom ? -1 : 1))

const inconnues = paquets.filter((p) => !CONNUES.has(p.licence))
if (inconnues.length) throw new Error(`Licence à regarder avant de livrer : ${inconnues.map((p) => `${p.nom} (${p.licence})`).join(', ')}`)

const directes = new Set(Object.keys(JSON.parse(lire('package.json')).dependencies))
writeFileSync(path.join(racine, 'src', 'licences.json'), `${JSON.stringify({ briques: paquets.filter((p) => directes.has(p.nom)), autres: paquets.filter((p) => !directes.has(p.nom)).length }, null, 2)}\n`)
const trait = '='.repeat(72)
writeFileSync(path.join(racine, 'public', 'licences.txt'), `${[
  `Licences des logiciels livrés avec Tactiqle\n\nLa partie de Tactiqle qui tourne dans le navigateur est sous GPL-3.0. Le texte\ncomplet de cette licence se trouve plus bas, avec Stockfish.js.`,
  // Pas un paquet npm : le réseau est rangé dans src/assets.
  `${trait}\nMaia-3 (AGPL-3.0)\n${trait}\n\n${lire('scripts', 'licences', 'maia3.txt')}`,
  `${trait}\nDessin des pièces (GPL-2.0 ou suivante)\n${trait}\n\nPar Colin M.L. Burnett, livré avec react-chessboard.\nhttps://commons.wikimedia.org/wiki/File:Chess_plt45.svg\nTactiqle les reprend sous GPL-3.0, dont le texte se trouve avec Stockfish.js.`,
  ...paquets.map((p) => `${trait}\n${p.nom} ${p.version} (${p.licence})\n${trait}\n\n${texteDe(p.nom)}`),
].join('\n\n\n')}\n`)
console.log(`✓ ${paquets.length + 1} licences rassemblées`)
