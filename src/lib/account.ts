/** Compte en ligne, pour la version hébergée. Sans VITE_COMPTES à la construction, tout ceci est éteint : l'application reste celle d'une seule personne, sans connexion. */
import { language, t } from '@/i18n'
import { googleReturn, type GoogleProof } from '@/lib/google'
import { forgetPerson, leaveNotice, readSession, restart, SESSION_KEY, type Notice } from '@/lib/session'

const APP = 'tactiqle'

/** `google` : identifiant public, présent seulement si le service accepte cette connexion. */
export interface ServicePages { mentions?: string; confidentialite?: string; google?: string }
export interface Profile { email: string; motdepasse: boolean; google: boolean }

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

/** Le service écrit ses erreurs en français : on montre les nôtres, d'après l'action et le code reçu. */
const errors: Record<string, string> = {
  'POST code 400': t.account.badEmail, 'POST code 429': t.account.tooManyCodes, 'POST code 502': t.account.mailFailed, 'POST code 503': t.account.closed,
  'POST entrer 400': t.account.weakPassword, 'POST entrer 401': t.account.badCode, 'POST entrer 429': t.account.tooManyTries,
  'POST connexion 401': t.account.badPassword, 'POST connexion 429': t.account.tooManySignIns,
  'POST google 401': t.account.googleRefused, 'POST google 409': t.account.googleTaken, 'POST google 429': t.account.tooManySignIns,
  401: t.account.signInAgain, 429: t.account.tooManyRequests,
}
/** Ces demandes n'ont pas besoin de session : un code faux ne déconnecte pas la personne qui change son mot de passe. */
const OPEN = new Set(['code', 'entrer', 'connexion', 'google', 'pages'])

export function createAccount(service: string, send: typeof fetch = (...args) => fetch(...args), store: Storage = localStorage, onChange = restart) {
  /** La personne pour qui cette page s'est ouverte. */
  const person = readSession(store)?.id ?? null
  /** Sa session. Rien si quelqu'un d'autre s'est connecté depuis dans un autre onglet : cette page n'agit jamais à sa place. */
  const current = () => { const s = readSession(store); return s?.id === person ? s : null }
  const forget = () => { try { store.removeItem(SESSION_KEY) } catch { /* rien n'était gardé */ } }
  let leaving = false

  const leave = (notice: Notice) => { if (current()) { forget(); leaveNotice(notice) } onChange() }
  /** Session refusée par le serveur. `token` : celui qui a été refusé, pour ne pas effacer une connexion plus récente. */
  const refused = (token: string | null) => { if (!leaving && token && current()?.jeton === token) leave('signInAgain') }

  async function ask(method: string, action: string, body?: object) {
    const token = OPEN.has(action) ? null : current()?.jeton ?? null
    let response: Response
    try {
      response = await send(`${service}/${APP}/${action}`, {
        method, signal: AbortSignal.timeout(20_000), body: body && JSON.stringify(body),
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      })
    } catch { throw new AccountError(0, t.account.offline) }
    if (response.ok) return response.status === 204 ? null : response.json().catch(() => null)
    if (response.status === 401) refused(token)
    throw new AccountError(response.status, errors[`${method} ${action} ${response.status}`] ?? errors[response.status] ?? t.account.down)
  }

  /** Chaque entrée ouvre une page neuve, sur les données de ce compte. */
  function open(session: { jeton?: unknown; id?: unknown } | null, notice?: Notice) {
    if (typeof session?.jeton !== 'string' || typeof session.id !== 'string') throw new AccountError(0, t.account.down)
    try { store.setItem(SESSION_KEY, JSON.stringify({ jeton: session.jeton, id: session.id })) } catch { throw new AccountError(0, t.account.notSaved) }
    if (notice) leaveNotice(notice)
    onChange()
  }

  return {
    signedIn: () => current() !== null,
    token: () => current()?.jeton ?? null,
    refused,
    /** Quelqu'un est entré ou sorti dans un autre onglet. */
    changed: () => (readSession(store)?.id ?? null) !== person,
    requestCode: async (email: string) => { await ask('POST', 'code', { email, langue: language }) },
    /** Le code prouve l'adresse. Il crée le compte, ou remplace un mot de passe oublié ou jamais choisi. */
    enter: async (email: string, code: string, password: string) => open(await ask('POST', 'entrer', { email, code, motdepasse: password }), current() ? 'passwordSaved' : undefined),
    signIn: async (email: string, password: string) => open(await ask('POST', 'connexion', { email, motdepasse: password })),
    google: async (proof: GoogleProof) => open(await ask('POST', 'google', proof)),
    profile: () => ask('GET', 'compte') as Promise<Profile>,
    /** Sans ces adresses, la connexion marche quand même. */
    pages: () => (ask('GET', 'pages') as Promise<ServicePages | null>).then((p) => p ?? {}, (): ServicePages => ({})),
    /** `close` passe par l'API, qui oublie aussitôt ses sessions. Sans réseau, on sort quand même de cet appareil, mais pas des autres. */
    signOut: async (close: () => Promise<unknown>, everywhere: boolean) => {
      leaving = true
      try { await close() } catch (e) {
        if (everywhere) { leaving = false; throw e }
        try { await ask('POST', 'sortir') } catch { /* la session expirera seule */ }
      }
      leave('signedOut')
    },
    remove: async (erase: () => Promise<unknown>) => {
      leaving = true
      try { await erase() } catch (e) { leaving = false; throw e }
      if (person) try { forgetPerson(store, person) } catch { /* rien n'était gardé */ }
      leave('deleted')
    },
  }
}
export type Account = ReturnType<typeof createAccount>

const service: string | undefined = import.meta.env.VITE_COMPTES
export const account: Account | null = service ? createAccount(service.replace(/\/+$/, '')) : null

/** Recharge dès que la personne change dans un autre onglet, ou si le navigateur ressort une page d'avant la déconnexion. */
export function followPerson(who: Account) {
  const check = () => { if (who.changed()) restart() }
  addEventListener('storage', check)
  addEventListener('pageshow', check)
  document.addEventListener('visibilitychange', check)
}

/** Lu une fois, avant le premier affichage : le jeton ne reste pas dans l'adresse. */
let fromGoogle = account ? googleReturn() : null
export const takeGoogle = () => { const proof = fromGoogle; fromGoogle = null; return proof }
