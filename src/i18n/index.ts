/** Langue de l'interface : celle choisie dans les réglages, sinon celle de l'appareil, sinon l'anglais. */
import { en } from './en'
import { es } from './es'
import { fr, type Texts } from './fr'

export type Language = 'fr' | 'en' | 'es'
export const texts: Record<Language, Texts> = { fr, en, es }
export const languages: [Language, string][] = [['fr', 'Français'], ['en', 'English'], ['es', 'Español']]

const KEY = 'tactiqle-language'
const known = (code: string | null): Language | undefined => languages.find(([l]) => l === code?.toLowerCase().split('-')[0])?.[0]

export const pickLanguage = (saved: string | null, device: string): Language => known(saved) ?? known(device) ?? 'en'

const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }

export const language = pickLanguage(read(), navigator.language ?? '')
export const locale = { fr: 'fr-FR', en: 'en-GB', es: 'es-ES' }[language]
export const t = texts[language]

/** On recharge la page : tous les textes, ceux du serveur compris, repartent dans la nouvelle langue. */
export function setLanguage(next: Language) {
  try { localStorage.setItem(KEY, next) } catch { return }
  location.reload()
}
