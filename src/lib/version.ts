/** Posée sur l'écran d'accueil, l'app reste ouverte des jours sans se recharger. À chaque retour, on demande au site s'il a changé. */
import { useEffect } from 'react'

const PAUSE = 5 * 60_000
const LONG_ABSENCE = 60_000
const TRIED_KEY = 'tactiqle-version-tried'

const tasks = new Set<symbol>()
/** Tant que `active` est vrai, l'app ne se recharge pas toute seule : une partie, un puzzle, une analyse, un import. */
export function useBusy(active: boolean) {
  useEffect(() => {
    if (!active) return
    const task = Symbol()
    tasks.add(task)
    return () => { tasks.delete(task) }
  }, [active])
}

const FIELDS = 'input:not([type=radio],[type=checkbox],[type=file],[type=range]),textarea'
const isBusy = () => tasks.size > 0
  || [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(FIELDS)].some((f) => f === document.activeElement || f.value !== '')

/** Le nom du fichier principal change avec son contenu : c'est lui, la version. */
const mainFile = (page: string) => page.match(/<script[^>]+src="[^"]*assets\/([^"/]+\.js)"/)?.[1] ?? null
const here = () => mainFile([...document.querySelectorAll('script[src]')].map((s) => s.outerHTML).join(''))

export async function askVersion(send: typeof fetch = (...args) => fetch(...args)) {
  const response = await send(import.meta.env.BASE_URL, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
  // Un portail de wifi ou une page d'erreur n'est pas une nouvelle version.
  const page = response.ok && !response.redirected ? await response.text() : ''
  return page.includes('id="root"') ? mainFile(page) : null
}

/** Au retour d'une vraie absence, si rien n'est en cours, la nouvelle version s'ouvre toute seule. Sinon, `tell` la propose. */
export function followVersion(tell: () => void, { ask = askVersion, current = here, busy = isBusy, reload = () => location.reload(), now = Date.now } = {}) {
  let last = now(), hiddenAt = 0
  const tried = () => { try { return sessionStorage.getItem(TRIED_KEY) } catch { return null } }
  async function check(absence: number) {
    if (now() - last < PAUSE && absence < LONG_ABSENCE) return
    last = now()
    const there = await ask().catch(() => null), mine = current()
    if (!there || !mine || there === mine) return
    // Une seule fois par version : si le site rend encore l'ancienne page, on ne tourne pas en rond.
    if (absence < LONG_ABSENCE || busy() || tried() === there) return tell()
    try { sessionStorage.setItem(TRIED_KEY, there) } catch { return tell() }
    reload()
  }
  const onChange = () => {
    if (document.hidden) hiddenAt = now()
    else void check(hiddenAt ? now() - hiddenAt : 0)
  }
  document.addEventListener('visibilitychange', onChange)
  const timer = setInterval(() => { if (!document.hidden) void check(0) }, 30 * 60_000)
  return () => { document.removeEventListener('visibilitychange', onChange); clearInterval(timer) }
}
