/** Compte en ligne, pour la version hébergée. Sans VITE_COMPTES à la construction, tout ceci est éteint : l'application reste celle d'une seule personne, sans connexion. */
import { language, t } from '@/i18n'

const APP = 'tactiqle'
const KEY = 'tactiqle-account'

export interface LegalPages { mentions?: string; confidentialite?: string }
interface Session { jeton: string; id: string }

export class AccountError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

/** Le service écrit ses erreurs en français : on montre les nôtres, d'après l'action et le code reçu. */
const errors: Record<string, string> = {
  'POST code 400': t.account.badEmail, 'POST code 429': t.account.tooManyCodes, 'POST code 502': t.account.mailFailed, 'POST code 503': t.account.closed,
  'POST entrer 401': t.account.badCode, 'POST entrer 429': t.account.tooManyTries,
  401: t.account.signInAgain, 429: t.account.tooManyRequests,
}

export function createAccount(service: string, send: typeof fetch = (...args) => fetch(...args), store: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage) {
  const read = (): Session | null => {
    try {
      const saved = JSON.parse(store.getItem(KEY) ?? 'null')
      return typeof saved?.jeton === 'string' && typeof saved.id === 'string' ? saved : null
    } catch { return null }
  }
  const forget = () => { try { store.removeItem(KEY) } catch { /* rien n'était gardé */ } }

  async function ask(method: string, action: string, body?: object) {
    const token = read()?.jeton
    let response: Response
    try {
      response = await send(`${service}/${APP}/${action}`, {
        method, signal: AbortSignal.timeout(20_000), body: body && JSON.stringify(body),
        headers: { ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
      })
    } catch { throw new AccountError(0, t.account.offline) }
    if (response.ok) return response.status === 204 ? null : response.json().catch(() => null)
    throw new AccountError(response.status, errors[`${method} ${action} ${response.status}`] ?? errors[response.status] ?? t.account.down)
  }

  return {
    signedIn: () => read() !== null,
    token: () => read()?.jeton ?? null,
    /** Session refusée par le serveur. `token` : celui qui a été refusé, pour ne pas effacer une connexion plus récente. */
    refused: (token: string | null) => { if (read()?.jeton === token) forget() },
    forget,
    requestCode: async (email: string) => { await ask('POST', 'code', { email, langue: language }) },
    enter: async (email: string, code: string) => {
      const session = await ask('POST', 'entrer', { email, code })
      if (typeof session?.jeton !== 'string' || typeof session.id !== 'string') throw new AccountError(0, t.account.down)
      try { store.setItem(KEY, JSON.stringify({ jeton: session.jeton, id: session.id })) } catch { throw new AccountError(0, t.account.notSaved) }
    },
    profile: () => ask('GET', 'compte') as Promise<{ email: string }>,
    /** Sans ces adresses, la connexion marche quand même. */
    pages: () => (ask('GET', 'pages') as Promise<LegalPages | null>).then((p) => p ?? {}, (): LegalPages => ({})),
    /** Sans réseau, on sort quand même de cet appareil. */
    signOut: async () => { try { await ask('POST', 'sortir') } catch { /* la session expirera seule */ } finally { forget() } },
  }
}
export type Account = ReturnType<typeof createAccount>

const service: string | undefined = import.meta.env.VITE_COMPTES
export const account: Account | null = service ? createAccount(service.replace(/\/+$/, '')) : null
