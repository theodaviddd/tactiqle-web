/** « Continuer avec Google » : on va chez Google, qui revient ici avec un jeton signé. Aucun script de Google dans l'app. */
const KEY = 'tactiqle-google'
const MINUTES = 15
export interface GoogleProof { jeton: string; nonce: string }

const random = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('')

export function goToGoogle(client: string) {
  const state = random(), nonce = random()
  localStorage.setItem(KEY, JSON.stringify({ state, nonce, at: Date.now() }))
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: client, redirect_uri: location.origin + import.meta.env.BASE_URL,      // à déclarer chez Google au caractère près
    response_type: 'id_token', scope: 'openid email', state, nonce, prompt: 'select_account',
  })}`)
}

/** Au retour de Google : la preuve, « refused », ou null si on n'en revient pas. Le jeton quitte tout de suite la barre d'adresse. */
export function googleReturn(): GoogleProof | 'refused' | null {
  if (typeof location === 'undefined' || !/^#(?:.*&)?(?:id_token|error)=/.test(location.hash) || !/[#&]state=/.test(location.hash)) return null
  const got = new URLSearchParams(location.hash.slice(1))
  history.replaceState(null, '', location.pathname)
  try {
    const asked = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    localStorage.removeItem(KEY)
    const jeton = got.get('id_token')
    if (jeton && asked?.state === got.get('state') && Date.now() - asked.at < MINUTES * 60_000) return { jeton, nonce: asked.nonce }
  } catch { /* rien n'était gardé */ }
  return 'refused'
}
