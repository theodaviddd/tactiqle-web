// Tests de l'interface, sans dépendance de plus : Vite charge le TypeScript, Node vérifie. `npm test`
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { after, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
Object.defineProperty(globalThis, 'navigator', { value: { language: 'de-DE', languages: ['de-DE', 'pt-BR'] }, configurable: true })

const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { disabled: true } })
after(() => vite.close())
const { texts, pickLanguage, withoutLanguage, language } = await vite.ssrLoadModule('/src/i18n/index.ts')

/** Toutes les feuilles d'un dictionnaire : « play.title » → texte ou fonction. */
const leaves = (node, at = '') => Object.entries(node).flatMap(([key, value]) =>
  value && typeof value === 'object' ? leaves(value, `${at}${key}.`) : [[at + key, value]])

test('les trois langues ont les mêmes clés et les mêmes variables', () => {
  const [fr, en, es] = [texts.fr, texts.en, texts.es].map((d) => new Map(leaves(d)))
  assert.ok(fr.size > 250)
  for (const [name, other] of [['en', en], ['es', es]]) {
    assert.deepEqual([...other.keys()].sort(), [...fr.keys()].sort(), name)
    for (const [key, value] of fr) {
      assert.equal(typeof other.get(key), typeof value, `${name} ${key}`)
      if (typeof value !== 'function') { assert.ok(value.trim() && other.get(key).trim(), `${name} ${key}`); continue }
      assert.equal(other.get(key).length, value.length, `${name} ${key}`)
    }
  }
  for (const [name, dictionary] of [['fr', fr], ['en', en], ['es', es]]) {
    for (const [key, value] of dictionary) {
      if (typeof value !== 'function') continue
      const given = Array.from({ length: value.length }, (_, i) => 7001 + i)
      const text = value(...given)
      for (const n of given) assert.ok(text.includes(String(n)), `${name} ${key} oublie une variable : ${text}`)
    }
  }
})

/** La mémoire d'un appareil : les réglages sont des propriétés, comme dans un vrai `localStorage`. */
const device = (saved = {}) => Object.assign(Object.create({
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null }, setItem(k, v) { this[k] = String(v) }, removeItem(k) { delete this[k] },
}), saved)
const token = (letter) => letter.repeat(43)

test('compte : adresse, code et mot de passe, erreurs traduites', async () => {
  const { account, createAccount } = await vite.ssrLoadModule('/src/lib/account.ts')
  assert.equal(account, null) // éteint sans réglage
  const store = device(), calls = [], reloads = []
  let answer = () => new Response(null, { status: 204 })
  const open = () => createAccount('https://exemple.test/socle', async (url, init) => { calls.push([init.method, url, init.body && JSON.parse(init.body), init.headers]); return answer() }, store, () => reloads.push(1))
  let page = open()

  await page.requestCode('a@exemple.test')
  assert.deepEqual(calls[0].slice(0, 3), ['POST', 'https://exemple.test/socle/tactiqle/code', { email: 'a@exemple.test', langue: 'en' }])
  assert.equal(page.signedIn(), false)
  for (const [status, action, text] of [[401, () => page.enter('a@exemple.test', '123456', 'x'), 'badCode'], [400, () => page.enter('a@exemple.test', '123456', 'x'), 'weakPassword'],
    [401, () => page.signIn('a@exemple.test', 'x'), 'badPassword'], [429, () => page.signIn('a@exemple.test', 'x'), 'tooManySignIns'], [409, () => page.google({ jeton: 'g', nonce: 'n' }), 'googleTaken']]) {
    answer = () => Response.json({ erreur: 'En français' }, { status })
    await assert.rejects(action(), { message: texts.en.account[text] })
  }
  assert.equal(reloads.length, 0)

  answer = () => Response.json({ jeton: token('x'), id: 'a'.repeat(24) })
  await page.enter('a@exemple.test', '123456', 'une phrase secrète')
  assert.deepEqual(calls.at(-1)[2], { email: 'a@exemple.test', code: '123456', motdepasse: 'une phrase secrète' })
  assert.equal(reloads.length, 1) // chaque entrée ouvre une page neuve
  page = open()
  assert.equal(page.token(), token('x'))
  page.refused(token('y')) // un ancien jeton
  assert.equal(page.signedIn(), true)

  answer = () => Response.json({ erreur: 'Code faux' }, { status: 401 })
  await assert.rejects(page.enter('a@exemple.test', '000000', 'une autre phrase'), { message: texts.en.account.badCode })
  assert.equal(page.signedIn(), true, 'un code faux ne déconnecte pas la personne qui change son mot de passe')
  assert.equal(calls.at(-1)[3].Authorization, undefined)

  answer = () => { throw new TypeError('réseau') }
  await assert.rejects(page.profile(), { message: texts.en.account.offline })
  assert.equal(calls.at(-1)[3].Authorization, `Bearer ${token('x')}`)
  const offline = async () => { throw new Error('réseau') }
  await assert.rejects(page.signOut(offline, true)) // tous les appareils : il faut le réseau
  assert.equal(page.signedIn(), true)
  await page.signOut(offline, false) // celui-ci : on sort quand même
  assert.equal(open().signedIn(), false)

  store.setItem('tactiqle-account', JSON.stringify({ jeton: token('x'), id: 'a'.repeat(24) }))
  page = open()
  answer = () => Response.json({}, { status: 401 })
  await assert.rejects(page.profile()) // session finie ailleurs
  assert.equal(open().signedIn(), false)
})

