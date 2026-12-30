/** Couleurs : sombre par défaut, quel que soit l'appareil. Les réglages permettent le clair, ou de suivre l'appareil. */
export type Theme = 'dark' | 'light' | 'system'
const KEY = 'tactiqle-theme'

/** Tout ce qui n'est pas un choix connu donne le sombre. */
export const pickTheme = (saved: string | null): Theme => (saved === 'light' || saved === 'system' ? saved : 'dark')
export const isLight = (theme: Theme, deviceLight: boolean) => theme === 'light' || (theme === 'system' && deviceLight)

const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
let current = pickTheme(read())
export const theme = () => current

/** Sans « data-light », la feuille de style est sombre : rien de clair ne s'affiche avant que ceci tourne. */
export function applyTheme() {
  document.documentElement.toggleAttribute('data-light', isLight(current, matchMedia('(prefers-color-scheme: light)').matches))
}

export function setTheme(next: Theme) {
  current = next
  try { localStorage.setItem(KEY, next) } catch { /* le choix vaut jusqu'à la fermeture */ }
  applyTheme()
}
