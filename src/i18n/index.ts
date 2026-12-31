/** Langue de l'interface : celle choisie dans les réglages, sinon celle du lien d'arrivée (« ?langue= »), sinon la première connue de l'appareil, sinon l'anglais. */
import { en } from './en'
import { es } from './es'
import { fr, type Texts } from './fr'
import { personal } from '@/lib/session'

export type Language = 'fr' | 'en' | 'es'
export const texts: Record<Language, Texts> = { fr, en, es }
export const languages: [Language, string][] = [['fr', 'Français'], ['en', 'English'], ['es', 'Español']]

const KEY = 'tactiqle-language'
const MINE = personal(KEY)
const known = (code: string | null): Language | undefined => languages.find(([l]) => l === code?.toLowerCase().split('-')[0])?.[0]

export const pickLanguage = (saved: string | null, device: string | readonly string[], link: string | null = null): Language => {
  const first = [device].flat().map(known).find(Boolean)
  return known(saved) ?? known(link) ?? first ?? 'en'
}

/** L'adresse sans « langue » : le reste (partie, coup, filtres) ne bouge pas. */
export function withoutLanguage(href: string) {
  const url = new URL(href)
  url.searchParams.delete('langue')
  return url.pathname + url.search + url.hash
}

/** Le choix de la personne connectée, sinon celui fait sur l'écran de connexion. */
const read = () => { try { return localStorage.getItem(MINE) ?? localStorage.getItem(KEY) } catch { return null } }

/** Le site et les pubs passent leur langue par l'adresse. On la garde, puis on nettoie l'adresse. */
function arrival(): string | null {
  if (typeof location === 'undefined') return null
  const link = new URLSearchParams(location.search).get('langue')
  if (link === null) return null
  if (known(link) && !known(read())) try { localStorage.setItem(KEY, known(link)!) } catch { /* la langue vaut pour cette visite */ }
  history.replaceState(history.state, '', withoutLanguage(location.href))
  return link
}

const link = arrival()
export const language = pickLanguage(read(), navigator.languages?.length ? navigator.languages : navigator.language ?? '', link)
export const locale = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES' }[language]
export const t = texts[language]

/** On recharge la page : tous les textes, ceux du serveur compris, repartent dans la nouvelle langue. */
export function setLanguage(next: Language) {
  try { localStorage.setItem(MINE, next) } catch { return }
  location.reload()
}
