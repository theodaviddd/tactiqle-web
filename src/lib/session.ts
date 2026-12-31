/** Qui utilise l'app sur cet appareil, et ce qui lui appartient dans la mémoire du navigateur. Sans compte (version locale), tout reste au même nom. */
export const SESSION_KEY = 'tactiqle-account'
export interface Session { jeton: string; id: string }
export type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readSession(store: Store): Session | null {
  try {
    const saved = JSON.parse(store.getItem(SESSION_KEY) ?? 'null')
    return typeof saved?.jeton === 'string' && typeof saved.id === 'string' ? { jeton: saved.jeton, id: saved.id } : null
  } catch { return null }
}

/** Une clé de réglage, propre à chaque personne. */
export const keyOf = (key: string, person: string | null) => (person ? `${key}:${person}` : key)

/** Ces réglages n'existent qu'une fois connecté : sans nom de compte, ils datent d'avant et reviennent à la personne connectée. */
export function adopt(store: Store, person: string) {
  for (const key of ['tactiqle-theme', 'tactiqle-analysis-paused']) {
    const old = store.getItem(key)
    if (old === null) continue
    if (store.getItem(keyOf(key, person)) === null) store.setItem(keyOf(key, person), old)
    store.removeItem(key)
  }
}

/** Efface les réglages d'un compte supprimé. */
export function forgetPerson(store: Storage, person: string) {
  for (const key of Object.keys(store)) if (key.startsWith('tactiqle-') && key.endsWith(`:${person}`)) store.removeItem(key)
}

/** Fixé à l'ouverture de la page. Changer de personne la recharge toujours : rien de ce qui était en mémoire ne passe de l'une à l'autre. */
const person = import.meta.env.VITE_COMPTES && typeof localStorage !== 'undefined' ? readSession(localStorage)?.id ?? null : null
if (person) try { adopt(localStorage, person) } catch { /* rien n'était gardé */ }
export const personal = (key: string) => keyOf(key, person)

/** Repart de l'accueil, sur une page neuve : l'adresse d'une partie n'a pas de sens pour quelqu'un d'autre. */
export function restart() {
  const home = import.meta.env.BASE_URL
  if (location.pathname === home && !location.search) location.reload()
  else location.replace(home)
}

/** Un mot à dire après le rechargement. */
export type Notice = 'signedOut' | 'signInAgain' | 'passwordSaved' | 'deleted'
const NOTICE_KEY = 'tactiqle-notice'
export const leaveNotice = (notice: Notice) => { try { sessionStorage.setItem(NOTICE_KEY, notice) } catch { /* tant pis pour le message */ } }
export function takeNotice(): string | null {
  try {
    const notice = sessionStorage.getItem(NOTICE_KEY)
    sessionStorage.removeItem(NOTICE_KEY)
    return notice
  } catch { return null }
}
