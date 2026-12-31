/** Couleurs : sombre par défaut, quel que soit l'appareil. Les réglages permettent le clair, ou de suivre l'appareil. */
import { personal } from '@/lib/session'

export type Theme = 'dark' | 'light' | 'system'
const KEY = personal('tactiqle-theme')

/** Tout ce qui n'est pas un choix connu donne le sombre. */
export const pickTheme = (saved: string | null): Theme => (saved === 'light' || saved === 'system' ? saved : 'dark')
export const isLight = (theme: Theme, deviceLight: boolean) => theme === 'light' || (theme === 'system' && deviceLight)

const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
let current = pickTheme(read())
export const theme = () => current

/** Sans « data-light », la feuille de style est sombre : rien de clair ne s'affiche avant que ceci tourne. */
export function applyTheme() {
  const light = isLight(current, matchMedia('(prefers-color-scheme: light)').matches)
  document.documentElement.toggleAttribute('data-light', light)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f3ecdd' : '#22262b')
}

export function setTheme(next: Theme) {
  current = next
  try { localStorage.setItem(KEY, next) } catch { /* le choix vaut jusqu'à la fermeture */ }
  applyTheme()
}