test('un appareil partagé : une page n’agit jamais pour une autre personne, et chacun a ses réglages', async () => {
  const { createAccount } = await vite.ssrLoadModule('/src/lib/account.ts')
  const { adopt, keyOf } = await vite.ssrLoadModule('/src/lib/session.ts')
  const [ALICE, BOB] = ['a'.repeat(24), 'b'.repeat(24)]
  const enter = (letter, id) => store.setItem('tactiqle-account', JSON.stringify({ jeton: token(letter), id }))
  const store = device({ 'tactiqle-theme': 'light', 'tactiqle-analysis-paused': '1', 'tactiqle-language': 'es' }), sent = []
  const open = () => createAccount('https://exemple.test/socle', async (url, init) => { sent.push(init.headers.Authorization); return new Response(null, { status: 204 }) }, store, () => {})

  enter('x', ALICE)
  const hers = open()
  enter('z', ALICE) // la même personne, reconnectée dans un autre onglet
  assert.equal(hers.changed(), false)
  assert.equal(hers.token(), token('z'))
  enter('y', BOB)
  assert.equal(hers.changed(), true)
  assert.equal(hers.token(), null)
  hers.refused(token('y'))
  await hers.signOut(async () => { throw new Error('réseau') }, false)
  assert.deepEqual(sent, [undefined], 'la page d’Alice n’envoie pas le jeton de Bob')
  assert.equal(open().token(), token('y'), 'et ne le déconnecte pas')

  // Réglages d'avant les comptes : à la personne connectée, pas à la suivante.
  adopt(store, ALICE); adopt(store, BOB)
  assert.equal(store.getItem(keyOf('tactiqle-theme', ALICE)), 'light')
  assert.equal(store.getItem(keyOf('tactiqle-theme', BOB)), null)
  assert.equal(store.getItem('tactiqle-theme'), null)
  store.setItem(keyOf('tactiqle-theme', BOB), 'system')
  const his = open()
  await assert.rejects(his.remove(async () => { throw new Error('refus') }))
  assert.equal(his.signedIn(), true)
  await his.remove(async () => {})
  assert.deepEqual(Object.keys(store).sort(), ['tactiqle-language', keyOf('tactiqle-analysis-paused', ALICE), keyOf('tactiqle-theme', ALICE)].sort())
})

test('retour de Google : le jeton n’est pris que si la demande vient d’ici, et quitte l’adresse', async () => {
  const { goToGoogle, googleReturn } = await vite.ssrLoadModule('/src/lib/google.ts')
  let gone, shown
  Object.assign(globalThis, { localStorage: device(), location: { origin: 'https://a.test', pathname: '/', hash: '', assign: (to) => { gone = new URL(to) } }, history: { replaceState: (_, __, to) => { shown = to } } })
  try {
    assert.equal(googleReturn(), null)
    goToGoogle('client-1')
    const asked = gone.searchParams
    assert.deepEqual([gone.origin, asked.get('client_id'), asked.get('redirect_uri')], ['https://accounts.google.com', 'client-1', 'https://a.test/'])
    location.hash = `#id_token=JETON&state=${asked.get('state')}`
    assert.deepEqual(googleReturn(), { jeton: 'JETON', nonce: asked.get('nonce') })
    assert.equal(shown, '/')
    assert.equal(googleReturn(), 'refused') // déjà servi
    goToGoogle('client-1')
    location.hash = '#id_token=VOLE&state=autre'
    assert.equal(googleReturn(), 'refused')
  } finally { for (const name of ['localStorage', 'location', 'history']) delete globalThis[name] }
})

test('nouvelle version : prise au retour d’une absence, jamais pendant une tâche', async () => {
  const { askVersion, followVersion } = await vite.ssrLoadModule('/src/lib/version.ts')
  const page = (name) => `<div id="root"></div><script type="module" crossorigin src="/app/assets/${name}.js"></script>`
  const site = (response) => askVersion(async () => response)
  assert.equal(await site(new Response(page('index-abc'))), 'index-abc.js')
  assert.equal(await site(new Response(`<html>Wifi${page('x').replace('root', 'portail')}</html>`)), null)
  assert.equal(await site(new Response(page('index-abc'), { status: 502 })), null)

  let time, seen, busy, hear, stop
  globalThis.document = { hidden: false, addEventListener: (_, f) => { hear = f }, removeEventListener() {} }
  const follow = (there) => {
    time = 1e6; seen = { told: 0, reloads: 0 }; busy = false; globalThis.sessionStorage = device()
    stop?.()
    stop = followVersion(() => { seen.told++ }, { ask: async () => there, current: () => 'a.js', busy: () => busy, reload: () => { seen.reloads++ }, now: () => time })
  }
  const away = async (ms) => { document.hidden = true; hear(); time += ms; document.hidden = false; hear(); await new Promise((r) => setTimeout(r)) }
  try {
    follow('b.js'); await away(3_600_000)
    assert.deepEqual(seen, { told: 0, reloads: 1 })
    await away(3_600_000) // le site rend encore l'ancienne page : on ne tourne pas en rond
    assert.deepEqual(seen, { told: 1, reloads: 1 })
    follow('b.js'); busy = true; await away(3_600_000)
    assert.deepEqual(seen, { told: 1, reloads: 0 })
    busy = false; await away(3_600_000)
    assert.deepEqual(seen, { told: 1, reloads: 1 })
    follow('a.js'); await away(3_600_000)
    follow('b.js'); await away(3_000)
    assert.deepEqual(seen, { told: 0, reloads: 0 })
  } finally { stop(); delete globalThis.document; delete globalThis.sessionStorage }
})

test('chaque langue suit sa typographie', () => {
  for (const [key, value] of leaves(texts.en)) assert.doesNotMatch(typeof value === 'function' ? value(1, 2, 3, 4) : value, /\d %| [:?!]/, key)
  assert.equal(texts.fr.percent(12), '12 %')
  assert.equal(texts.fr.games(0), '0 partie')
  assert.equal(texts.en.games(0), '0 games')
  assert.equal(texts.es.games(1), '1 partida')
})

test('sombre par défaut, même sur un appareil réglé en clair', async () => {
  const { pickTheme, isLight } = await vite.ssrLoadModule('/src/lib/theme.ts')
  for (const saved of [null, '', 'dark', 'autre']) assert.equal(isLight(pickTheme(saved), true), false)
  assert.equal(isLight(pickTheme('light'), false), true)
  assert.equal(isLight(pickTheme('system'), true), true)
  assert.equal(isLight(pickTheme('system'), false), false)
})

test('la langue vient du choix, puis de l’appareil, puis de l’anglais', () => {
  assert.equal(pickLanguage('es', 'fr-FR'), 'es')
  assert.equal(pickLanguage(null, 'fr-CA'), 'fr')
  assert.equal(pickLanguage('klingon', 'es-MX'), 'es')
  assert.equal(pickLanguage(null, 'de-DE'), 'en')
  assert.equal(pickLanguage(null, ''), 'en')
  assert.equal(language, 'en')
  // La première langue connue de l'appareil, même si ce n'est pas la première de sa liste.
  assert.equal(pickLanguage(null, ['de-DE', 'es-ES', 'fr-FR']), 'es')
  assert.equal(pickLanguage(null, []), 'en')
})

test('le lien du site donne la langue, sans jamais remplacer un choix', async () => {
  assert.equal(pickLanguage(null, ['fr-FR'], 'es'), 'es')
  assert.equal(pickLanguage('fr', ['en-GB'], 'es'), 'fr')
  assert.equal(pickLanguage(null, ['fr-FR'], 'klingon'), 'fr')
  assert.equal(withoutLanguage('https://a.test/tactiqle/app/games/12?ply=48&langue=es#haut'), '/tactiqle/app/games/12?ply=48#haut')

  // En vrai, à l'ouverture : la langue est gardée et l'adresse nettoyée. Un choix déjà fait reste.
  for (const [deja, attendu] of [[null, 'es'], ['fr', 'fr']]) {
    const memoire = new Map(deja ? [['tactiqle-language', deja]] : [])
    let adresse = 'https://a.test/tactiqle/app/?langue=es'
    Object.assign(globalThis, {
      localStorage: { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, v) },
      location: new URL(adresse),
      history: { state: null, replaceState: (_, __, vers) => { adresse = vers } },
    })
    try {
      vite.moduleGraph.invalidateAll()
      const neuf = await vite.ssrLoadModule('/src/i18n/index.ts')
      assert.equal(neuf.language, attendu)
      assert.equal(memoire.get('tactiqle-language'), attendu)
      assert.equal(adresse, '/tactiqle/app/')
    } finally { for (const nom of ['localStorage', 'location', 'history']) delete globalThis[nom] }
  }
  vite.moduleGraph.invalidateAll()
})

test('aucun texte français écrit en dur dans les écrans', () => {
  const files = readdirSync(path.join(root, 'src'), { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.includes('i18n'))
  assert.ok(files.length > 20)
  for (const file of files) {
    const code = readFileSync(path.join(root, 'src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '')
    assert.doesNotMatch(code, /[éèêàçùôûîœ]/i, file)
  }
})
